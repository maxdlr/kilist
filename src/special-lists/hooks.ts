import { getCatalog } from "@/offline/catalog";
import { getState, resolveAlias, subscribeStore } from "@/offline/store";
import { useSyncExternalStore } from "react";
import type { SpecialList } from "./types";

const EMPTY: SpecialList[] = [];

// The offline reducer mutates special lists in place and the React Compiler memoizes on object
// identity, so screens need a copy that changes whenever the store does.
let snapshot: SpecialList[] | null = null;
let snapshotOf: unknown = null;
let watching = false;

const specialListsSnapshot = () => {
  if (!watching) {
    subscribeStore(() => {
      snapshot = null;
    });
    watching = true;
  }
  const state = getState();
  if (!snapshot || snapshotOf !== state) {
    snapshot = JSON.parse(JSON.stringify(state?.specialLists ?? EMPTY)) as SpecialList[];
    snapshotOf = state;
  }
  return snapshot;
};

const hasAccess = () => getState()?.prizes.features?.specialLists === true;

export const useSpecialLists = () => useSyncExternalStore(subscribeStore, specialListsSnapshot, specialListsSnapshot);

// resolveAlias reads module state, so it stays inside the callback: hoisted, the React
// Compiler would memoize it on `id` and keep the temp id after sync maps it.
export const useSpecialList = (id: number) => {
  const specialLists = useSpecialLists();
  return specialLists.find((specialList) => specialList.id === resolveAlias(id)) ?? null;
};

export const useInvitations = () =>
  useSpecialLists().filter((specialList) => specialList.status === "open" && specialList.members.find((member) => member.id === specialList.meId)?.status === "invited");

export const useSpecialListAccess = () => useSyncExternalStore(subscribeStore, hasAccess, hasAccess);

export const specialListCatalog = () => getCatalog()?.specialLists ?? null;

export const specialListFeature = () => getCatalog()?.features?.find((feature) => feature.feature === "specialLists") ?? null;
