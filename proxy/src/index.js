const express = require("express");
const fs = require("fs");
const axios = require("axios");

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const PORT = 7071;
const CONFIG_PATH = process.env.CONFIG_PATH || "./connector-config.json";
const VAULT_URL = process.env.VAULT_URL || "http://localhost:8200";

function loadConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
}

async function getSecret(secretName) {
  const res = await axios.get(`${VAULT_URL}/secrets/${secretName}`);
  return JSON.parse(res.data.value);
}

// Lazy-load connectors
const connectors = {
  "keyvault":        () => require("./connectors/keyvault"),
  "aws-sqs":         () => require("./connectors/aws-sqs"),
  "aws-s3":          () => require("./connectors/aws-s3"),
  "aws-eventbridge": () => require("./connectors/aws-eventbridge"),
  "salesforce":      () => require("./connectors/salesforce"),
  "send-email":      () => require("./connectors/send-email"),
};

// Log store for Dev UI
const requestLog = [];

// ── Main routing: POST /connector/:name/:action ────────────────────────────
app.post("/connector/:name/:action", async (req, res) => {
  const { name, action } = req.params;
  const config = loadConfig();
  const connectorConfig = config.connectors[name];

  if (!connectorConfig) {
    return res.status(404).json({ error: `Unknown connector: ${name}` });
  }

  const logEntry = {
    id: Date.now(),
    timestamp: new Date().toISOString(),
    connector: name,
    action,
    mode: connectorConfig.mode,
    request: req.body,
    response: null,
    error: null,
  };

  try {
    let result;

    if (connectorConfig.mode === "mock") {
      const mockResponse = connectorConfig.mockResponses?.[action];
      if (!mockResponse) {
        throw new Error(`No mock response defined for ${name}.${action}`);
      }
      result = mockResponse;
    } else {
      const creds = await getSecret(connectorConfig.real.credentialsSecret);
      const connector = connectors[name]();
      result = await connector.execute(action, req.body, connectorConfig.real, creds);
    }

    logEntry.response = result;
    requestLog.unshift(logEntry);
    if (requestLog.length > 200) requestLog.pop();

    res.json({ success: true, data: result });
  } catch (err) {
    logEntry.error = err.message;
    requestLog.unshift(logEntry);
    if (requestLog.length > 200) requestLog.pop();

    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Dev UI API endpoints ───────────────────────────────────────────────────
app.get("/api/logs", (req, res) => res.json(requestLog));
app.get("/api/config", (req, res) => res.json(loadConfig()));

app.post("/api/config/toggle/:name", (req, res) => {
  const config = loadConfig();
  const connector = config.connectors[req.params.name];
  if (!connector) return res.status(404).json({ error: "Not found" });
  connector.mode = connector.mode === "mock" ? "real" : "mock";
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
  res.json({ connector: req.params.name, mode: connector.mode });
});

app.post("/api/config/:name/mock/:action", (req, res) => {
  const config = loadConfig();
  const connector = config.connectors[req.params.name];
  if (!connector) return res.status(404).json({ error: "Not found" });
  if (!connector.mockResponses) connector.mockResponses = {};
  connector.mockResponses[req.params.action] = req.body;
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
  res.json({ success: true });
});

app.listen(PORT, () => console.log(`Connector proxy running on port ${PORT}`));
