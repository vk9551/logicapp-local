const jsforce = require("jsforce");

async function getConnection(config, creds) {
  const conn = new jsforce.Connection({ loginUrl: config.instanceUrl });
  await conn.login(creds.username, creds.password + (creds.securityToken || ""));
  return conn;
}

exports.execute = async (action, body, config, creds) => {
  const conn = await getConnection(config, creds);

  if (action === "query") {
    const result = await conn.query(body.soql);
    return { totalSize: result.totalSize, done: result.done, records: result.records };
  }

  if (action === "createRecord") {
    const result = await conn.sobject(body.objectType).create(body.fields);
    return { id: result.id, success: result.success, errors: result.errors };
  }

  if (action === "updateRecord") {
    const result = await conn.sobject(body.objectType).update({ Id: body.recordId, ...body.fields });
    return { success: result.success, errors: result.errors };
  }

  if (action === "deleteRecord") {
    const result = await conn.sobject(body.objectType).delete(body.recordId);
    return { success: result.success };
  }

  if (action === "getRecord") {
    const result = await conn.sobject(body.objectType).retrieve(body.recordId);
    return result;
  }

  throw new Error(`Unknown Salesforce action: ${action}`);
};
