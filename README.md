# Enterprise n8n Automation Portfolio

**Chukwuemeka Ogbu | Build With Emeka**

Four practical enterprise automation prototypes spanning data reliability, access governance, applied AI and incident operations. Each addresses a concrete business risk with n8n orchestration, testable decision logic, evidence or approval gates, and explicit failure behaviour.

These are independently runnable **synthetic-data portfolio demonstrations**, not deployed customer systems. No real access, payments, messages or infrastructure mutations occur. No paid service is required for the reproducible baseline.

## Projects

| Project | Business risk | System demonstration | Verified local fixture outcome |
|---|---|---|---|
| [01 · Data Quality & Reliability](projects/01-data-quality/) | Inaccurate management reporting | Multi-source validation, quarantine, control totals, owner escalation and publication gate | 10 received, 4 valid, 6 quarantined; publication blocked |
| [02 · Access Governance](projects/02-access-governance/) | Excessive employee permissions | HR-to-directory policy reconciliation, exact approval gates, simulated account changes | 4 planned, 2 simulated applied, 2 pending; orphan detected |
| [03 · Contract Intelligence](projects/03-contract-intelligence/) | Missed contractual deadlines | Structured model proposals, page-level evidence verification, review register and renewal reminders | 4 documents, 2 evidence matched, 2 under review, 2 reminders |
| [04 · Incident Response](projects/04-incident-response/) | Alert fatigue and delayed escalation | Webhook ingestion, correlation, severity/SLA logic, grounded runbook recommendations and controlled action requests | 7 received, 1 duplicate, 3 open, 1 resolved, 1 P1 |

These counts are **actual synthetic fixture results**, not claimed business savings or production performance. See [test evidence](docs/test-results.md).

## Architecture

```mermaid
flowchart LR
    A[Manual / local scheduled / webhook trigger] --> B[Source snapshots]
    B --> C[Validation and deterministic decisions]
    C --> D{Model needed?}
    D -- Yes --> E[Structured mock or optional Gemini proposal]
    E --> F[Evidence / permission verification]
    D -- No --> F
    F --> G[Report and proposed action outbox]
    G --> H[SQLite transactional commit]
    H --> I{Review flags?}
    I -- Yes --> J[Inspect exceptions]
    I -- No --> K[Completed]
```

Each project has two n8n exports:
- **Offline**: manual trigger, embedded fictional input, individual decision stages and final IF routing. No credentials/network required.
- **Connected sandbox**: manual and scheduled triggers (or an inbound alert webhook), HTTP Request nodes, deterministic orchestration, optional model-request HTTP boundary, persistent SQL state and deduplicated outbox. Workflows start inactive. The mock API uses only loopback.

The local HTTP API implements optimistic revision checks, atomic state/report/outbox commits and idempotent retries. On conflicts the caller must fetch a new snapshot and re-evaluate. Proposed actions are recorded but never dispatched.

## Run in a few minutes

### 1. Try n8n without external dependencies

Download this repository. In n8n choose **Import from File** and select the project's `workflows/offline.json`. Run manually and inspect the final Code output and IF branch. Model projects use deterministic candidate fixtures.

### 2. Run the automated tests (Node.js 24+)

```sh
npm test
npm run demo
```

The test harness executes the exact embedded Code-node bodies in Node and separately exercises the local HTTP API and SQLite transaction semantics. Tests are dependency-free. This is **not** native n8n end-to-end execution; the exports require import/rehearsal in your own instance. No actual provider requests are made by tests.

### 3. Try the connected sandbox

```sh
npm run serve
```

Open `http://127.0.0.1:8787/health`. Import the chosen `workflows/connected.json` in a locally running n8n installation on the same host. Execute manually. Inspect:
- `http://127.0.0.1:8787/v1/{project-slug}/runs`
- `http://127.0.0.1:8787/v1/{project-slug}/outbox`

Replace the slug with `data-quality`, `access-governance`, `contract-intelligence`, or `incident-response`. For separate Docker containers or cloud deployments, loopback is not the host; don't expose the unauthenticated mock API publicly. See [local sandbox setup](docs/setup.md).

The mock snapshots have a **fixed clock** for repeatable demos. Do not mistake a scheduled run of a fixture for live monitoring. To demonstrate clock changes, modify the fixture time and run against a new database. For real deployments replace mock connectors, implement authentication and authoritative data sources, and use real event time.

### 4. Optional AI

The baseline works without AI keys. The connected contract and incident projects can invoke Google Gemini's REST API via the included optional adapter only when `GEMINI_API_KEY` and `GEMINI_MODEL` are explicitly configured in the local server process. Use synthetic data only. Provider failures fall back to human review, not fabricated results. AI never authorizes actions; policy and evidence validation remain deterministic. The live provider was not exercised during verification.

## Engineering controls

- **Reproducibility**: reviewable stage source, generated exports, seeded data, independently testable decisions, fixed fixture clock and example outputs.
- **Idempotency and state**: duplicate event/business keys, stable action IDs, transactional persistent receipts, compare-and-set revisions.
- **Safe retries**: bounded HTTP retries; exact commit payload replays reuse the prior receipt. Actions are simulated records only.
- **Fail closed**: unavailable model, malformed data, missing or stale approval, missing evidence and control mismatches route to review.
- **Data minimisation**: fictional data, no embedded credentials, a local-only mock server, deliberately narrow interfaces.

## Repository structure

```text
projects/01-data-quality/
projects/02-access-governance/
projects/03-contract-intelligence/
projects/04-incident-response/
  fixtures/            # synthetic input, contract PDFs where relevant
  stages/              # code embedded verbatim in workflow exports
  workflows/           # offline and connected n8n JSON
  README.md
  example-output.json
scripts/               # workflow builder, demo and test harness
server/                # HTTP simulation, SQLite schema, optional AI adapter
tests/                 # workflow and HTTP integration tests
docs/                  # setup, verification and design decisions
```

To regenerate workflows after editing stage code: `npm run build`. Review the exported changes and run `npm test`.

## Scope and honest limitations

Designed as portfolio prototypes, not production-grade data governance, IAM, contractual interpretation or infrastructure tooling. The simulation intentionally does not authenticate real people or perform administrative operations. Native n8n UI execution, actual provider connectivity, remote scheduling, enterprise identity, live source adapters, and delivery of notifications remain integration/deployment work. See [design decisions and security](docs/design-decisions.md).
