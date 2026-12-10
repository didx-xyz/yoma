# YOM-1330 — change log for the Linear ticket (draft, not posted)

Post as a comment on YOM-1330 once the PR is on Stage; move the ticket to In Review. Plain language for the BA/testers.

---

Built from the ticket and the 9 December e-mail; nothing beyond the six items. This ticket duplicates the scope that was agreed on YOM-1326 (the design-review ticket) — YOM-1330 is the one being delivered; YOM-1326 keeps the longer-term items (search picks overriding preferences, real tabs, "How to complete", eligibility on cards, the Yo-ID restructure).

**What changed on Stage**

1. **Search bar** — the five-part bar (Search / What / Where / How / Requirements) is gone. There is one search box with a Filters button, the same on desktop and phone. The Saved button stays beside it.
2. **Filters** — one Filters window for desktop and phone; the separate slide-up panel on phones is removed. Everything inside is as before: collapsible sections, categories, countries and languages with their search boxes, "Show N matches".
3. **Shortcut chips** — under the search box, inside the purple header, in rows: the quick searches (Under an hour, Climate action, Remote, Paid or rewarded), then the label "OPPORTUNITY TYPE" over the type chips (Job, Learning, Impact Action, Event, Entrepreneurship, Other). Tapping one works exactly as before. "Browse by category" is hidden for now — it may move below the purple header; categories are still in Filters. The search box is narrower on desktop. The "Your feed is tuned to…" chips scroll sideways, like the ones inside Filters.
4. **Preferences switch** — the on/off toggle is now two labels: **For you** (your preferences applied) and **All** (everything). Shown in the "Your feed is tuned to…" banner and inside Filters. The banner and the preference questions are unchanged.
5. **Opportunity page** — section headers read Overview · Requirements · Who it's for · What you gain · Details (Provider stays where an opportunity has one). The facts at the top gain **Contract** for jobs (e.g. "Permanent · Full-time · 6 months"), so the row reads pay · contract · where · closing date · positions where the opportunity has them. A new **"What this adds to your Yo-ID"** box sits last under **What you gain**: "Completing this course adds a verified achievement and the skills it covers to your YoID profile." (the word changes with the type — job, event, impact action, programme; jobs do not mention skills) with the skills listed under it. It shows only for opportunities that are verified on completion. "Pay and rewards" now sits under What you gain too (shorter: the amount and where to spend it), and Topics under Overview.
6. **Yo-ID** — the Overview tab is now **Yo-ID** and Passport is **Credentials**; the breadcrumb reads "Yo-ID › Credentials". Other mentions of "Passport" in the app now say Credentials or Yo-ID. Web addresses are unchanged.

**What to test**

- Discover, desktop and phone: type in the box and press Enter → results; Filters opens the same window on both; pick a type chip and a quick search from the rows; the Filters badge counts them. No "Browse by category" row under the chips.
- Set preferences (Personalize my feed): the banner shows "For you" selected; tap "All" → everything shows and the banner says preferences are off; tap "For you" → back. With several preferences the chips scroll sideways.
- Open a job: the Contract fact is at the top (where the job has employment type / schedule / duration); tapping it opens Additional details. Section headers read as above. Under "What you gain" (after Pay and rewards and Skills), the "What this adds to your Yo-ID" box reads "Completing this job adds a verified achievement to your YoID profile." Open a learning opportunity with skills: the sentence adds "and the skills it covers" and lists them.
- Yo-ID: tabs read Yo-ID · Wallet · Credentials · Opportunities · Skills; the Credentials page breadcrumb reads "Yo-ID › Credentials".

**Testing done before Stage** — browser checks on desktop and phone; automated browser tests for discovery filters, opportunity details, Yo-ID tabs, credentials and the Yo-ID home all pass on a fresh local stack; unit tests pass.

**Not in this release** — see YOM-1326.
