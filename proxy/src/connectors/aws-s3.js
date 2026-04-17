const { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command } = require("@aws-sdk/client-s3");
const { Readable } = require("stream");

function getClient(config, creds) {
  return new S3Client({
    region: config.region,
    credentials: { accessKeyId: creds.accessKeyId, secretAccessKey: creds.secretAccessKey }
  });
}

async function streamToString(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", chunk => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("base64")));
    stream.on("error", reject);
  });
}

exports.execute = async (action, body, config, creds) => {
  const client = getClient(config, creds);
  const bucket = body.bucket || config.bucket;

  if (action === "getObject") {
    const cmd = new GetObjectCommand({ Bucket: bucket, Key: body.key });
    const res = await client.send(cmd);
    const bodyBase64 = await streamToString(res.Body);
    return { Body: bodyBase64, ContentType: res.ContentType, ContentLength: res.ContentLength };
  }

  if (action === "putObject") {
    const content = body.contentBase64
      ? Buffer.from(body.contentBase64, "base64")
      : Buffer.from(body.content || "", "utf8");
    const cmd = new PutObjectCommand({ Bucket: bucket, Key: body.key, Body: content, ContentType: body.contentType || "application/octet-stream" });
    const res = await client.send(cmd);
    return { ETag: res.ETag };
  }

  if (action === "deleteObject") {
    const cmd = new DeleteObjectCommand({ Bucket: bucket, Key: body.key });
    await client.send(cmd);
    return { success: true };
  }

  if (action === "listObjects") {
    const cmd = new ListObjectsV2Command({ Bucket: bucket, Prefix: body.prefix || "" });
    const res = await client.send(cmd);
    return { Contents: (res.Contents || []).map(o => ({ Key: o.Key, Size: o.Size, LastModified: o.LastModified })) };
  }

  throw new Error(`Unknown S3 action: ${action}`);
};
