# Engineering design decisions and production gaps

## Decisions
- The examples keep external side effects out of the n8n decision code. Workflows produce proposed actions; the mock API stores them in a SQLite outbox, **never dispatches them**.
- Durable state and reports are transactional against an expected revision. A retry with the exact already-committed run ID/body returns its previous receipt. An ID with different content or a stale revision returns HTTP 409; do not blindly overwrite. Unchanged action IDs are deduplicated. Changed payload under the same action ID triggers a conflict by design.
- Validation fields, source inputs and approvals are fictional fixtures. The host has no real directory, monitoring, finance or cloud-storage credentials.
- Money uses integer pence in GBP. All dates are UTC ISO strings; contract notice dates use calendar-day subtraction (not business-day or jurisdiction-specific legal interpretation).
- For AI, retrieval and evidence checks are deterministic; model output is only a suggestion. The optional Gemini HTTP call uses the explicitly configured model. No model is given external tools or infrastructure permissions. Source text is untrusted, not instructions.
- Reports contain synthetic examples and full review detail. A live system would use scoped access, minimised records, encryption, retention and consistent redaction.

## Trade-offs
- Stage separation uses native n8n Code nodes and a final IF for readability. Real adapters can be replaced independently. The offline execution harness uses JavaScript, not the actual n8n execution engine; connected exports call the local API but must be rehearsed in n8n.
- SQLite serialises local writes. A production queue/database would need authenticated transports, separate read/write roles, transaction boundaries adapted to external APIs, durable outbox consumers, backpressure, retries with backoff and dead-letter handling. Do not treat a unique outbox record as proof an external action happened.
- Mock snapshots evolve directory and incident state inside the sandbox. Real permissions/alerts must be read back from authoritative systems; manager identity must be verified (no trusting a client-provided actor field). Approval should bind policy version, request snapshot, reviewer identity, expiry and step version.
- Contract evidence validation supports labelled fictional contract fields, not arbitrary prose, handwriting, scan OCR or interpretation of legal obligations. A real extraction pipeline needs robust OCR/page mapping and human legal/commercial review.
- Incident retrieval uses ranked tag matches, not a vector embedding database. Correlation uses a 15-minute window; it cannot prove root cause. Sensitive action approval is only simulated; runbook step IDs should be immutable/versioned before any production execution.
- Input and output history are small demonstration datasets without retention cleanup. Production systems need PII classification, least privilege, audit-log retention, redaction, rate limits, TLS, authentication, resilient storage, partitioning, monitoring and expiry for deduplication keys.
- Source schedules are fixed-clock fixtures. Live connectors and clocks are intentionally not wired. User-specific Google/Gmail/Slack/Teams/identity-provider APIs can be added only after permission and authentication are configured.

## Review checklist
- No credentials are stored in JSON, source, fixtures or examples.
- Confirm n8n native execution after import, before treating the workflows as deployment-ready.
- Test data quality and mismatched controls; deny untrusted actor claims; verify extracted evidence; test duplicate and late events.
- Reconcile against target system state before applying any real mutation.
- Never publish private logs, real contracts, personal employee details or provider secrets.
