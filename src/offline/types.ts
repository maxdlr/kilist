import type { Rules } from "./rules";
import type { AisleType, EaterProfileType, FoodBankItemType, HouseholdWithMembersType, ListType, UserType } from "@/types/model";

export type HistoryEntry = { isInStock: boolean | null; at: string; by?: number | null };

export type LocalFood = {
  id: number;
  name: string;
  imageUrl?: string;
  icon?: string | null;
  barcodes?: string[];
  quantity?: string | null;
  note?: string | null;
  aisle?: string | null;
  inStockScore: number;
  lastBoughtAt?: string | null;
  boughtDates?: string[];
  frequencyDays?: number | null;
  lists: number[];
  histories: HistoryEntry[];
};

export type NotificationChoice = "none" | "email" | "push" | "both";

export type NotificationEvent = {
  id: string;
  channels: ("email" | "push")[];
  default: NotificationChoice;
  guestDefault: NotificationChoice;
};

export type Catalog = {
  foodBanks: Record<string, FoodBankItemType[]>;
  foodNames?: Record<string, Record<string, string[]>>;
  aisles?: AisleType[];
  profiles?: EaterProfileType[];
  unlocks?: Unlock[];
  rules?: Rules;
  notifications?: { events: NotificationEvent[]; alwaysEmail: string[] };
};

export type Unlock = { id: string; feature: "customTheme"; price: number; currency: "EUR" };

export type Snapshot = {
  user: UserType;
  household: HouseholdWithMembersType;
  mainList: Pick<ListType, "id" | "title" | "description"> & { isMain: boolean } | null;
  foods: LocalFood[];
  playedAt: string[];
  unlocks: string[];
};

export type LocalState = Snapshot & {
  localAliases: Record<string, number>;
};

export type OpType =
  | "swipe"
  | "swipe.complete"
  | "food.create"
  | "food.edit"
  | "food.setLevel"
  | "food.remove"
  | "me.language"
  | "me.username"
  | "me.notifications"
  | "household.profiles"
  | "suggestion.decline";

export type Op = {
  id: string;
  type: OpType;
  at: string;
  payload: Record<string, any>;
  attempts: number;
};

export type SyncAck = { id: string; status: "applied" | "rejected" };

export type SyncResponse = {
  acks: SyncAck[];
  ids: Record<string, number>;
  retry: boolean;
  serverTime: string;
  hash?: string;
  snapshot?: Snapshot;
};
