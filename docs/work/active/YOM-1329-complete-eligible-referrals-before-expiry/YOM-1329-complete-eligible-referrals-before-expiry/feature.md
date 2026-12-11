# Feature: Complete eligible referrals before expiry

## Meta

- **Ticket**: [YOM-1329](https://linear.app/didx/issue/YOM-1329/complete-eligible-referrals-before-expiry)
- **Epic**: [Standalone hotfix](../README.md)
- **Owner**: Adrian
- **Areas**: api
- **Status**: review — locally committed; pre-push hook follow-up awaiting commit/push
- **Started**: 2026-12-09

## Problem / Goal

A Pending referral can have met its requirements on time but still be expired because the completion worker ran late. Separate bulk-expiry writers can also overwrite a claim that another worker has just completed.

Complete eligible Pending claims before expiring the remainder. Already-terminal claims remain untouched. Use the existing reward, counter, notification and Any/All progress implementation.

## Plan

1. Programme expiry closes referral links and abandons unclaimed Initiated usages, but does not bulk-expire Pending claims.
2. The existing claim-expiry job selects due Pending claims, including those on expired programmes, and invokes the existing per-user progress processor.
3. Under the existing per-user and row locks, that processor checks completion first, then expires only claims that did not qualify.
4. Reuse the model's DateCompleteBy and pathway DateCompleted. Do not introduce a second pathway evaluator or another sweep abstraction.

## Tasks

- [x] Restore this issue's tracked code to the original branch baseline and preserve the rejected implementation outside the working tree.
- [x] Remove the direct Pending bulk-expiry writer.
- [x] Route the existing expiry job through normal completion processing.
- [x] Reuse existing deadline and pathway-date calculations.
- [x] Add focused regression coverage for timely/late completion, closed programmes, terminal claims, missing required dates and expiry dispatch.
- [x] Finish verification and handoff.
- [x] Adrian reviews the replacement diff.
- [ ] Commit/push, release, integrate into master, then separately review and apply historical recovery.

## Decisions

- 2026-12-11: Adrian requested a clean restart. The discarded orchestration and duplicate pathway evaluator are not part of this implementation.
- ProgrammeBackgroundService, service interfaces, maintenance progress sweeps and the manual recovery job remain unchanged from the branch baseline. No new service, job, mode flag, migration or dependency is introduced.
- Only normal completion processing writes Pending to Completed or Expired. Scheduled selection is a worklist, not authority to overwrite a claim's status. Recheck Pending under its existing row lock.
- Programme/link closure and claim settlement are deliberately separate: Pending claims wait for the existing usage-expiry job or a normal progress event. The job retries closed programmes even when there is no elapsed completion window.
- DateCompleteBy already combines programme end and claim window and rounds to the end of the day. Reuse that existing model contract rather than reproduce the older timestamp-only cutoff. Processing now agrees with the deadline displayed to the youth.
- Reuse pathway DateCompleted: Any uses the earliest qualifying completion; All uses the latest. All must return no date if a required child date is missing, rather than silently ignoring it. Missing required evidence during delayed processing is an error, not a guessed reward or a forced expiry.
- Onboarding gates completion, not expiry. Keep current phone/social proof rules, progress percentages, reward pools and caps. Health closure without an elapsed configured deadline retains the previously agreed current-requirements policy; no immutable historical closure time is reconstructed.
- No production writes or deployment during implementation. Historical recovery remains a separate reviewed operation.
- 2026-12-11 review: Keep the established `while (executeUntil > DateTimeOffset.UtcNow)` batch loop in claim expiry. Advance through the fixed user snapshot so failed or still-Pending users cannot repeat within a run. As with the standard batch pattern, finish the current batch before checking the time limit again.
- 2026-12-11 documentation review: Keep one maintained handover for this issue. Update it for subsequent review changes rather than adding incremental session notes; keep feature status and decisions here.
- 2026-12-11 final review: Retain the trailing `if (executeUntil <= DateTimeOffset.UtcNow) break;` alongside the standard timed while loop, matching the existing background-job pattern. Do not include data-repair scripts in this hotfix.
- 2026-12-11 database review: Use the existing execution-strategy `clearTrackedChanges` option for each claim transaction, as with CSV rollback probes. A synthetic transient failure after reward scheduling reproduced stale tracked state on automatic replay without this option; replay passes with it enabled.
- Acquire the claim row lock through an ID-only query, then load its joined state within the same transaction. The PostgreSQL overlap check reproduced a joined locking read returning no result after waiting on another worker's status update. The root lock followed by a fresh read allows the existing terminal-state guard to skip that claim safely.
- 2026-12-11 pre-commit package review requested by Adrian: update compatible stable packages while retaining net10.0 and CsvHelper 33.1.0. Keep Microsoft framework packages at 10.0.16, Npgsql EF at 10.0.4 and Serilog.AspNetCore at 10.0.0. Swashbuckle 11 was tested during restore but rejected because its OpenAPI 3.x dependency conflicts with Microsoft.AspNetCore.OpenApi 10's OpenAPI 2.x range; retain the existing 10.3.1 set rather than force an override. See the handover for the final package set and security audit.
- 2026-12-11 push follow-up: the shared pre-push hook compared against origin/master, so current-based API hotfixes incorrectly triggered web lint for branch drift. Read Git's pushed ref pairs instead: compare existing remote/local tips, or inspect commits not already on that remote for a new branch. Keep API formatting and web lint mandatory for their actual outgoing changes; do not disable Husky or change the machine's tooling to conceal the incorrect comparison.

## Recovery

Data repair is deferred until the hotfix is deployed and validated. No repair script is included in the repository, and no live repair has been performed. Reassess the affected records with fresh production evidence afterwards; the code fix does not reopen existing Expired claims automatically.

## Out of Scope

Parent programme/link counter-concurrency refactoring, general reopening of expired claims, new jobs, framework upgrades and changing programme requirements.

See the [single maintained handover](handoffs/2026-12-11-a.md) for current implementation, verification limits and remaining work.
