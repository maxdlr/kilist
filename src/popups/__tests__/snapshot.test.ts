import { describe, expect, it } from "vitest";
import type { Snapshot } from "@/offline/types";
import { keepStalePopups } from "../snapshot";
import type { Popup } from "../types";

const popup = (id: number, title: string) => ({ id, title }) as Popup;
const snapshot = (popups: Popup[], popupsKept?: number[]) => ({ popups, popupsKept }) as Snapshot;

describe("keepStalePopups", () => {
  it("keeps the phone's copy of a pop-up the server only lists as kept", () => {
    const previous = snapshot([popup(1, "Old trip"), popup(2, "Party")]);
    const next = keepStalePopups(snapshot([popup(2, "Party, renamed")], [1]), previous);
    expect(next.popups).toEqual([popup(1, "Old trip"), popup(2, "Party, renamed")]);
  });

  it("drops a pop-up that vanished without being kept, such as one I left", () => {
    const previous = snapshot([popup(1, "Left"), popup(2, "Party")]);
    expect(keepStalePopups(snapshot([popup(2, "Party")], []), previous).popups).toEqual([popup(2, "Party")]);
  });

  it("prefers what the server sends when a kept pop-up comes back to life", () => {
    const previous = snapshot([popup(1, "Stale copy")]);
    expect(keepStalePopups(snapshot([popup(1, "Fresh")], [1]), previous).popups).toEqual([popup(1, "Fresh")]);
  });

  it("has nothing to carry on a fresh phone", () => {
    const next = snapshot([], [1]);
    expect(keepStalePopups(next, null)).toBe(next);
  });
});
