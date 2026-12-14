# Feature: YOM-1332 — Front-End Developer Handover Pack

## Meta

- **Feature**: Front-end handover pack (documentation deliverable)
- **Epic**: none — standalone ticket, own folder
- **Ticket**: [YOM-1332](https://linear.app/didx/issue/YOM-1332)
- **Owner**: Jason
- **Areas**: web
- **Status**: review — pack drafted 2026-12-11, awaiting Jason's read-through and the Linear update
- **Started**: 2026-12-11

## Problem / Goal

The PM asked for a six-section handover pack so an incoming front-end developer can take over
`src/web` without Jason: repository and branches, architecture, UI/UX sources, API integration,
outstanding work, and system access. The deliverable is [`handover-pack.md`](./handover-pack.md)
in this folder; the Linear ticket links to it and carries only a plain-language summary.

## Out of Scope

- API (`src/api`), Keycloak and Helm handovers — other owners.
- Re-documenting the e2e harness or the custom-fields contract; the pack links to their folders.
- Exporting the pack to Google Docs/PDF (not requested).

## Plan

- Gather facts from the repo (branches via `gh pr list --head`, CI from `cicd.yml`, hosting from
  `helm/yoma-web/conf` and `ignore-build-step.sh`, web architecture from `src/web/src`).
- Write `handover-pack.md` following the ticket's contents table, engineer-level.
- Draft the Linear comment (BA-readable) and propose `In Review`.

## Tasks

- [x] Repo/branch/PR state verified (all Jason's branches squash-merged; open PRs are Dependabot + #2057)
- [x] §1 Source code & repository access
- [x] §2 Technical architecture
- [x] §3 UI/UX documentation (Figma history + design system in code)
- [x] §4 API & backend integrations
- [x] §5 Outstanding work — "None" per Jason
- [x] §6 User access & permissions
- [x] Jason reviews the pack
- [x] Commit + push on `feat/YOM-1332_front-end-developer-handover-pack`, PR #2062 (2026-12-14)
- [ ] Linear: comment + status `In Review` (needs go-ahead)

## Decisions

- 2026-12-11: Pack lives only in `docs/work/active/YOM-1332-…/handover-pack.md`, not under
  `docs/`; Jason's call.
- 2026-12-11: §1 states "no outstanding unmerged front-end changes". Local, unpushed commits on
  the author's machine (YOM-1330) are deliberately ignored; Dependabot PRs and stale 2024/2025
  branches are listed as branch structure, not as outstanding work.
- 2026-12-11: §5 is literally "None" per Jason. The repo still carries open feature docs under
  `docs/work/active/` and `known-gaps.md`; a successor finds them through the convention in §1.
- 2026-12-11: Production web is Vercel (`vercel/prod`), Dev/Stage are EKS via Helm — per Jason;
  `helm/yoma-web/conf/prod` exists but is not the serving path.
- 2026-12-11: §6 keeps the console links as given and names "SRE team" as grantor; no personal
  names (public repo). AWS/EKS access is not listed — SRE-only.

## Links

- Ticket: [YOM-1332](https://linear.app/didx/issue/YOM-1332)
- Deliverable: [handover-pack.md](./handover-pack.md)
- PRs: [#2062](https://github.com/didx-xyz/yoma/pull/2062)
- Related: `docs/work/README.md`, `src/web/AGENTS.md`
