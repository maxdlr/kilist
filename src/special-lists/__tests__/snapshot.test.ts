import { describe, expect, it } from "vitest";
import type { Snapshot } from "@/offline/types";
import { keepStaleSpecialLists } from "../snapshot";
import type { SpecialList } from "../types";

const specialList = (id: number, title: string) => ({ id, title }) as SpecialList;
const snapshot = (specialLists: SpecialList[], specialListsKept?: number[]) => ({ specialLists, specialListsKept }) as Snapshot;

describe("keepStaleSpecialLists", () => {
  it("keeps the phone's copy of a special list the server only lists as kept", () => {
    const previous = snapshot([specialList(1, "Old trip"), specialList(2, "Party")]);
    const next = keepStaleSpecialLists(snapshot([specialList(2, "Party, renamed")], [1]), previous);
    expect(next.specialLists).toEqual([specialList(1, "Old trip"), specialList(2, "Party, renamed")]);
  });

  it("drops a special list that vanished without being kept, such as one I left", () => {
    const previous = snapshot([specialList(1, "Left"), specialList(2, "Party")]);
    expect(keepStaleSpecialLists(snapshot([specialList(2, "Party")], []), previous).specialLists).toEqual([specialList(2, "Party")]);
  });

  it("prefers what the server sends when a kept special list comes back to life", () => {
    const previous = snapshot([specialList(1, "Stale copy")]);
    expect(keepStaleSpecialLists(snapshot([specialList(1, "Fresh")], [1]), previous).specialLists).toEqual([specialList(1, "Fresh")]);
  });

  it("has nothing to carry on a fresh phone", () => {
    const next = snapshot([], [1]);
    expect(keepStaleSpecialLists(next, null)).toBe(next);
  });
});
