import type { Snapshot } from "@/offline/types";

/** The server stops sending old pop-ups but still lists them in `popupsKept`: carry the phone's copy over, drop anything else that vanished. */
export const keepStalePopups = (next: Snapshot, previous: Snapshot | null): Snapshot => {
  const kept = new Set(next.popupsKept ?? []);
  const fresh = next.popups ?? [];
  const carried = (previous?.popups ?? []).filter((popup) => kept.has(popup.id) && !fresh.some((entry) => entry.id === popup.id));
  if (carried.length === 0) return next;
  return { ...next, popups: [...fresh, ...carried].sort((a, b) => a.id - b.id) };
};
