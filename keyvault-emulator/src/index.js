const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const PORT = process.env.VAULT_PORT || 8200;
const SECRETS_FILE = path.join(__dirname, "../secrets.json");

function load() {
  try { return JSON.parse(fs.readFileSync(SECRETS_FILE, "utf8")); }
  catch { return {}; }
}

function save(data) {
  fs.writeFileSync(SECRETS_FILE, JSON.stringify(data, null, 2));
}

// List secrets
app.get("/secrets", (req, res) => {
  const secrets = load();
  res.json({
    value: Object.keys(secrets).map(name => ({
      id: `http://localhost:${PORT}/secrets/${name}`,
      attributes: secrets[name].attributes
    }))
  });
});

// Get secret (latest)
app.get("/secrets/:name", (req, res) => {
  const secrets = load();
  const secret = secrets[req.params.name];
  if (!secret) return res.status(404).json({ error: { code: "SecretNotFound", message: `Secret '${req.params.name}' not found` } });
  res.json({
    value: secret.value,
    id: `http://localhost:${PORT}/secrets/${req.params.name}/1`,
    attributes: secret.attributes
  });
});

// Set secret
app.put("/secrets/:name", (req, res) => {
  const secrets = load();
  secrets[req.params.name] = {
    value: req.body.value,
    attributes: { enabled: true, created: Math.floor(Date.now() / 1000), updated: Math.floor(Date.now() / 1000) }
  };
  save(secrets);
  res.json({ value: req.body.value, id: `http://localhost:${PORT}/secrets/${req.params.name}/1`, attributes: secrets[req.params.name].attributes });
});

// Delete secret
app.delete("/secrets/:name", (req, res) => {
  const secrets = load();
  if (!secrets[req.params.name]) return res.status(404).json({ error: { code: "SecretNotFound" } });
  delete secrets[req.params.name];
  save(secrets);
  res.json({ id: `http://localhost:${PORT}/secrets/${req.params.name}`, attributes: { enabled: false } });
});

app.listen(PORT, () => console.log(`Key Vault emulator running on port ${PORT}`));
