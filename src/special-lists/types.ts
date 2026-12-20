export type SpecialListStatus = "open" | "counting" | "settling" | "archived";

export type SpecialListSettings = {
  canAdd: boolean;
  split: boolean;
  showPrices: boolean;
  hideBringers: boolean;
  remind: boolean;
};

export type SpecialListMemberStatus = "invited" | "joined" | "declined" | "left" | "removed";

export type SpecialListMember = {
  id: number;
  name: string;
  role: "admin" | "member";
  status: SpecialListMemberStatus;
  onKilist: boolean;
  email: string | null;
  joinedAt: string | null;
  invitedAt: string | null;
};

export type SpecialListItemStatus = "pile" | "claimed" | "bought" | "home" | "removed" | "dropped";

export type SpecialListItem = {
  id: number;
  name: string;
  note: string | null;
  estimate: number | null;
  price: number | null;
  shared: boolean;
  status: SpecialListItemStatus;
  holderId: number | null;
  addedById: number | null;
  boughtAt: string | null;
  createdAt: string | null;
};

export type SpecialListEvent = {
  id: number;
  kind: string;
  actorId: number | null;
  itemId: number | null;
  targetId: number | null;
  data: Record<string, any> | null;
  at: string;
};

export type SpecialListPayment = {
  id: number;
  fromId: number;
  toId: number;
  amount: number;
  kind: "pay" | "cancel" | "outside";
  method: string | null;
  reason: string | null;
  status: "claimed" | "confirmed" | "refused";
  at: string;
  answeredAt: string | null;
};

export type SpecialListDebt = { fromId: number; toId: number; amount: number };

export type SpecialList = {
  id: number;
  title: string;
  startsOn: string;
  endsOn: string;
  shared: boolean;
  template: string;
  preset: string;
  settings: SpecialListSettings;
  welcome: string | null;
  currency: string;
  code: string | null;
  status: SpecialListStatus;
  createdAt: string | null;
  endedAt: string | null;
  archivedAt: string | null;
  debts: SpecialListDebt[];
  meId: number;
  seenEventId: number;
  members: SpecialListMember[];
  items: SpecialListItem[];
  events: SpecialListEvent[];
  payments: SpecialListPayment[];
};

export type SpecialListTemplate = {
  id: string;
  preset: string;
  items: { name: Record<string, string>; estimate: number }[];
};

export type SpecialListCatalog = {
  presets: Record<string, SpecialListSettings>;
  templates: SpecialListTemplate[];
  giveBackReasons: string[];
  cancelReasons: string[];
  payMethods: string[];
  limits: {
    titleLength: number;
    nameLength: number;
    itemNameLength: number;
    noteLength: number;
    reasonLength: number;
    welcomeLength: number;
    maxCents: number;
    currencies: string[];
  };
  webUrl: string | null;
};

export type Feature = { id: string; feature: string; price: number; currency: string; inPremium: boolean };
