const { EventBridgeClient, PutEventsCommand } = require("@aws-sdk/client-eventbridge");

function getClient(config, creds) {
  return new EventBridgeClient({
    region: config.region,
    credentials: { accessKeyId: creds.accessKeyId, secretAccessKey: creds.secretAccessKey }
  });
}

exports.execute = async (action, body, config, creds) => {
  const client = getClient(config, creds);

  if (action === "putEvents") {
    const events = Array.isArray(body.events) ? body.events : [body];
    const cmd = new PutEventsCommand({
      Entries: events.map(e => ({
        EventBusName: e.eventBusName || config.eventBusName,
        Source: e.source,
        DetailType: e.detailType,
        Detail: typeof e.detail === "string" ? e.detail : JSON.stringify(e.detail),
        Time: new Date()
      }))
    });
    const res = await client.send(cmd);
    return {
      FailedEntryCount: res.FailedEntryCount,
      Entries: res.Entries.map(e => ({ EventId: e.EventId, ErrorCode: e.ErrorCode }))
    };
  }

  throw new Error(`Unknown EventBridge action: ${action}`);
};
