# Logic App Local Dev Environment

A self-contained local development environment for Azure Logic Apps Standard. Run and test your workflows against real or mocked connectors — no Azure subscription required during development.

---

## What this gives you

| Problem | Solution |
|---|---|
| Can't test Logic Apps without deploying to Azure | Full local runtime via VS Code extension |
| Real AWS / Salesforce credentials needed in dev | Mock mode returns realistic fake responses |
| Switching between mock and real is painful | One-click toggle in the Dev UI |
| Credentials scattered across team machines | Local Key Vault emulator, gitignored |
| No visibility into what connectors are doing | Live request log in the Dev UI |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│  Your machine                                        │
│                                                      │
│  VS Code Logic App (port 7072)                       │
│          │  HTTP actions                             │
│          ▼                                           │
│  Connector Proxy  :7071  ◄──── Dev UI  :3000         │
│          │                     (toggle mock/real,    │
│          │                      edit credentials,    │
│          │                      live request log)    │
│          ▼                                           │
│   mock response                                      │
│      — or —                                          │
│   real service (AWS / Salesforce / Office 365)       │
│                                                      │
│  Key Vault Emulator  :8200   (stores credentials)    │
│  Azurite             :10000  (Azure Storage)         │
└─────────────────────────────────────────────────────┘
```

Everything runs in Docker except the Logic App runtime itself, which runs via the VS Code extension on your machine.

---

## Prerequisites

### Required
- [Colima](https://github.com/abiosoft/colima) or Docker Desktop
- [Node.js 20+](https://nodejs.org)
- [VS Code](https://code.visualstudio.com)

### For running Logic Apps locally
- VS Code extension: **Azure Logic Apps (Standard)**
- Azure Functions Core Tools v4:
  ```bash
  npm install -g azure-functions-core-tools@4 --unsafe-perm true
  ```
- .NET 6 SDK:
  ```bash
  brew install --cask dotnet-sdk
  ```

### Docker setup (Colima users)

If you use Colima instead of Docker Desktop, wire up the compose plugin once:

```bash
brew install docker-compose
mkdir -p ~/.docker/cli-plugins
ln -sfn /usr/local/opt/docker-compose/bin/docker-compose ~/.docker/cli-plugins/docker-compose
colima start
```

---

## Getting started

### 1. Clone the repo

```bash
git clone https://github.com/your-org/logicapp-local.git
cd logicapp-local
```

### 2. Add your credentials (optional — skip for mock-only dev)

Edit `keyvault-emulator/secrets.json` with real values if you plan to test against live services. This file is gitignored and never committed.

```json
{
  "aws-credentials": {
    "value": "{\"accessKeyId\":\"AKIA...\",\"secretAccessKey\":\"...\"}"
  },
  "salesforce-credentials": {
    "value": "{\"clientId\":\"...\",\"clientSecret\":\"...\",\"username\":\"you@org.com\",\"password\":\"...\"}"
  },
  "office365-credentials": {
    "value": "{\"tenantId\":\"...\",\"clientId\":\"...\",\"clientSecret\":\"...\"}"
  }
}
```

### 3. Start the stack

```bash
docker compose build
docker compose up -d
```

Open **http://localhost:3000** — the Dev UI shows all connectors in mock mode by default.

---

## Services

| Service | URL | Description |
|---|---|---|
| Dev UI | http://localhost:3000 | Toggle mock/real, manage credentials, live log |
| Connector Proxy | http://localhost:7071 | Routes connector calls to mock or real |
| Key Vault Emulator | http://localhost:8200 | Stores credentials locally |
| Azurite (Blob) | http://localhost:10000 | Azure Storage emulator |
| Azurite (Queue) | http://localhost:10001 | |
| Azurite (Table) | http://localhost:10002 | |

---

## Supported connectors

| Connector | Mock | Real | Actions |
|---|---|---|---|
| `keyvault` | ✅ | ✅ | `getSecret`, `setSecret`, `deleteSecret` |
| `aws-sqs` | ✅ | ✅ | `sendMessage`, `receiveMessage`, `deleteMessage` |
| `aws-s3` | ✅ | ✅ | `getObject`, `putObject`, `deleteObject`, `listObjects` |
| `aws-eventbridge` | ✅ | ✅ | `putEvents` |
| `salesforce` | ✅ | ✅ | `query`, `createRecord`, `updateRecord`, `deleteRecord`, `getRecord` |
| `send-email` | ✅ | ✅ | `sendEmail` (Office 365 via Microsoft Graph) |

---

## Dev UI walkthrough

### Connectors panel
Each connector card shows its current mode (mock or real). Click **Switch to real** to open a dialog:

- **Use existing credentials** — switches immediately using whatever is already stored in the vault
- **Update credentials** — shows editable key/value fields pre-filled from the vault; saves and switches in one step

Click **Switch to mock** to go back instantly — no dialog.

### Add / override a secret
Click **+ Add Secret** (top right) to create a new secret or override an existing one by name. Add as many key/value fields as the service needs.

### Request log
Every connector call — mock or real — appears here in real time with connector name, action, mode, status, and the full response payload.

---

## Calling connectors directly

You can call any connector from curl, Postman, or your Logic App workflow:

```bash
# Mock SQS send
curl -X POST http://localhost:7071/connector/aws-sqs/sendMessage \
  -H "Content-Type: application/json" \
  -d '{"message": {"event": "order-placed", "orderId": "123"}}'

