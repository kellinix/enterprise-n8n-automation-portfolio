# 03 · AI Contract Intelligence & Renewal Management

## Business problem
Procurement teams can miss notice deadlines, overlook recurring obligations or rely on AI-generated fields that are not actually supported by a contract. Expensive unwanted renewals can follow.

## Solution
```mermaid
flowchart LR
 A[Mock document registry / extracted PDF pages] --> B[Prepare structured extraction request]
 B --> C[Mock or optional Gemini JSON proposal]
 C --> D[Verify exact page and quote]
 D --> E{All fields evidenced and consistent?}
 E -- No --> F[Human review queue]
 E -- Yes --> G[Record verified terms and calculate notice day]
 G --> H[Reminder buckets]
 F --> I[Register and action outbox]
 H --> I
```

The synthetic two-page PDFs and matching page text represent a document collection adapter. The model proposes supplier, end date, notice days, fee in pence, currency and obligation, each with page and exact source quote. The workflow requires the quote to match the labelled field and value, checks valid calendar dates, numeric bounds and contradictory values across pages. Missing, ambiguous, fabricated or stale revisions block recording or stale reminders. Calendar-day notice deadline = end date minus stated days; reminders are queued at overdue, due today, within 7 days and within 30 days. Existing verified records are suppressed from reminder scheduling while a newer revision is under review.

## Run and inspect
- [Offline workflow](workflows/offline.json)
- [Connected workflow](workflows/connected.json), with optional Gemini via local adapter
- [Input and model fixtures](fixtures/input.json)
- [C001 example PDF](fixtures/C001.pdf), [C002 conflicting notice](fixtures/C002.pdf), [C003 fabricated model fee](fixtures/C003.pdf), [C004 overdue notice](fixtures/C004.pdf)
- [Example report](example-output.json)

Expected: **4 contracts, 2 matched evidence, 2 review, 2 reminders**. C001 deadline 2 Jan 2027 falls within seven days. C002 conflicting notice periods requires review. C003's model fee is unsupported and blocked. C004 is overdue.

## Scope and tests
These are explicitly labelled fictional sample contracts, not a legal advice engine. Actual PDF extraction, OCR, Gmail/cloud storage intake, legal interpretation, renewal action and outbound email are integration work. The fixtures carry page-level text and PDFs for reproducibility. The optional Gemini adapter uses structured responses but is untested against the live provider; all baseline tests use mock candidates and injected HTTP responses. Tests cover fabricated evidence, conflict, invalid dates, duplicate candidates, unavailable models, stale revision suppression and idempotent reminder IDs.
