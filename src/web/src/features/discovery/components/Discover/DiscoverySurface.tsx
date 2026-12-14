import { useRouter } from "next/router";
import React, { useEffect, useMemo, useState } from "react";
import { IoOptionsOutline } from "react-icons/io5";
import { JumpToTop } from "~/components/Common/JumpToTop";
import AnimatedText from "~/components/Opportunity/AnimatedText";
import { formatNumber } from "../../lib/format";
import { personalizeStepIndex } from "../../lib/wizardReturn";
import { useDiscovery } from "../../state/DiscoveryContext";
import { FiltersDialog } from "../Filters/FiltersDialog";
import { PersonalizeDialog } from "../Personalize/PersonalizeDialog";
import { CurrentFilters } from "../Results/CurrentFilters";
import { DiscoveryResults } from "../Results/DiscoveryResults";
import { FloatingFilterButton } from "../shared/FloatingFilterButton";
import { FreeTextSearchInput } from "../shared/FreeTextSearchInput";
import { KeepAnswersPrompt } from "../shared/KeepAnswersPrompt";
import { PreferenceBanner } from "../shared/PreferenceBanner";
import { DiscoveryLanding } from "./DiscoveryLanding";
import { SavedOpportunitiesLink } from "./SavedOpportunitiesLink";
import { ShortcutChipRow } from "./ShortcutChipRow";

/**
 * The whole discovery surface under one provider: the purple hero (title · count · one search
 * box with the Filters button · the shortcut chip row), then landing or results. Personalization
 * opens automatically on the first visit only; afterwards the banner, the dialog's preference
 * block and this surface's Edit entry points reopen it.
 *
 * YOM-1330 (2026-12-09): the segmented bar, its popovers and the mobile sheet are gone — one
 * search box and one Filters dialog on every breakpoint; the types, quick searches and
 * categories share one row under the box. The white area opens with the preference banner and
 * the framed Current filters row — ONE instance of each for landing and results — then the body.
 */
