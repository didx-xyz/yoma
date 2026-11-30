/**
 * Cross-tab "the profile changed" signal (YOM-1262, 2026-11-30).
 *
 * `userProfileAtom` is per-tab memory, fetched once when the session is known (`Global.tsx`).
 * A save on the opportunity page or a profile edit in one tab left every other open tab on the
 * old saved count and country until a reload. Tabs share no state here — the one that changed
 * something posts, and every other tab refetches the profile into its own atom. Nothing is
 * persisted, so there is no second source of truth and nothing to clear on sign-out.
 *
 * Browsers without BroadcastChannel (Safari < 15.4) keep today's behaviour: a reload.
 */
const CHANNEL = "yoma.profile";

/** Tell the other tabs the signed-in user's profile changed on the server. */
export function notifyProfileChanged(): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage("changed");
  channel.close();
}

/** Run `onChange` whenever another tab posts; returns the unsubscribe. */
export function onProfileChanged(onChange: () => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => undefined;
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = () => onChange();
  return () => channel.close();
}
