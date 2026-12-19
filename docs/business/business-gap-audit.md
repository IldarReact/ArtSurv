# Business Gap Audit

This audit compares the business contract with current core, multiplayer, and UI behavior.

## Addressed in the current implementation

### Shared online business state

- The host validates shared-business update payloads and sender identity before relaying them.
- Majority ownership permits direct online changes; a 50/50 change requires a tracked, approved proposal. Assessment-only updates are limited to owners with a share.
- Shared-business turn inputs combine each participating owner's roles, relevant skill levels, work intensity, and salary. Personal role effects and employment data remain local.
- The largest-share partner supplies the canonical business result; player ID is the stable tie-break. Global business fields converge across partners.
- Employee assessments are filtered at both update handling and room-turn commit.

### Business cash settlement

- Taxes are settled first, followed by existing aggregate arrears and current operating costs.
- Unpaid ordinary costs add to arrears; tax default closes the business without tax debt.
- Voluntary liquidation uses remaining value to pay arrears and writes off any unpaid balance.
- Quarterly summary and UI include the arrears balance.

### Hiring and firing correctness

- Employee insertion uses the hire validation pipeline.
- Firing an unknown employee reports an error instead of silently appearing successful.

### Local partnership write guards

- Direct pricing, production, lifecycle, branch, wallet, and employee write actions use the same majority-or-approved-proposal check.
- Player role assignment and unassignment now use the same local ownership check.
- An approval is only accepted for a pending proposal from another player partner. If application fails, the proposal returns to pending and the approver receives an error notification.
- A proposal is marked approved only after the requested state change is observable. This covers pricing, production, hiring, employee updates, freeze/unfreeze, branch opening, and closure.
- Unsupported, incomplete, unaffordable, or no-op proposal actions remain pending and notify the approver.

### Host business snapshot registry

- The host maintains a business snapshot registry from its own state, player turn submissions, and `BUSINESS_SYNC` events.
- Shared-business updates can now be authorized against a room snapshot even when the host is not itself a partner.
- Snapshot entries are refreshed after authoritative business updates and cleared on room reset.
- A branch created directly or by an approved partner proposal synchronizes the affected business network to all partners through `BUSINESS_SYNC`.

## Remaining gaps and limitations

### GAP-01: Governance coverage still needs a complete matrix

- The main direct business writes and proposal approvals have store-level guards, but not every action has majority/equal/minority regression coverage.
- Role assignment and legal-case decisions follow their own role/employee permission rules; their relationship to partnership voting remains unspecified.
- Follow-up: complete the per-action test matrix and define which non-owner roles may perform shared-business operations.

### GAP-03: Room-turn performance is not benchmarked

- The host waits for all active player submissions and processes each player's personal turn. Shared-business inputs and final outcomes converge, but the full room-turn processor still runs per participant.
- A functional 10-player batch test exists; it is not a performance benchmark and does not establish a safe player limit.
- Follow-up: benchmark realistic 10+ player rooms and profile business-heavy saves before publishing a capacity guarantee.

### GAP-04: Governance coverage for every operation needs expansion

- Price, quantity, auto-purchase, lifecycle, branch, employee, and wallet-affecting writes have explicit local checks or proposal gating.
- The local proposal permission helper now rejects minority shares even when passed an approved proposal; the test matrix still needs expansion across every operation.
- The regression matrix is not yet complete for every operation and ownership category.
- Follow-up: test majority, equal-share approved, equal-share pending, and minority cases for every write action.

## Verification

- 56 focused tests in 8 suites passed, covering settlement, permissions, lifecycle, branch synchronization, and proposal behavior.
- `pnpm typecheck` is blocked by deleted deal modules and `room-identity`, plus an existing `LobbySettingsProps` mismatch; those errors are outside the business changes.
- The room-turn test is present but cannot currently run because its imports transitively depend on the deleted multiplayer/deal modules. The 10-player test is therefore not verified in this worktree.
