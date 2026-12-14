import React from "react";
import { IoShapesOutline } from "react-icons/io5";
import {
  categoryIdByName,
  owningPreference,
} from "../../lib/preferenceMapping";
import {
  TYPE_ROW_HINT,
  TYPE_ROW_QUESTION,
  typeRowGoalLine,
} from "../../registry/filterSections";
import { useDiscovery } from "../../state/DiscoveryContext";
import { Message } from "../shared/Message";
import type { OptionTone } from "./FilterControl";
import { OPTION_TONE_CLASS } from "./FilterControl";
import { SectionHeader } from "./SectionHeader";

/**
 * Toggle one type by its enum name with the row's provenance rule: this search's own pick clears;
 * the goal's inherited type skips the preference for this search; anything else selects. Shared
 * with the hero's shortcut row (YOM-1330).
 */
export const useToggleType = (): ((name: string) => void) => {
  const { state, dispatch, effectiveFilters, fragments, skipPreference } =
    useDiscovery();
  return (name: string): void => {
    if (state.filters.types.includes(name)) {
      dispatch({ kind: "toggleType", name });
      return;
    }
    const prefKey = effectiveFilters.types.includes(name)
      ? owningPreference(fragments, "types", name)
      : null;
    if (prefKey) skipPreference(prefKey);
    else dispatch({ kind: "toggleType", name });
  };
};

/**
 * Block 5 — the opportunity type. Always open (no collapse chrome), but dressed like the
 * universal sections — same header, same value column, same divider — so the panel reads as one
 * list of nouns: the header is "Type" and the QUESTION is its subtitle. (A header that asked
 * "What type of opportunity?" while its neighbours said "Where" and "How long" was the only one
 * speaking a different grammar; the question still titles the popover, where it is the only
 * label on screen.) Multi-select, and it drives block 6: every selected type reveals its own
 * filters, and deselecting one takes its own clauses with it (`clearDepartedClauses`, in the
 * reducer, not here). Provenance-aware like every other control: selection shows the EFFECTIVE
 * types, and deselecting the inherited one skips the Goal preference for this search — the same
 * semantics as removing its chip. State carries the enum `name`; the label shows `displayName`.
 * Order comes from the lookup, already sorted Job · Learning · ImpactAction · Event · Entrepreneurship
 * · Other by `lib/typeOrder` (a seventh type lands after these; the row wraps). "Impact Action" is the
 * lookup's displayName — reference data — so there is no display map here.
 */
export const TypeRow: React.FC<{
  /** The popover supplies its own question title — skip the section header and divider. */
  hideHeader?: boolean;
  /**
   * Inside the Filters dialog's combined Type section (`TypeSection`, 2026-10-09): the section
   * header carries the question and the hint, so the row is the pills alone.
   */
  bare?: boolean;
}> = ({ hideHeader = false, bare = false }) => {
  const { state, lookups, search, effectiveFilters } = useDiscovery();
  const toggle = useToggleType();

  const selected = effectiveFilters.types
    .map((name) => lookups.types.find((t) => t.name === name)?.displayName)
    .filter((label): label is string => !!label);

  // While the goal's fragment survives and brings in a category, the same id the request sends.
  // Unresolved, the request sends the goal's type alone, so there is nothing to say.
  const goalCategoryId = search.goalCategoryNames
    ? categoryIdByName(lookups.categories, search.goalCategoryNames)
    : null;
  const goalCategory =
    lookups.categories.find((c) => c.id === goalCategoryId)?.name ?? null;

  return (
    <section className={hideHeader || bare ? "" : "border-gray border-b py-1"}>
      {!hideHeader && !bare && (
        <SectionHeader
          icon={IoShapesOutline}
          label="Type"
          value={selected.length > 0 ? selected.join(" · ") : "Any type"}
          subtitle={`${TYPE_ROW_QUESTION} ${TYPE_ROW_HINT}`}
          expanded={null}
        />
      )}
      <div className="flex flex-col gap-2 pb-3">
        {/* In the popover the question IS the title, so only the hint is left to say. */}
        {hideHeader && !bare && (
          <p className="text-gray-dark text-[13px] leading-snug">
            {TYPE_ROW_HINT}
          </p>
        )}
        {lookups.typesFailed ? (
          <Message kind="error">
            Couldn&apos;t load opportunity types.{" "}
            <button
              type="button"
              onClick={lookups.retry}
              className="font-semibold underline"
            >
              Retry
            </button>
          </Message>
        ) : (
          <div className="flex flex-wrap gap-2">
            {lookups.types.map((type) => {
              // The colour rule, as in every chip section (2026-10-07): this search's pick is
              // green, the goal's inherited type a white pill with a purple outline.
              const tone: OptionTone = state.filters.types.includes(type.name)
                ? "manual"
                : effectiveFilters.types.includes(type.name)
                  ? "inherited"
                  : "off";
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => toggle(type.name)}
                  className={`flex min-h-11 items-center rounded-full border px-3 text-xs font-semibold md:min-h-9 ${OPTION_TONE_CLASS[tone].pill}`}
                >
                  {type.displayName}
                </button>
              );
            })}
          </div>
        )}
        {goalCategory && (
          <p className="text-gray-dark text-[13px] leading-snug">
            {typeRowGoalLine(goalCategory)}
          </p>
        )}
      </div>
    </section>
  );
};
