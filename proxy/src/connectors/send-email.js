const { ConfidentialClientApplication } = require("@azure/msal-node");
const axios = require("axios");

async function getAccessToken(creds) {
  const msalConfig = {
    auth: {
      clientId: creds.clientId,
      authority: `https://login.microsoftonline.com/${creds.tenantId}`,
      clientSecret: creds.clientSecret,
    }
  };
  const cca = new ConfidentialClientApplication(msalConfig);
  const result = await cca.acquireTokenByClientCredential({
    scopes: ["https://graph.microsoft.com/.default"]
  });
  return result.accessToken;
}

exports.execute = async (action, body, config, creds) => {
  if (action === "sendEmail") {
    const token = await getAccessToken(creds);

    const message = {
      subject: body.subject,
      body: { contentType: body.bodyType || "HTML", content: body.body },
      toRecipients: (Array.isArray(body.to) ? body.to : [body.to]).map(addr => ({
        emailAddress: { address: addr }
      })),
      ccRecipients: (body.cc || []).map(addr => ({ emailAddress: { address: addr } })),
    };

    const sendAs = body.from || creds.senderEmail;
    await axios.post(
      `https://graph.microsoft.com/v1.0/users/${sendAs}/sendMail`,
      { message, saveToSentItems: true },
      { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
    );

    return { id: `sent-${Date.now()}`, status: "sent" };
  }

  throw new Error(`Unknown Send Email action: ${action}`);
};