export const DiscoverySurface: React.FC = () => {
  const {
    state,
    dispatch,
    ready,
    count,
    preferences,
    migration,
    readPersonalizationSeen,
    chips,
    filterCount,
    hasFilters,
  } = useDiscovery();
  const router = useRouter();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [personalizeOpen, setPersonalizeOpen] = useState(false);
  // The step a deep link named (`?personalize=<step id>`, back from the profile page); `undefined`
  // for every other opening, which starts at the welcome or step 1.
  const [personalizeStep, setPersonalizeStep] = useState<number | undefined>();
  // The wizard seeds its draft from the stored preferences when it mounts, and Finish saves a
  // COMPLETE replacement: opened before they load, it would edit an empty draft and wipe them.
  // So it waits for them, however it was opened (`undefined` = not loaded, or the read failed).
  const wizardShown = personalizeOpen && preferences !== undefined;
  const closePersonalize = (): void => {
    setPersonalizeOpen(false);
    setPersonalizeStep(undefined);
  };
  // Results only once the search has a filter of its own (`hasActiveFilters`).
  const landing = !hasFilters;
  // One clock per render pass, so every card row shares identical urgency math.
  const now = useMemo(() => new Date(), []);

  // The page must not scroll behind an open dialog/sheet.
  useEffect(() => {
    document.body.style.overflow = filtersOpen || wizardShown ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [filtersOpen, wizardShown]);

  // Auto-open once: never captured (or skipped) before, and only after hydration. It yields to
  // the sign-in "keep your answers" offer — `pendingAnonymous` is `undefined` while that offer
  // is still being resolved and an object while it is on screen; only `null` clears the way.
  useEffect(() => {
    if (
      ready &&
      preferences === null &&
      migration.pendingAnonymous === null &&
      !readPersonalizationSeen()
    )
      setPersonalizeOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first-visit check only
  }, [ready, preferences, migration.pendingAnonymous]);

  // Deep link from outside the surface: ?personalize=1 (the avatar menu's "My preferences") opens
  // the wizard; ?personalize=<step id> (back from the profile page, `lib/wizardReturn.ts`) opens
  // it on that step. Then the URL is left clean — the param is an instruction, not state. Not
  // before the preferences have loaded (signed in: `GET /user/preferences`; anonymous: the
  // session read), which the wizard is seeded from; a failed read leaves the param unread.
  const preferencesLoaded = preferences !== undefined;
  useEffect(() => {
    if (!ready || !preferencesLoaded || router.query.personalize === undefined)
      return;
    setPersonalizeStep(
      personalizeStepIndex(router.query.personalize) ?? undefined,
    );
    setPersonalizeOpen(true);
    const query = { ...router.query };
    delete query.personalize;
    void router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
      scroll: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot per param sighting
  }, [ready, preferencesLoaded, router.query.personalize]);

  const editPreferences = (): void => setPersonalizeOpen(true);

  // The hero's rotating line. On results, the two preference sentences only while a preference
  // actually applies (round 10): signed out with no answers they would describe nothing.
  const refine = "Use the filters to narrow your search";
  // "1 matches your search" / "2 530 match your search" — the verb agrees with the count.
  const matching =
    count !== null
      ? `${formatNumber(count)} ${count === 1 ? "matches" : "match"} your search`
      : null;
  const resultsSentences = chips.some((c) => c.provenance === "inherited")
    ? [
        matching ?? refine,
        // The chips sit BELOW the hero, so "above the results" pointed the wrong way (browser
        // feedback, 2026-09-05).
        "These results use your preferences. Change them below",
        "You can switch your preferences off for this search",
      ]
    : matching !== null
      ? [matching, refine]
      : [refine];
  const heroSentences = landing
    ? [
        count !== null
          ? `${formatNumber(count)} open right now`
          : "Opportunities across jobs, learning, events and more",
        "Set your preferences once. Every search uses them",
        "Earn ZLTO while you build your future",
      ]
    : resultsSentences;

  return (
    // MainLayout centres a flex child, so the root must claim the full width itself —
    // the purple band then bleeds edge to edge while the content stays contained.
    <div className="flex w-full flex-col">
      <header className="bg-purple w-full px-4 pt-20 pb-4 text-white md:pt-24">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
          {/* Rendered on landing AND results, so switching between them never shifts the layout. */}
          <div className="text-center">
            <h3 className="text-xl font-semibold md:text-2xl">
              Find <span className="text-orange mx-2">opportunities</span> to{" "}
              <span className="text-orange mx-2">unlock</span> your future.
            </h3>
            <div className="flex justify-center pt-1">
              <AnimatedText
                // Remounted when the number of sentences changes, so it never holds an index
                // past the end of a shorter list (it only wraps on its 6s tick).
                key={heroSentences.length}
                sentences={heroSentences}
                linesBelowMd={2}
              />
            </div>
          </div>
          {/* One search box, the Filters button and the Saved link on every breakpoint
              (YOM-1330): the five-segment bar and the mobile summary pill are gone; every
              filter is reached through the dialog. */}
          <div className="mx-auto flex w-full items-center gap-2 text-black md:max-w-3xl">
            <div className="grow">
              <FreeTextSearchInput
                initial={state.filters.q}
                onCommit={(q) =>
                  dispatch({ kind: "patchFilters", patch: { q } })
                }
              />
            </div>
            <button
              id="btnDiscoveryFilters" // e2e
              type="button"
              onClick={() => setFiltersOpen(true)}
              className="bg-green hover:bg-green-dark flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
            >
              <IoOptionsOutline className="h-4 w-4" />
              <span className="max-md:sr-only">Filters</span>
              {filterCount > 0 && (
                <span className="text-green flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs">
                  {filterCount}
                </span>
              )}
            </button>
            <SavedOpportunitiesLink />
          </div>
          <ShortcutChipRow />
        </div>
      </header>

      <FloatingFilterButton onOpen={() => setFiltersOpen(true)} />

      {/* 32px is the page's vertical rhythm — hero → banner → Current filters → results — held
          to 24px below md, where the fold is the scarcer resource. */}
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4">
        <KeepAnswersPrompt />
        <PreferenceBanner onEdit={editPreferences} />
        <CurrentFilters onOpenFilters={() => setFiltersOpen(true)} />
        {landing ? (
          <DiscoveryLanding now={now} />
        ) : (
          <DiscoveryResults now={now} />
        )}
        {/* Under the rails or the pager: both run long, more so on a phone (2026-10-08). */}
        <JumpToTop />
      </main>

      {/* One container on every breakpoint (YOM-1330): the dialog is full-screen below `md`. */}
      <FiltersDialog
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        onEditPreferences={editPreferences}
      />
      {/* Mounted only while open — the dialog seeds its draft from stored preferences at mount. */}
      {wizardShown && (
        <PersonalizeDialog
          onClose={closePersonalize}
          initialStep={personalizeStep}
        />
      )}
    </div>
  );
};
