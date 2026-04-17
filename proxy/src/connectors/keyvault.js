const axios = require("axios");

const VAULT_URL = process.env.VAULT_URL || "http://localhost:8200";

exports.execute = async (action, body, config, creds) => {
  if (action === "getSecret") {
    const res = await axios.get(`${VAULT_URL}/secrets/${body.secretName}`);
    return res.data;
  }
  if (action === "setSecret") {
    const res = await axios.put(`${VAULT_URL}/secrets/${body.secretName}`, { value: body.value });
    return res.data;
  }
  if (action === "deleteSecret") {
    const res = await axios.delete(`${VAULT_URL}/secrets/${body.secretName}`);
    return res.data;
  }
  throw new Error(`Unknown Key Vault action: ${action}`);
};
