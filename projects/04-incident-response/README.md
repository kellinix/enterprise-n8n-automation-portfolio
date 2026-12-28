# 04 · AI-Powered IT Incident Response & Recovery

## Business problem
Operations teams receive duplicate alerts about the same failure, while more serious incidents can be buried in noise. An AI response that invents commands or bypasses incident approval is a different kind of risk.

## Solution
```mermaid
flowchart LR
 A[Mock events or local alert webhook] --> B[Validate and deduplicate event IDs]
 B --> C[Correlate service / environment / symptom]
 C --> D[Deterministic severity and response SLA]
 D --> E[Retrieve relevant runbook steps]
 E --> F[Mock or optional Gemini recommendation]
 F --> G[Verify exact runbook reference]
 G --> H{Sensitive step explicitly approved?}
 H -- Yes --> I[Simulated recovery task]
 H -- No --> J[Manual / approval queue or read-only suggestion]
 I --> K[Incident report and outbox]
 J --> K
```

Group events within 15 minutes of an open correlated incident; maintain distinct environments, severity changes, explicit recovered events, acknowledgement time and resolution time. Critical services with at least 25% impact are P1, other at least 10% P2, else P3. Example response thresholds are 15 minutes, 1 hour and 4 hours; late or missing acknowledgements queue an escalation. Keyword/tag retrieval supplies the top two relevant runbooks. AI must select a real step with an exact quote. Sensitive steps need a current, matching approval from a simulated incident commander; unsupported instructions route to manual triage. No shell commands, infrastructure APIs or customer communications execute.

## Run and inspect
- [Offline workflow](workflows/offline.json)
- [Connected workflow](workflows/connected.json) with local HTTP webhook and optional model adapter
- [Input event/runbook and approval fixtures](fixtures/input.json), [example report](example-output.json)
- See [webhook setup](../../docs/setup.md#incident-webhook-local-test).

Expected: **7 received, 6 accepted, 1 duplicate, 3 open incidents, 1 resolved, 1 P1**. Production checkout correlates and escalates from P2 to P1; first acknowledgement was 20 minutes after opening, beyond the 15-minute example objective. Warehouse is resolved; analytics has no grounded recommendation; test checkout remains distinct. A sensitive checkout recommendation is queued for approval.

## Controls and limitations
Tests cover identity collisions, same-environment recovery, duplicate events, invented quotes, missing/expired/wrong-actor approval, and the persistent HTTP outbox. Correlation is heuristic and runbook selection is keyword-based retrieval, not root-cause inference or vector search. A real deployment needs authenticated monitoring intake, incident assignment/acknowledgement integration, immutable runbook versioning, identity-verified approvals and independently authorized recovery adapters.
