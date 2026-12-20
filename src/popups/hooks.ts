import { getCatalog } from "@/offline/catalog";
import { getState, subscribeStore } from "@/offline/store";
import { useEffect, useReducer } from "react";
import type { Popup } from "./types";

const EMPTY: Popup[] = [];

const useStoreTick = () => {
  const [, tick] = useReducer((count: number) => count + 1, 0);
  useEffect(() => subscribeStore(tick), []);
};

export const usePopups = () => {
  useStoreTick();
  return getState()?.popups ?? EMPTY;
};

export const usePopup = (id: number) => usePopups().find((popup) => popup.id === id) ?? null;

export const useInvitations = () => usePopups().filter((popup) => popup.members.find((member) => member.id === popup.meId)?.status === "invited");

export const usePopupAccess = () => {
  useStoreTick();
  return getState()?.prizes.features?.popups === true;
};

export const popupCatalog = () => getCatalog()?.popups ?? null;

export const popupFeature = () => getCatalog()?.features?.find((feature) => feature.feature === "popups") ?? null;
