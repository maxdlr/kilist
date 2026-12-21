import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryDb } from "../memoryDb";

const memory = vi.hoisted(() => ({ db: null as any }));

vi.mock("../db", () => ({
  default: new Proxy({}, { get: (_target, key) => memory.db[key] }),
}));

const store = await import("../store");
const { matchGuest, matchLocal } = await import("../routes");
const { GUEST_LIST_ID, makeGuestSnapshot } = await import("../guest");
const catalog = await import("../catalog");

const call = (method: string, path: string, body: unknown = {}, query: Record<string, unknown> = {}) => {
  const request = { method, path, query, body };
  const route = matchGuest(request) ?? matchLocal(request);
  if (!route) throw new Error(`No route for ${method} ${path}`);
  return route.handler(request, route.match);
};

const start = () => store.startGuest(makeGuestSnapshot("Guest"));

beforeEach(() => {
  memory.db = createMemoryDb();
  store.resetStoreForTests();
  catalog.resetCatalogForTests();
});

describe("guest mode", () => {
  it("works without any server state and never queues for sync", () => {
    start();

    const food = call("post", "foods/create", { name: "Milk", listId: GUEST_LIST_ID });
    call("put", `foods/swipe/edit/${food.id}`, { isInStock: false });

    expect(store.isGuest()).toBe(true);
    expect(store.hasSession()).toBe(false);
    expect(store.pendingCount()).toBe(0);
    expect(store.getState()!.foods[0]!.histories).toHaveLength(1);
  });

  it("keeps a name the guest chose, on the phone only", () => {
    store.startGuest(makeGuestSnapshot(""));

    call("put", "me/username", { username: "  Max  " });
    store.resetStoreForTests();

    expect(store.getState()!.user.username).toBe("Max");
    expect(store.getState()!.household.members[0]!.username).toBe("Max");
    expect(store.pendingCount()).toBe(0);
  });

  it("survives a restart with everything it learned", () => {
    start();
    const food = call("post", "foods/create", { name: "Milk", listId: GUEST_LIST_ID });
    call("put", `foods/swipe/edit/${food.id}`, { isInStock: false });

    store.resetStoreForTests();

    expect(store.isGuest()).toBe(true);
    expect(store.getState()!.foods[0]!.name).toBe("Milk");
    expect(store.getState()!.foods[0]!.histories).toHaveLength(1);
  });

  it("exports foods, history and rounds under a stable id", () => {
    start();
    const milk = call("post", "foods/create", { name: "Milk", listId: GUEST_LIST_ID });
    call("put", `foods/swipe/edit/${milk.id}`, { isInStock: false });
    call("post", "swipe-list/complete", { tzOffset: 0 });
    call("put", `lists/${GUEST_LIST_ID}/remove-foods`, { foodIds: [milk.id] });

    const first = store.exportGuest()!;
    const again = store.exportGuest()!;

    expect(again.importId).toBe(first.importId);
    expect(first.foods[0]).toMatchObject({ name: "Milk", onList: false });
    expect(first.foods[0]!.histories).toHaveLength(1);
    expect(first.playedAt).toHaveLength(1);
    expect(store.hasGuestData()).toBe(true);
  });

  it("serves the downloaded food bank, minus foods already listed", () => {
    start();
    expect(() => call("get", "food-bank/browse")).toThrow();

    memory.db.saveValue("catalog", {
      foodBanks: { en: [{ name: "Milk", icon: "milk" }, { name: "Eggs", icon: "eggs" }], fr: [] },
      unlocks: [],
    });
    catalog.resetCatalogForTests();
    call("post", "foods/create", { name: "milk", listId: GUEST_LIST_ID });

    expect(call("get", "food-bank/browse").map((item: any) => item.name)).toEqual(["Eggs"]);
  });

  it("keeps the food bank's icon for onboarding picks", () => {
    start();

    const food = call("post", "foods/create", {
      name: "Milk",
      listId: GUEST_LIST_ID,
      fromOnboarding: true,
      icon: "milk",
    });

    expect(food.icon).toBe("milk");
    expect(food.inStockScore).toBe(0.5);
  });

  it("owns no paid feature, whatever the catalogue sells", () => {
    start();

    store.applyCatalog({ foodBanks: {}, unlocks: [{ id: "feature:customTheme", feature: "customTheme", price: 99, currency: "EUR" }] });

    expect(store.getState()!.unlocks).toEqual([]);
  });

  it("asks for the intro once", () => {
    start();
    expect(store.isIntroPending()).toBe(true);
    store.consumeIntro();
    expect(store.isIntroPending()).toBe(false);
  });

  it("is fully cleared when leaving guest mode", () => {
    start();
    call("post", "foods/create", { name: "Milk", listId: GUEST_LIST_ID });

    store.wipe();
    store.resetStoreForTests();

    expect(store.isGuest()).toBe(false);
    expect(store.getState()).toBeNull();
  });
});
