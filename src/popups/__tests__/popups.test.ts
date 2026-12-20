import { describe, expect, it } from "vitest";
import { computeDebts, isSettled, openDebts } from "../money";
import { applyPopupOp } from "../reducer";
import type { Popup } from "../types";

const MAXIME = 1;
const LEA = 2;
const TOM = 3;
const SAM = 4;

const members = [MAXIME, LEA, TOM, SAM].map((id) => ({ id, status: "joined" as const }));
const bought = (holderId: number, price: number, shared = true) => ({ status: "bought" as const, price, shared, holderId });
const biarritz = [bought(MAXIME, 43190), bought(TOM, 17760), bought(LEA, 1440), bought(SAM, 16130), bought(TOM, 999, false)];

const AT = "2026-12-20T10:00:00.000Z";
const SETTINGS = { canAdd: true, split: true, showPrices: true, hideBringers: false, remind: true };
const op = (type: string, payload: Record<string, unknown>) => ({ type, at: AT, payload });

const created = () => {
  const state: { popups?: Popup[] } = {};
  applyPopupOp(
    state,
    op("popup.create", {
      tempId: -10,
      meTempId: -11,
      meName: "Maxime",
      title: "Biarritz",
      startsOn: "2026-12-20",
      endsOn: "2026-12-27",
      shared: true,
      settings: SETTINGS,
      members: [{ tempId: -12, name: "Léa", email: null }],
      items: [{ tempId: -13, name: "Sunscreen", estimate: 1200 }],
    }),
  );
  return { state, popup: state.popups![0]! };
};

describe("pop-up money (mirror of the API)", () => {
  it("gives the same debts as the server for the Biarritz trip", () => {
    expect(computeDebts(members, biarritz)).toEqual([
      { fromId: LEA, toId: MAXIME, amount: 18190 },
      { fromId: SAM, toId: MAXIME, amount: 3500 },
      { fromId: TOM, toId: MAXIME, amount: 1870 },
    ]);
  });

  it("closes a debt only with confirmed payments", () => {
    const debts = [{ fromId: SAM, toId: MAXIME, amount: 3500 }];
    const part = { fromId: SAM, toId: MAXIME, amount: 2000, status: "confirmed" as const };
    expect(openDebts(debts, [part])[0]!.open).toBe(1500);
    expect(isSettled(debts, [part, { ...part, amount: 1500, status: "claimed" }])).toBe(false);
    expect(isSettled(debts, [part, { ...part, amount: 1500 }])).toBe(true);
  });
});

describe("pop-up local ops", () => {
  it("creates the pop-up with me as admin, the invitee and the pile", () => {
    const { popup } = created();
    expect(popup.members.map((member) => [member.name, member.role, member.status])).toEqual([
      ["Maxime", "admin", "joined"],
      ["Léa", "member", "invited"],
    ]);
    expect(popup.items[0]).toMatchObject({ id: -13, status: "pile", holderId: null });
    expect(popup.events.map((event) => event.kind)).toEqual(["created", "invited", "item.pile"]);
  });

  it("takes then buys an item and logs both", () => {
    const { state, popup } = created();
    applyPopupOp(state, op("popup.item", { popupId: -10, itemId: -13, action: "take" }));
    applyPopupOp(state, op("popup.item", { popupId: -10, itemId: -13, action: "buy", price: 1150 }));
    expect(popup.items[0]).toMatchObject({ status: "bought", holderId: -11, price: 1150, shared: true });
    expect(popup.events.slice(-2).map((event) => event.kind)).toEqual(["took", "bought"]);
  });

  it("ends a pop-up with nothing to share straight into the archive", () => {
    const { state, popup } = created();
    applyPopupOp(state, op("popup.close", { popupId: -10, step: "end" }));
    expect(popup.status).toBe("archived");
  });

  it("waits for the admin to count when items were taken but never bought", () => {
    const { state, popup } = created();
    applyPopupOp(state, op("popup.item", { popupId: -10, itemId: -13, action: "take" }));
    applyPopupOp(state, op("popup.close", { popupId: -10, step: "end" }));
    expect(popup.status).toBe("counting");
  });

  it("drops the pop-up when I decline the invitation", () => {
    const { state } = created();
    state.popups![0]!.members[0]!.status = "invited";
    applyPopupOp(state, op("popup.answer", { popupId: -10, join: false }));
    expect(state.popups).toEqual([]);
  });
});
