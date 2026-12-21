import type { LocalState, Snapshot } from "./types";

export const GUEST_USER_ID = -1;
export const GUEST_LIST_ID = -1;

export const makeGuestSnapshot = (name: string): Snapshot => ({
  user: {
    id: GUEST_USER_ID,
    username: name,
    email: "",
    type: "user",
    language: null,
    household: { id: GUEST_USER_ID, joinCode: "" },
  },
  household: {
    id: GUEST_USER_ID,
    joinCode: "",
    members: [{ id: GUEST_USER_ID, username: name, type: "user" }],
  },
  mainList: { id: GUEST_LIST_ID, title: name, isMain: true },
  foods: [],
  playedAt: [],
  unlocks: [],
});

export const hasLearnedAnything = (state: LocalState) =>
  state.foods.length > 0 || state.playedAt.length > 0;

export const exportGuestState = (state: LocalState, importId: string) => ({
    importId,
    sentAt: new Date().toISOString(),
    tzOffset: new Date().getTimezoneOffset(),
    foods: state.foods.map((food) => ({
      id: food.id,
      name: food.name,
      icon: food.icon ?? null,
      imageUrl: food.imageUrl ?? null,
      barcodes: food.barcodes ?? [],
      quantity: food.quantity ?? null,
      inStockScore: food.inStockScore,
      lastBoughtAt: food.lastBoughtAt ?? null,
      boughtDates: food.boughtDates ?? [],
      frequencyDays: food.frequencyDays ?? null,
      note: food.note ?? null,
      onList: food.lists.length > 0,
      histories: food.histories,
    })),
    playedAt: state.playedAt,
    language: state.user.language ?? null,
    notifications: state.user.notifications ?? null,
    eaterProfiles: state.household.eaterProfiles ?? [],
    declinedSuggestions: state.household.declinedSuggestions ?? {},
});

export type GuestExport = ReturnType<typeof exportGuestState>;
