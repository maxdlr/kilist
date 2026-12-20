import type { Snapshot } from "@/offline/types";

/** The server stops sending old special lists but still lists them in `specialListsKept`: carry the phone's copy over, drop anything else that vanished. */
export const keepStaleSpecialLists = (next: Snapshot, previous: Snapshot | null): Snapshot => {
  const kept = new Set(next.specialListsKept ?? []);
  const fresh = next.specialLists ?? [];
  const carried = (previous?.specialLists ?? []).filter((specialList) => kept.has(specialList.id) && !fresh.some((entry) => entry.id === specialList.id));
  if (carried.length === 0) return next;
  return { ...next, specialLists: [...fresh, ...carried].sort((a, b) => a.id - b.id) };
};
