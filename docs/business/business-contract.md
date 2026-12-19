# Business Contract (ArtSurv)

This document defines the expected product behavior for the in-game business system.
It is the acceptance contract for implementation, tests, and release checks.

## Scope

Included:

- Business lifecycle: open, freeze, unfreeze, close, branch expansion.
- Operational controls: price, quantity, production.
- Hiring and firing: NPC employees and player-as-employee.
- Business finances: income, expenses, taxes, net profit.
- Role-based work intensity, business qualities, and quarterly role events.
- Partnership governance and synchronization.

Excluded:

- Non-business personal events, education, banking-only features.

## 1) BusinessLifecycle

### Player actions

- Open new business.
- Open branch from existing business.
- Freeze and unfreeze business.
- Close business permanently.

### Invariants

- Closed business is removed from player businesses.
- Frozen business cannot keep active employees and loses stock.
- Unfreeze requires funding according to unfreeze rules.
- Branch opening requires sufficient money.

### Expected state updates

- `player.businesses[]` is the source of truth for lifecycle transitions.
- Freeze sets `state: "frozen"` and resets operational resources.
- Unfreeze transitions to `state: "opening"` with opening progress.
- Close removes business and returns liquidation value to player.

### Expected user signals

- Error notifications on insufficient funds.
- Success/info notifications on lifecycle transitions.

## 2) PricingAndQuantity

### Player actions

- Change price.
- Change production quantity (non-service businesses).

### Invariants

- Price must be clamped to valid range.
- Quantity change is not allowed for service businesses.
- Networked businesses keep price sync behavior where applicable.

### Expected state updates

- Price/quantity are updated on the selected business (or synchronized network).
- Product `pricePerUnit` recalculates after price changes for goods businesses.

### Expected user signals

- Error message when quantity is changed for service business.
- Proposal notifications when approval is required by partnership rules.

## 3) HiringAndFiring

### Player actions

- Hire NPC candidate.
- Hire family member.
- Join business as employee.
- Fire employee or leave own role.

### Invariants

- Hiring requires energy cost.
- Hiring must respect employee capacity and budget validations.
- Firing must remove only target employee.
- Role ownership consistency must be preserved after fire/leave.

### Expected state updates

- `business.employees` updates are followed by metrics recalculation.
- Family member hiring marks family employment linkage.
- Join/leave actions maintain player employment consistency.

### Expected user signals

- Errors for validation failures (energy, rights, limits, funds).
- Success/info notifications for hire/fire results.

## 4) EmployeeAndPlayerRoles

### Player actions

- Promote/demote employee.
- Set salary.
- Assign/unassign player role.

### Invariants

- Role changes are bounded by partnership permissions.
- Salary and stars updates keep employee object valid.
- Operational and managerial role constraints are respected.

### Expected state updates

- Employee updates are applied to target employee only.
- Role updates can trigger downstream KPI effects through business metrics.

### Expected user signals

- Promotion/demotion notifications.
- Rights-related error notifications for blocked actions.
- Employee work details remain hidden until an authorized owner/manager studies them.
- Player output in an assigned role depends on skill and selected work intensity.

## 5) FinancialOutcome

### Player actions

- Modify parameters that affect revenue/expenses.
- Run turn and receive quarterly business outcomes.

### Invariants

- For equal inputs, financial output is deterministic.
- Net profit depends on demand, pricing, market, employees, expenses, taxes.
- Metrics and finances remain finite and non-NaN.

### Expected state updates

- Quarterly summary and business metrics are updated through business logic.
- Wallet and player money changes happen through transactions where defined.

### Expected user signals

- Forecast and quarterly summaries reflect meaningful financial changes.
- Active business qualities and recent events are visible in business management.

## 6) BusinessQualitiesAndEvents

### Invariants

- Role-based events require the relevant role to be staffed and scale with its stars/skill.
- Active qualities have explicit quarter durations and effects that do not compound; new qualities do not lose a quarter on the turn they appear.
- Legal-case details are not exposed in the general quality summary. A staffed lawyer enables the owner/manager to settle, defend, or delay the case.
- Legal-case outcomes are recorded in business event history and synchronized to partners.
- Business account settlement never goes below zero. Taxes are paid before other expenses; unpaid tax closes the business without creating debt.
- Tax computed for the current quarter becomes payable in the next settlement; the current settlement pays the existing tax payable first.
- After current taxes, available cash pays accumulated non-tax arrears before current operating costs. Unpaid ordinary costs add to the aggregate arrears balance.
- Voluntary closure deducts arrears from liquidation proceeds; any unpaid remainder is written off.

### Expected user signals

- The business panel shows active buffs/debuffs, remaining duration, and recent event history.
- Legal-case actions report the outcome and clearly report missing lawyer, energy, or business funds.

## 7) PartnershipRights

### Player actions

- Directly apply changes or submit proposals depending on ownership share.
- Approve/reject partner proposals.

### Invariants

- `share > 50`: direct change allowed.
- `share = 50`: approval flow required.
- `share < 50`: write operations denied.
- Applies to all business actions, not only price/quantity.

### Expected state updates

- Proposal lifecycle statuses: pending -> approved/rejected.
- Approved proposals apply changes to business state.
- Direct updates and approved proposals trigger synchronization events.

### Expected user signals

- Clear permission feedback (blocked/direct/proposal).
- Proposal status visibility in UI.

## 8) SharedBusinessOnline

- The room host is authoritative for multiplayer business updates and room-turn commits.
- The host validates update shape, connected sender identity, business presence, share threshold, and an approved 50/50 proposal before relaying a shared-business update.
- A shared business present in multiple active player submissions uses one combined partner-role input: each partner's assigned roles, skill levels, work intensity, and salary are included once.
- Personal role effects, role-driven skill progression, and player employment details remain local to each participant.
- The room processor still processes each participant's turn separately. The partner with the largest share supplies the canonical shared-business outcome; ties are broken by player ID. Every participant receives that outcome while keeping their own personal business fields.
- Employee assessments are only retained for participants authorized to study business employees.
- Room commits wait for all active players' submissions for the same turn. The host still processes each player's personal turn separately; room performance for 10+ players must be benchmarked before making a capacity guarantee.

## Business Acceptance Matrix

- Lifecycle transitions are valid and recoverable.
- Hiring/firing cannot bypass rights, limits, or budget checks.
- Financial outcomes react predictably to business actions.
- Partnership matrix works consistently for all business action types.
- Shared-business financial outcomes and business-wide events converge to the same host-authoritative snapshot for all partners.
- A 10-player room batch completes without losing or duplicating player turn results.
- All critical flows are backed by automated tests.
