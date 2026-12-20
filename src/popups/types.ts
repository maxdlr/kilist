export type PopupStatus = "open" | "counting" | "settling" | "archived";

export type PopupSettings = {
  canAdd: boolean;
  split: boolean;
  showPrices: boolean;
  hideBringers: boolean;
  remind: boolean;
};

export type PopupMemberStatus = "invited" | "joined" | "declined" | "left" | "removed";

export type PopupMember = {
  id: number;
  name: string;
  role: "admin" | "member";
  status: PopupMemberStatus;
  onKilist: boolean;
  email: string | null;
  joinedAt: string | null;
  invitedAt: string | null;
};

export type PopupItemStatus = "pile" | "claimed" | "bought" | "home" | "removed" | "dropped";

export type PopupItem = {
  id: number;
  name: string;
  note: string | null;
  estimate: number | null;
  price: number | null;
  shared: boolean;
  status: PopupItemStatus;
  holderId: number | null;
  addedById: number | null;
  boughtAt: string | null;
  createdAt: string | null;
};

export type PopupEvent = {
  id: number;
  kind: string;
  actorId: number | null;
  itemId: number | null;
  targetId: number | null;
  data: Record<string, any> | null;
  at: string;
};

export type PopupPayment = {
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

export type PopupDebt = { fromId: number; toId: number; amount: number };

export type Popup = {
  id: number;
  title: string;
  startsOn: string;
  endsOn: string;
  shared: boolean;
  template: string;
  preset: string;
  settings: PopupSettings;
  welcome: string | null;
  currency: string;
  code: string | null;
  status: PopupStatus;
  createdAt: string | null;
  endedAt: string | null;
  archivedAt: string | null;
  debts: PopupDebt[];
  meId: number;
  seenEventId: number;
  members: PopupMember[];
  items: PopupItem[];
  events: PopupEvent[];
  payments: PopupPayment[];
};

export type PopupTemplate = {
  id: string;
  preset: string;
  items: { name: Record<string, string>; estimate: number }[];
};

export type PopupCatalog = {
  presets: Record<string, PopupSettings>;
  templates: PopupTemplate[];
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
