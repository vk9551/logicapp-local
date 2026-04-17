const { SQSClient, SendMessageCommand, ReceiveMessageCommand, DeleteMessageCommand } = require("@aws-sdk/client-sqs");

function getClient(config, creds) {
  return new SQSClient({
    region: config.region,
    credentials: { accessKeyId: creds.accessKeyId, secretAccessKey: creds.secretAccessKey }
  });
}

exports.execute = async (action, body, config, creds) => {
  const client = getClient(config, creds);

  if (action === "sendMessage") {
    const cmd = new SendMessageCommand({
      QueueUrl: body.queueUrl || config.queueUrl,
      MessageBody: typeof body.message === "string" ? body.message : JSON.stringify(body.message),
      MessageAttributes: body.attributes || {}
    });
    const res = await client.send(cmd);
    return { MessageId: res.MessageId, MD5OfMessageBody: res.MD5OfMessageBody };
  }

  if (action === "receiveMessage") {
    const cmd = new ReceiveMessageCommand({
      QueueUrl: body.queueUrl || config.queueUrl,
      MaxNumberOfMessages: body.maxMessages || 1,
      WaitTimeSeconds: body.waitTime || 0
    });
    const res = await client.send(cmd);
    return { Messages: res.Messages || [] };
  }

  if (action === "deleteMessage") {
    const cmd = new DeleteMessageCommand({
      QueueUrl: body.queueUrl || config.queueUrl,
      ReceiptHandle: body.receiptHandle
    });
    await client.send(cmd);
    return { success: true };
  }

  throw new Error(`Unknown SQS action: ${action}`);
};
