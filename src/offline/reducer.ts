import {
  addHistory,
  attachProduct,
  calculateScore,
  cleanNote,
  cleanQuantity,
  dropReplayed,
  recordRestock,
  setLevel,
  suggestionKey,
  toLocalDay,
} from "./domain";
import { foodKey } from "./foodNames";
import { rules } from "./rules";
import { isFrequencyDays } from "./scoring";
import type { LocalFood, LocalState, Op, Snapshot } from "./types";

const USERNAME_LENGTH = 30;

const time = (value?: string | null) => (value ? Date.parse(value) : 0);

const attachDetails = (food: LocalFood, payload: Record<string, unknown>) => {
  const note = cleanNote(payload.note);
  if (note) food.note = note;
  const quantity = cleanQuantity(payload.quantity);
  if (quantity) food.quantity = quantity;
};

export const toState = (snapshot: Snapshot): LocalState => ({
  ...JSON.parse(JSON.stringify(snapshot)),
  unlocks: snapshot.unlocks ?? [],
  localAliases: {},
});

export const resolveLocalId = (state: LocalState, id: number) =>
  state.localAliases[String(id)] ?? id;

export const applyOp = (state: LocalState, op: Op): any => {
  const { payload, at } = op;
  const atMs = time(at);
  const food = (id: number): LocalFood | undefined => {
    const resolved = resolveLocalId(state, id);
    return state.foods.find((entry) => entry.id === resolved);
  };

  switch (op.type) {
    case "swipe": {
      const target = food(payload.foodId);
      if (!target) return null;
      if (payload.replay === true) dropReplayed(target, at);
      if (payload.isInStock === true) recordRestock(target, at);
      addHistory(target, { isInStock: payload.isInStock, at });
      return null;
    }

    case "swipe.complete": {
      const tzOffset = payload.tzOffset ?? 0;
      if (state.playedAt.some((played) => toLocalDay(played, tzOffset) === toLocalDay(at, tzOffset))) {
        return null;
      }
      state.playedAt.push(at);
      return null;
    }

    case "food.create": {
      const listId = payload.listId;
      const twin = state.foods.find(
        (entry) => foodKey(entry.name) === foodKey(payload.name),
      );
      if (twin) {
        state.localAliases[String(payload.tempId)] = twin.id;
        if (!twin.lists.includes(listId)) twin.lists.push(listId);
        attachProduct(twin, payload.product);
        if (isFrequencyDays(payload.frequencyDays)) twin.frequencyDays = payload.frequencyDays;
        attachDetails(twin, payload);
        if (payload.needed === true) addHistory(twin, { isInStock: false, at });
        return twin;
      }
      const created: LocalFood = {
        id: payload.tempId,
        name: payload.name,
        icon: payload.fromOnboarding ? (payload.icon ?? null) : null,
        inStockScore: payload.fromOnboarding ? rules().swipe.onboardingScore : 1,
        lastBoughtAt: null,
        lists: [listId],
        histories: [],
      };
      attachProduct(created, payload.product);
      if (isFrequencyDays(payload.frequencyDays)) created.frequencyDays = payload.frequencyDays;
      attachDetails(created, payload);
      state.foods.push(created);
      if (payload.needed === true) addHistory(created, { isInStock: false, at });
      return created;
    }

    case "food.edit": {
      const target = food(payload.foodId);
      if (!target) return null;
      if (payload.name !== undefined) target.name = payload.name;
      if (typeof payload.aisle === "string") target.aisle = payload.aisle;
      const note = cleanNote(payload.note);
      if (note !== undefined) target.note = note;
      const quantity = cleanQuantity(payload.quantity);
      if (quantity !== undefined) target.quantity = quantity;
      const frequencyChanged = payload.frequencyDays === null || isFrequencyDays(payload.frequencyDays);
      if (frequencyChanged) target.frequencyDays = payload.frequencyDays;
      if (frequencyChanged || quantity !== undefined) {
        target.inStockScore = calculateScore(target.histories, target);
      }
      return target;
    }

    case "food.setLevel": {
      const target = food(payload.foodId);
      if (target) setLevel(target, payload.level, at);
      return target ?? null;
    }

    case "food.remove": {
      for (const id of payload.foodIds as number[]) {
        const target = food(id);
        if (target) target.lists = target.lists.filter((listId) => listId !== payload.listId);
      }
      return null;
    }

    case "me.language":
      state.user.language = payload.language ?? null;
      return state.user;

    case "me.username": {
      const username = String(payload.username ?? "").trim().slice(0, USERNAME_LENGTH);
      state.user.username = username;
      for (const member of state.household.members) {
        if (member.id === state.user.id) member.username = username;
      }
      return state.user;
    }

    case "me.notifications":
      state.user.notifications = { ...(state.user.notifications ?? {}), [payload.event]: payload.choice };
      return state.user;

    case "household.profiles":
      state.household.eaterProfiles = [
        ...new Set((Array.isArray(payload.profiles) ? payload.profiles : []).filter((id) => typeof id === "string")),
      ] as string[];
      return state.household;

    case "suggestion.decline": {
      if (typeof payload.name !== "string" || !payload.name.trim()) return null;
      const declined = (state.household.declinedSuggestions ??= {});
      const key = suggestionKey(payload.name);
      const previous = declined[key];
      if (previous && time(previous.at) >= atMs) return null;
      declined[key] = { at, count: (previous?.count ?? 0) + 1 };
      return null;
    }

  }
};
