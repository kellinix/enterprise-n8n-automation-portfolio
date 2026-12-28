# Reproduce the portfolio

## Requirements
- Node.js 24 or later for local tests and the mock API (uses built-in `node:sqlite`, `fetch` and Node test runner).
- An n8n instance with Code, IF, HTTP Request v4.2, Webhook v2, Manual Trigger, No Operation and Schedule Trigger available for the exports. Use a current supported n8n version. No real n8n process was available during this build.
- No npm dependencies, cloud accounts or paid API keys for baseline tests.

## Offline workflow
1. Import a project's `workflows/offline.json` using n8n Import from File.
2. Click Execute workflow. All input is embedded.
3. Inspect the last report-producing Code node, then the IF branch. The default fixtures intentionally surface problems.
4. To change inputs, edit the fixture and run `npm run build`, then reimport. Or edit the load fixture Code node for a local experiment.
5. The `example-output.json` is generated from the same embedded logic using the Node test harness.

## Connected workflow
1. In a terminal at the repository root run `npm run serve`.
2. Visit `http://127.0.0.1:8787/health`. The service binds only to the local machine and has no external mutation adapters.
3. Make sure local n8n can reach that address. If n8n is containerized, localhost refers to the container, not the host. Use an isolated local networking arrangement or run n8n natively; do not make the mock API public.
4. Import the project's connected export. Run manually first. HTTP nodes use bounded retry-on-fail. A 409 means a stale revision or identity collision; investigate and rerun from a fresh snapshot rather than bypassing the gate.
5. In n8n inspect the API commit output (report and how many actions are queued/deduplicated). Open the /runs and /outbox endpoints for a history.
6. Execute again. With unchanged demo inputs, action IDs are reused and identical actions are deduplicated. Directory mutations and event IDs are persisted in mock state.
7. Schedule triggers are inactive by default. They use the same synthetic snapshot and fixed clock, not live data. They are examples of orchestration; only activate after a local rehearsal.
8. Stop the server with Ctrl+C. To run with fresh state, set a new DB_PATH before starting (e.g. `DB_PATH=runtime/run2.db npm run serve` on Bash or `$env:DB_PATH='runtime/run2.db'; npm run serve` in PowerShell).

## Incident webhook (local test)
Start the connected incident workflow by manual execution first, or open its Webhook node and click Listen for Test Event. With n8n on localhost, copy the actual displayed test URL; default path is typically `http://localhost:5678/webhook-test/portfolio-alerts`. The webhook accepts only a clock and events array, not approvals, actors or runbook configuration.

Example body (change the timestamp together with the clock when experimenting):
```json
{"now":"2026-12-28T10:05:00Z","events":[{"event_id":"EV101","service":"checkout","environment":"prod","symptom":"latency","at":"2026-12-28T10:02:00Z","impact_pct":35,"kind":"ALERT"}]}
```
Send a local POST with Content-Type application/json to the displayed URL from your own API client. Do not enable a public unauthenticated webhook. The demo's built-in runbooks and mocked approvals come from the local fixture, never from the submitted body. The adapter will not have fixture AI proposals for newly created incident IDs, which deliberately routes them to manual triage unless a live model has been configured.

## Local mock API
| Method and path | Purpose |
|---|---|
| GET /health | Health and project slugs |
| GET /v1/:project/input | Fixed fixture, unique run ID, current persistent revision/state |
| POST /v1/:project/model | Structured proposals for two AI projects |
| POST /v1/:project/commit | Atomic compare-and-set commit of state/report/outbox |
| GET /v1/:project/runs | Most recent 100 committed reports |
| GET /v1/:project/outbox | Up to 5,000 simulated action records |

The DB schema is in `server/schema.sql`. Request bodies are capped at 2 MB. The service is an unauthenticated loopback simulation, not a production control plane. Do not connect real data or internet-accessible gateways to it.

## Optional Gemini
Set the provider variables only if enabling this experiment, and never include keys in workflow exports. The project does not choose a specific paid model or claim API quota availability.

Bash:
```sh
export GEMINI_API_KEY='YOUR_OWN_KEY'
export GEMINI_MODEL='YOUR_SUPPORTED_MODEL_ID'
npm run serve
```
PowerShell:
```powershell
$env:GEMINI_API_KEY='YOUR_OWN_KEY'
$env:GEMINI_MODEL='YOUR_SUPPORTED_MODEL_ID'
npm run serve
```
The adapter uses structured JSON response format and an explicit extraction/recommendation instruction. The input text and retrieved snippets will be sent to Google if enabled. Use only fictional fixtures unless lawful data processing and authorization have been established. Provider errors produce an empty proposal with an error status, which routes to review. No actual model call was tested; injected mock HTTP responses validate the adapter's success and failure parsing.

Official references:
- https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/
- https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/
- https://ai.google.dev/api/generate-content
