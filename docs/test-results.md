# Local verification

Executed with Node.js 24.24.0 using the dependency-free Node test runner. See [TAP evidence](test-results.tap) and rerun `npm test`.

**41 tests passed, 0 failed.** Includes 30 workflow/logic and export checks plus 11 HTTP/model adapter checks.

| Test area | Evidence |
|---|---|
| All workflow exports | Unique node IDs, valid connections, no credentials, inactive, exact stage-code parity between offline and connected exports |
| Data quality | 10 input rows, 4 valid, 6 quarantined; missing feed, stale source, malformed data, reconciliation and anomaly scenarios blocked; clean scenario publishes |
| Access | 2 simulated changes applied, 2 pending; unauthorized, expired, declined and stale approvals blocked; reruns do not repeat mutations |
| Contract | 2 evidence verified, 2 queued; unsupported quote, conflict, absent or repeated model result and stale revision handled |
| Incident | 6 accepted / 7 input, 1 duplicate, 3 open and 1 resolved; sensitive action gated, collision and hallucination rejected |
| HTTP/SQLite | All four write state and report and queue proposed actions; retry returns original receipt; unchanged repeat actions deduplicated; stale revisions and conflicting identities roll back |
| AI adapter | Injected HTTP response parsing and error handling; mock proposals filtered to requested entities |

These tests run the actual exported offline Code-node source via a Node harness, inspect graph and connected-stage parity, then independently exercise real local HTTP and SQLite calls. They do not execute native n8n or contact a live LLM, Google service, IAM system or monitoring platform. The GitHub Actions definition repeats the tests when run by GitHub; a local pass is not a claim that a remote CI run passed.
