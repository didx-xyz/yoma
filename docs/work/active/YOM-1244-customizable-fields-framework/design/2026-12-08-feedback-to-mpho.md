# Feedback to Mpho — what we can do now vs next year (2026-12-08)

Draft for Slack / YOM-1326. Edit freely.

---

Hi Mpho — here's what we can realistically change before we go on leave, and what should wait for next year. The timeline is tight: we need the product owner's yes or no on the "now" list **by tomorrow morning (Wednesday 9 Dec)**. We build Wednesday and Thursday, hand over to UAT on Stage on **Friday 12 Dec**, and if UAT is happy we deploy to Production on **Monday 15 Dec**, with standby on Tuesday (our last day). To be blunt: every half-day the decision slips, one item drops off the "now" list — the list below is what fits two full build days, and there is no slack after that. If there is still no decision by Wednesday lunchtime, only the search-bar change goes ahead; by Thursday morning, nothing does. The changes below are the minimal versions — small, low-risk edits to what is already on Stage, not redesigns.

**Now (ready for UAT on Friday, Production on Monday)**

- Search bar: remove the five-part bar (Search / What / Where / How / Requirements). One search box with a Filters button instead, on desktop and phone.
- Filters: one Filters dialog window for both desktop and phone (today phones use a separate slide-up panel). It keeps everything that is there now — the collapsible sections, categories, countries and languages with a search box.
- Shortcut chips: the quick searches (Under an hour, Remote, …), the category chips and the opportunity type chips (Jobs, Learning, Events, …) move out of the purple header into one row under the search box.
- Preferences: the on/off switch is renamed — "For you" (your preferences are applied) and "All" (everything). The "Your feed is tuned to…" banner and the preferences questions stay as they are.
- Opportunity page: rename the section headers to Camila's wording (Overview, Requirements, Who it's for, What you gain, Details); add "Contract" to the facts at the top so it reads pay · contract · where · closing date · positions; add the "What this adds to your YoID" box.
- YoID: rename the Overview tab to "YoID" and the Passport tab to "Credentials". Adding "My YoID" to the top menu is a problem — the menu is already full (Home, About, Opportunities, Marketplace, Refer a friend, language, profile), and on a phone there is no room at all. If the product owner wants it there, please suggest in the prototype what should move or go to make space; otherwise it stays reachable from the profile menu as today.

**Next year (needs a proper design and a decision each)**

- Search bar picks should win over saved preferences (today a saved preference can hide what the youth searched for). Small change, but not safe to rush into this release.
- Opportunity page: each section as its own tab; a "How to complete" section with the provider's proof instructions.
- Showing age or country limits on the opportunity cards (first decide: is age a rule or just a hint?).
- YoID: list views for Credentials, Opportunities and Skills; the three-tab layout, Identity tab, "share your YoID" and help text.

Once the product owner has agreed the scope, please create one Linear ticket per item under YOM-1244, each with the detail (which screen, what changes, what the tester should see). We start on a ticket only once it exists — with the time we have, we cannot work from the Slack thread or the prototypes. If the product owner wants anything else in the "now" list, please write it in plain words on YOM-1326 by tomorrow morning.
