# 02 · Employee Access Governance & Offboarding

## Business problem
A growing business struggles to keep HR changes aligned with application accounts. Leavers may retain access; movers may retain previous department rights; new hires can wait for necessary entitlements.

## Solution
```mermaid
flowchart LR
 A[Mock HR snapshot and current directory] --> B[Validate identity and role matrix]
 B --> C[Plan exact before/after changes]
 C --> D{Authorized approvals current?}
 D -- No --> E[Pending / declined / escalation]
 D -- Yes --> F[Simulate directory mutation]
 E --> G[Audit record and outbox]
 F --> G
```

Reconcile active and departed employees, current enabled states, role grants and orphan accounts against a versioned entitlement matrix. Approval request keys bind employee, HR revision, policy version, exact previous roles and desired roles. Manager approval is scoped to the employee's manager; security approval is required for leavers; privileged grants and role removals need both. Expired, wrong-actor and stale approvals fail closed; a valid decline vetoes the request. Re-check the current simulated state before applying. Leaver pending more than four hours produces a security escalation.

## Run and inspect
- [Offline workflow](workflows/offline.json)
- [Connected workflow](workflows/connected.json)
- [Inputs](fixtures/input.json), [example report](example-output.json)

Expected: **4 plans, 2 applied in simulation, 2 pending, 3 security risks and one invalid approval**. E01 joiner receives retail access. E04 receives finance administrator access only after both fixture approvals. E02 role change is waiting for security; E03 leaver's authorization expired and access is flagged. E99 orphan is flagged but not automatically removed.

## Safety and testing
The supplied approvals and actor allowlist are synthetic; no real user identity is verified. Directory writes only modify local simulated state persisted by the mock API. Tests reject incorrect managers, missing second approval, stale policy, explicit decline and expired authorization; repeated runs do not reapply changes. Before real deployment connect authenticated HR and identity providers, verify reviewer identity separately, enforce least privilege, use actual directory read-back and treat emergency offboarding as an approved risk-based policy.
