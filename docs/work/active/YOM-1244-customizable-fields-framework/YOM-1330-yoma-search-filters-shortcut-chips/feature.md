# Feature: YOM-1330 — Search, filters, shortcut chips, preferences, opportunity page and Yo-ID changes

## Meta

- **Feature**: UAT simplification round (UAT Fri 12 Dec, Production Mon 15 Dec)
- **Epic**: [YOM-1244](../README.md)
- **Ticket**: [YOM-1330](https://linear.app/didx/issue/YOM-1330) — duplicates the scope agreed on [YOM-1326](https://linear.app/didx/issue/YOM-1326) (the design-review ticket); YOM-1330 is the one being worked
- **Owner**: Jason
- **Areas**: web
- **Status**: in-progress — shipped in PR #2061 (master `719aa0466`), **reverted** at the users' request (revert PR on branch `revert/yom-1330-search-ui`); the work continues on `feature/yom-1330-search-ui-v2`
- **Started**: 2026-12-09

## Problem / Goal

The product owner's UAT found Discover busy (four control rows) and the Yo-ID naming unclear. The
PO and BA agreed six minimal changes (ticket + 2026-12-09 e-mail): one search box + Filters
button, one Filters dialog on both breakpoints, the shortcut chips in one row, "For you / All"
instead of the toggle, the opportunity page's section names, a Contract chip and a "What this adds
to your Yo-ID" box, and the Yo-ID tab renames. Nothing else changes; no API work.

## Out of Scope

- Search-bar picks overriding saved preferences (the real UAT blocker — see the [PO prototype review](../design/2026-11-30-po-prototype-review.md) §4); still "joined" as before.
- Real tabs with hidden panels, a "How to complete" section, eligibility on cards, Yo-ID list views / three-tab layout / Identity / sharing / help copy.
- "My Yo-ID" in the top navigation (no room; raised with the PM 2026-12-08).

## Plan

All in `src/web`; the filter state, reducer, request composition and the Filters dialog's blocks are untouched.

| Item | Change | Where |
| --- | --- | --- |
| 1 Search bar | `SegmentedSearchBar` + `SectionPopover` deleted; the hero renders `FreeTextSearchInput` + the `#btnDiscoveryFilters` button + `SavedOpportunitiesLink` on every breakpoint. The mobile summary pill and `lib/segmentTone.ts` / `iconForSegment` go with them. | `Discover/DiscoverySurface.tsx` |
| 2 Filters dialog | `FiltersSheet` deleted; `FiltersDialog` (already full-screen below `md`) is the one container. | `DiscoverySurface.tsx`, `Filters/FiltersDialog.tsx` |
| 3 Shortcut chips | New `ShortcutChipRow` inside the purple hero under the search box: row 1 `QuickSearchRow bare` · row 2 the "OPPORTUNITY TYPE" label · row 3 type chips (`useToggleType`, extracted from `TypeRow`) · `CategoryCarousel` commented out for now (may move below the hero). Each row wraps and centres from `md`, drag-scrolls below. | `Discover/ShortcutChipRow.tsx`, `Filters/TypeRow.tsx`, `QuickSearchRow.tsx`, `CategoryCarousel.tsx` |
| 4 Preferences switch | New `ForYouSwitch` (two buttons, `aria-pressed`) replaces the daisyUI toggle in the banner and the dialog's preference block; same `setPreferencesOff` action. | `shared/ForYouSwitch.tsx`, `shared/PreferenceBanner.tsx`, `Filters/PreferencesBlock.tsx` |
| 5 Opportunity page | `GROUPS` labels About→Overview, Impact→What you gain (ids unchanged). `jobContractLabel` extracted from `cardFacts`; `detailBadges` gains a `contract` badge (Pay · Reward · **Contract** · How · Dates · Places) that jumps to Additional details. `YoidBox` renders as the last What-you-gain card: one sentence per type + skill chips (never for Jobs), gated on `verificationEnabled`. | `TabbedDetails/OpportunityDetailSections.tsx`, `detailBadges.ts`, `DetailFactBadges.tsx`, `discovery/lib/cardFacts.ts` |
| 6 Yo-ID | `YOID_TABS.overview.label` "Yo-ID", `YOID_TABS.passport.label` "Credentials"; breadcrumb reads them. User-facing "Passport" copy followed (modal, hint, add/completed pages, completion dialog notes, page titles). Routes unchanged. | `components/YoID/yoidTabs.ts` and the listed strings |

e2e: `e2e/youth/opportunity-details.spec.ts` ids `#lnkDiscoverySaved` / `#lblDiscoverySavedCount` (the Md/Sm pair is gone with the second render).

## Tasks

- [x] 1 Search bar
- [x] 2 Filters dialog on both breakpoints
- [x] 3 Shortcut chip row
- [x] 4 For you / All switch
- [x] 5 Section names, Contract chip, Yo-ID box
- [x] 6 Yo-ID tab and breadcrumb renames
- [x] e2e ids updated; discovery-filters, opportunity-details, yoid, yoid-tabs, passport-status run locally
- [x] PR #2061 (2026-12-14)
- [ ] Stage deploy, UAT, Production (Mon 15 Dec)

## Decisions

- 2026-12-09: Chips stay inside the purple hero, under the search box. The ticket (§3) says "keep their current position"; the e-mail says "move out of the purple header". The ticket is the signed-off artefact and in-hero is the smaller change; moving the row into the white area is a one-line move of `<ShortcutChipRow />` plus the bone/shadow colours if the PO wants it.
- 2026-12-09: Filters dialog on both breakpoints follows the e-mail (ticket §2 says "no change"); the dialog already rendered full-screen below `md`, so the sheet was a duplicate container. The floating Filters button stays.
- 2026-12-09: Tab label is "Yo-ID", not "YoID" — the product's own spelling everywhere else in the app.
- 2026-12-09: The Yo-ID box is gated on `verificationEnabled`, not an issuance flag: `OpportunityInfo` (the public model) does not carry `credentialIssuanceEnabled`, and a completion that is never verified adds nothing. The credential line therefore assumes issuance follows verification, which is how every type is configured. Jobs show the credential line only — their skills are requirements, never awarded.
- 2026-12-09: Contract chip = the card's existing "employment" fact (`jobContractLabel`: type · schedule · duration), so the card and the page can never disagree. It opens Additional details, where the fields live.
- 2026-12-10 (Jason's review): hero rows are quick searches → "OPPORTUNITY TYPE" label → type chips → the category section as it was (its own label), not one mixed row; the search row is capped at `md:max-w-3xl` on desktop; the banner's preference chips scroll sideways on every breakpoint (`AppliedChips scroll`), as the dialog's do. The Yo-ID box moves to **What you gain** (last card, after the 2026-12-10 fixes) (the group is kept visible whenever the box shows), drops the credential title and reads "Completing this {course|job|event|impact action|programme} adds a verified achievement[ and the skills it covers] to your YoID profile." plus the skill chips; "YoID" here is the PO's wording.
- 2026-12-10: "Browse by category" is commented out in `ShortcutChipRow` (Jason) — it may move below the hero; `CategoryCarousel` and its `bare` form stay for that. Categories remain in the Filters dialog.
- 2026-12-10: "Pay and rewards" moves from Overview to **What you gain** (it is what you get); Topics moves from What you gain to Overview (it is what the opportunity is about). Group ids and the header chips' jumps are unchanged.
- 2026-12-10: "Pay and rewards" is one line when open — the amount (ZLTO icon) and the marketplace line; the state explanation (`incentive.body`) is the line's tooltip, or the line itself when there is no amount — so the card is as tall as "Skills you will learn" beside it on desktop.
- 2026-12-14: Users asked for a rollback after the Stage/Prod release. #2061 is reverted as one commit on `revert/yom-1330-search-ui` (docs kept); the same change is re-applied on `feature/yom-1330-search-ui-v2` from the reverted master, so the next iteration starts from the shipped state and nothing is lost.
- 2026-12-10: e2e precondition — `discovery-filters:175` and `opportunity-details:47` assume the seed youth has **no saved preferences**. A `UserPreferences` row written at 05:49 UTC (a signed-in wizard run, not the code) made both fail; fresh containers reset it. Not a YOM-1330 regression.

## Links

- Epic: [YOM-1244](../README.md)
- Ticket: [YOM-1330](https://linear.app/didx/issue/YOM-1330); duplicate scope of [YOM-1326](https://linear.app/didx/issue/YOM-1326)
- PRs: [PR #2061](https://github.com/didx-xyz/yoma/pull/2061)
- Designs: [PO prototype review](../design/2026-11-30-po-prototype-review.md), [feedback to Mpho](../design/2026-12-08-feedback-to-mpho.md)
- Related: [YOM-1262](../YOM-1262-ui-apply-user-presets-to-opportunity-discovery/feature.md), [YOM-1283](../YOM-1283-ui-youth-opportunity-credential-display/feature.md)
