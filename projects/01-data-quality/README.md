# 01 · Enterprise Data Quality & Reliability System

## Business problem
A retailer's reporting process relies on a point-of-sale CSV, ecommerce API snapshot and finance reconciliation extract. A stale or structurally changed feed, mismatched source controls or duplicate transaction can make management totals unreliable. Publishing partial results without warning is unacceptable.

## Solution
```mermaid
flowchart LR
 A[POS CSV / API JSON / ledger extract] --> B[Normalize]
 B --> C[Schema, freshness and row rules]
 C --> D[Control reconciliation and baseline checks]
 D --> E{Quality gate}
 E -- Pass --> F[Publish snapshot proposal]
 E -- Fail --> G[Quarantine / owner alerts]
 F --> H[Report and outbox]
 G --> H
```

CSV parsing supports quoted fields, escaped quotes and malformed-input rejection; JSON feeds include declared columns. Validate required sources, unique transaction IDs across feeds, timestamps, allowed GBP currency, integer pence, schema changes, control row counts and control amounts. All duplicate copies are quarantined, not arbitrarily deduplicated. A deviation of at least 30% from configured baseline is a review gate. One invalid record blocks publication; valid items are counted separately but never quietly published. Alerts are grouped by date, source and issue type and queued to fixture owners.

## Run and inspect
- [Offline workflow](workflows/offline.json): import and execute manually.
- [Connected workflow](workflows/connected.json): schedule example and local API persistence; see [setup](../../docs/setup.md).
- [Inputs](fixtures/input.json), [verified example output](example-output.json)

Expected synthetic scenario: **10 received, 4 valid, 6 quarantined, £134.00 valid subtotal, publication BLOCKED**. The stale ledger has an extra field and count mismatch, the POS and web feeds share a transaction ID, and a POS amount is invalid. Five owner-alert actions are proposed. Correct the fixtures and rerun to demonstrate the clean path.

## Testing and controls
Local tests cover count conservation, publish gate, missing required feed, schema drift, malformed CSV, invalid amounts, and baseline anomaly. Shared API tests verify persistent run receipts and outbox deduplication. Source labels simulate extracts; no actual POS, warehouse database or API connection is used. A live pipeline should use authoritative control totals, strong schemas, partitioned keys, late-arrival rules, and controlled publication.
