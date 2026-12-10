import React from "react";
import ScrollableContainer from "~/components/Carousel/ScrollableContainer";
import { useDiscovery } from "../../state/DiscoveryContext";
import { OPTION_TONE_CLASS, type OptionTone } from "../Filters/FilterControl";
import { useToggleType } from "../Filters/TypeRow";
import { HERO_BONE_CLASS } from "./heroSkeleton";
import { QuickSearchRow } from "./QuickSearchRow";

/**
 * The hero's one shortcut row under the search box (YOM-1330): the opportunity types, then the
 * quick searches, then the categories with their "Show all" — every chip a one-tap filter, the
 * three sets that used to sit above the bar (quick searches), inside its What segment (types)
 * and under it (categories). Nothing about what a chip DOES changed: the types toggle with the
 * Filters dialog's own rule (`useToggleType`), the quick searches and categories are the same
 * components in their `bare` form. Desktop wraps and centres; below `md` the row drag-scrolls
 * sideways like the hero rows did.
 */
const TypeChips: React.FC = () => {
  const { state, lookups, effectiveFilters } = useDiscovery();
  const toggle = useToggleType();
  if (lookups.typesFailed) return null;
  if (lookups.types.length === 0)
    return lookups.status.types === "loading" ? (
      <>
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={`type-bone-${i}`}
            aria-hidden
            className={`inline-flex min-h-7 w-20 shrink-0 rounded-full md:min-h-9 ${HERO_BONE_CLASS}`}
          />
        ))}
      </>
    ) : null;
  return (
    <>
      {lookups.types.map((type) => {
        // The colour rule, as in every chip section (2026-10-07): this search's pick is green,
        // the goal's inherited type a white pill with a purple outline.
        const tone: OptionTone = state.filters.types.includes(type.name)
          ? "manual"
          : effectiveFilters.types.includes(type.name)
            ? "inherited"
            : "off";
        return (
          <button
            key={type.id}
            type="button"
            aria-pressed={tone !== "off"}
            onClick={() => toggle(type.name)}
            className={`inline-flex min-h-7 shrink-0 items-center rounded-full border px-2.5 text-[11px] font-semibold whitespace-nowrap md:min-h-9 md:px-3 md:text-xs ${OPTION_TONE_CLASS[tone].pill}`}
          >
            {type.displayName}
          </button>
        );
      })}
    </>
  );
};

/** One row of the hero: wraps and centres from `md`, drag-scrolls sideways below it. */
const HeroRow: React.FC<{ children: React.ReactNode; minHeight: string }> = ({
  children,
  minHeight,
}) => (
  // The min-height reserves the row's line before the lookups resolve, as the badge rows did,
  // so the hero does not grow as they arrive.
  <div className={`min-w-0 ${minHeight}`}>
    <div className="hidden flex-wrap justify-center gap-2 md:flex">
      {children}
    </div>
    <div className="md:hidden">
      <ScrollableContainer
        className="flex gap-2 overflow-x-auto pb-1"
        showShadows={true}
        shadowFromClassName="from-purple" // the hero's background — the fade must match it
      >
        {children}
      </ScrollableContainer>
    </div>
  </div>
);

/**
 * The hero's shortcut rows under the search box (YOM-1330, as revised 2026-12-10): the quick
 * searches, then "OPPORTUNITY TYPE" over the type chips. "Browse by category" is hidden for
 * now (Jason, 2026-12-10) — it may move below the hero; the component and its `bare` form stay.
 */
export const ShortcutChipRow: React.FC = () => (
  <div className="flex flex-col gap-3">
    <HeroRow minHeight="min-h-8 md:min-h-10">
      <QuickSearchRow bare wrap={false} />
    </HeroRow>
    <section aria-label="Opportunity type">
      <h2 className="text-purple-soft pb-2 text-center text-[10px] font-bold tracking-widest uppercase md:text-xs">
        Opportunity type
      </h2>
      <HeroRow minHeight="min-h-8 md:min-h-10">
        <TypeChips />
      </HeroRow>
    </section>
    {/* <CategoryCarousel /> — hidden pending the PO's call on where categories live */}
  </div>
);