# Mock Salesforce query
curl -X POST http://localhost:7071/connector/salesforce/query \
  -H "Content-Type: application/json" \
  -d '{"soql": "SELECT Id, Name FROM Account LIMIT 5"}'

# Mock send email
curl -X POST http://localhost:7071/connector/send-email/sendEmail \
  -H "Content-Type: application/json" \
  -d '{"to": "test@example.com", "subject": "Hello", "body": "<p>Test</p>"}'
```

URL pattern: `POST http://localhost:7071/connector/{name}/{action}`

---

## Testing with a real Logic App (VS Code)

This is the recommended path for end-to-end workflow testing.

### 1. Open the logic-app-sample folder in VS Code

```bash
code logic-app-sample
```

### 2. Create a workflow

- `Cmd+Shift+P` → **Azure Logic Apps: Create New Project**
- Select the `logic-app-sample` folder
- Choose **Stateful** workflow
- Pick **HTTP Request** as the trigger

### 3. Wire connector actions

In the workflow designer, add **HTTP** actions for each connector step. Use these URLs:

```
POST http://localhost:7071/connector/keyvault/getSecret
POST http://localhost:7071/connector/aws-sqs/sendMessage
POST http://localhost:7071/connector/salesforce/query
POST http://localhost:7071/connector/send-email/sendEmail
```

Pass the request body as JSON — see [Calling connectors directly](#calling-connectors-directly) above for the expected payload shapes.

### 4. Run the Logic App

Press **F5** in VS Code. The runtime starts on **port 7072**.

### 5. Trigger your workflow

```bash
curl -X POST \
  "http://localhost:7072/api/workflows/{yourWorkflowName}/triggers/manual/invoke?api-version=2022-05-01" \
  -H "Content-Type: application/json" \
  -d '{"orderId": "123"}'
```

Replace `{yourWorkflowName}` with the name you gave your workflow in VS Code.

### 6. Watch the Dev UI

Open **http://localhost:3000** — every connector call your Logic App makes appears in the request log in real time.

### 7. Switch a connector to real

When you're ready to test against a live service:
1. Open the Dev UI
2. Click **Switch to real** on the connector
3. Choose **Update credentials** and fill in the real values
4. Re-trigger your workflow — it now hits the real service

Switch back to **mock** when you're done to keep tests deterministic.

---

## Switching to the real Azure Logic Apps runtime (optional)

If you prefer Docker over the VS Code extension, start the Azure Logic Apps Standard container:

```bash
docker compose --profile testing up -d
```

This starts `mcr.microsoft.com/azure-functions/node:4-node20` on port 8080. Note: this image is ~1.5 GB and is not pulled by default.

---

## Everyday commands

```bash
# Start everything (mock mode, no logic app runtime)
docker compose up -d

# Start including the logic app container
docker compose --profile testing up -d

# View logs for a specific service
docker compose logs -f proxy

# Rebuild after changing proxy or keyvault source
docker compose build proxy keyvault && docker compose up -d

# Stop everything
docker compose down

# Update a mock response on the fly (no restart needed)
curl -X POST http://localhost:7071/api/config/aws-sqs/mock/sendMessage \
  -H "Content-Type: application/json" \
  -d '{"MessageId": "custom-id-001", "MD5OfMessageBody": "abc"}'

# Toggle a connector via API (same as Dev UI button)
curl -X POST http://localhost:7071/api/config/toggle/aws-sqs
```

---

## Project structure

```
logicapp-local/
├── docker-compose.yml            # All services
├── connector-config.json         # Mock/real toggle + mock payloads
├── keyvault-emulator/
│   ├── src/index.js              # Key Vault REST emulator
│   └── secrets.json              # Real credentials (gitignored)
├── proxy/
│   └── src/
│       ├── index.js              # Main router + Dev UI API
│       └── connectors/           # One file per connector
│           ├── keyvault.js
│           ├── aws-sqs.js
│           ├── aws-s3.js
│           ├── aws-eventbridge.js
│           ├── salesforce.js
│           └── send-email.js
├── ui/
│   └── src/public/index.html     # Dev UI (single page)
└── logic-app-sample/
    └── workflow/workflow.json    # Sample workflow definition
```

---

## Adding a new connector

1. Add a mock response block to `connector-config.json`:
   ```json
   "my-connector": {
     "mode": "mock",
     "mockResponses": {
       "myAction": { "result": "mock-value" }
     },
     "real": {
       "credentialsSecret": "my-connector-credentials"
     }
   }
   ```

2. Create `proxy/src/connectors/my-connector.js`:
   ```js
   exports.execute = async (action, body, config, creds) => {
     if (action === "myAction") {
       // call real service using creds
     }
     throw new Error(`Unknown action: ${action}`);
   };
   ```

3. Register it in `proxy/src/index.js`:
   ```js
   "my-connector": () => require("./connectors/my-connector"),
   ```

4. Rebuild: `docker compose build proxy && docker compose up -d proxy`

---

## Security notes

- `secrets.json` is gitignored — never commit it
- The Key Vault emulator is HTTP only and intended for local dev, not production
- Mock mode is the default — real credentials are never used unless you explicitly switch
- All services run on localhost and are not exposed to the network

---

## Contributing

Pull requests welcome. When adding a connector, include:
- The connector file under `proxy/src/connectors/`
- Mock responses in `connector-config.json`
- A real implementation that reads credentials from the vault

---

## License

MIT
