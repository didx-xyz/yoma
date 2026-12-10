import React from "react";
import { useDiscovery } from "../../state/DiscoveryContext";

/**
 * The master preference switch as two labelled options (YOM-1330): "For you" = the saved
 * preferences apply to this search, "All" = everything, preferences off. Same state as the
 * toggle it replaces (`preferencesOff`); the preferences themselves are never changed here. One
 * component for both homes, the banner and the dialog's preference block.
 */
export const ForYouSwitch: React.FC = () => {
  const { state, dispatch } = useDiscovery();
  const off = state.preferencesOff;
  const option = (
    label: string,
    active: boolean,
    nextOff: boolean,
  ): React.ReactNode => (
    <button
      type="button"
      aria-pressed={active}
      onClick={() =>
        !active && dispatch({ kind: "setPreferencesOff", off: nextOff })
      }
      className={`min-h-7 rounded-full px-3 text-[11px] font-semibold ${
        active ? "bg-purple text-white" : "text-purple hover:bg-purple-tint"
      }`}
    >
      {label}
    </button>
  );
  return (
    <span
      role="group"
      aria-label="Use my preferences"
      className="border-purple-tint flex shrink-0 items-center rounded-full border bg-white p-0.5"
    >
      {option("For you", !off, false)}
      {option("All", off, true)}
    </span>
  );
};
