# Business Readiness Report

## Completed

- Documented business lifecycle, staffing, partnership, financial, and online acceptance rules in `business-contract.md`.
- Added aggregate non-tax arrears, ordered settlement, closure write-off behavior, and arrears display in the business summary.
- Added host-side business-update validation for event shape, sender presence, target presence, share rights, and approved equal-share proposals.
- Added host batching for room turns. Shared businesses combine partner roles, skill levels, work intensity, and salary inputs; the largest-share partner's business result is copied to all partners while personal fields remain local.
- Filtered employee assessments for recipients without owner/manager access.
- Applied a common majority-or-approved-proposal guard to direct shared-business writes; failed approvals remain pending and notify the approver.
- Added postcondition checks so proposals remain pending when their underlying operation is rejected or makes no state change.
- Tightened local permissions so an approved proposal does not grant write access to a minority owner.
- Added a host business snapshot registry populated from local state, turn submissions, business sync events, and authoritative updates.
- Synchronized new branch snapshots to every partner for both direct and approved-proposal openings.
- Added ownership guards to player role assignment and unassignment.
- Added focused tests for settlement, update authorization, pricing permissions, shared role/payroll calculation, room coordination, and a 10-player turn batch.

## Verification

- 56 focused tests in 8 suites passed, covering settlement, permissions, lifecycle, proposals, and branch synchronization.
- `pnpm typecheck` is blocked by deleted deal modules and `room-identity`, plus an existing `LobbySettingsProps` mismatch; those errors are outside the business changes.
- Room-turn and 10-player tests are present but cannot currently run because their imports transitively depend on the deleted multiplayer/deal modules.

The verification status above describes this checkout, not a clean baseline.

## Remaining limitations

1. The room processor calculates each participant's turn separately, then selects the largest-share partner's business result and copies it to participants. This converges state but is not a single shared-business calculation.
2. Partnership governance still needs a complete ownership/action regression matrix. Role assignment and legal-case decisions use separate role permissions whose relationship to partnership voting is not yet specified.
3. The 10-player test uses players with no businesses; it verifies room batching only and does not establish a business-heavy capacity or latency target.
