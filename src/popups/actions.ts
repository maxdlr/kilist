import { allocateTempId, enqueue, getState, heldOp, releaseHeld, undoHeld } from "@/offline/store";
import type { PopupOpType } from "@/offline/types";
import { lastServerEventId } from "./feed";
import type { Popup, PopupSettings } from "./types";

const UNDOABLE = new Set<string>(["popup.item", "popup.item.add"]);

const send = (type: PopupOpType, payload: Record<string, any>, hold = false) => enqueue(type, payload, { hold });

export type NewPopup = {
  title: string;
  startsOn: string;
  endsOn: string;
  shared: boolean;
  template: string;
  preset: string;
  settings: PopupSettings;
  members: { name: string; email: string | null }[];
  items: { name: string; estimate: number | null }[];
};

export const createPopup = (input: NewPopup) => {
  const tempId = allocateTempId();
  send("popup.create", {
    ...input,
    tempId,
    meTempId: allocateTempId(),
    meName: getState()?.user.username ?? "",
    members: input.members.map((member) => ({ ...member, tempId: allocateTempId() })),
    items: input.items.map((item) => ({ ...item, tempId: allocateTempId() })),
  });
  return tempId;
};

export const invite = (popupId: number, name: string, email: string | null) =>
  send("popup.invite", { popupId, tempId: allocateTempId(), name, email });

export const changeMember = (popupId: number, memberId: number, action: string, extra: Record<string, unknown> = {}) =>
  send("popup.member", { popupId, memberId, action, ...extra });

export const answerInvite = (popupId: number, join: boolean) => send("popup.answer", { popupId, join, via: "home" });

export const leave = (popupId: number, handTo: number | null) => send("popup.leave", { popupId, handTo });

export type AddMode = "pile" | "bring" | "bought" | "home";

export const addItem = (popupId: number, input: { name: string; note: string | null; estimate: number | null; mode: AddMode; price?: number; shared?: boolean }) =>
  send("popup.item.add", { popupId, tempId: allocateTempId(), ...input }, true);

export const actOnItem = (popupId: number, itemId: number, action: string, extra: Record<string, unknown> = {}) =>
  send("popup.item", { popupId, itemId, action, ...extra }, action !== "note");

export const adminItem = (popupId: number, itemId: number, action: string, extra: Record<string, unknown> = {}) =>
  send("popup.item.admin", { popupId, itemId, action, ...extra });

export const editSettings = (popupId: number, changes: Record<string, unknown>) => send("popup.settings", { popupId, ...changes });

export const editDates = (popupId: number, startsOn: string, endsOn: string) => send("popup.dates", { popupId, startsOn, endsOn });

export const closeStep = (popupId: number, step: "end" | "count" | "archive" | "delete") => send("popup.close", { popupId, step });

export const pay = (popupId: number, input: { kind: "pay" | "cancel" | "outside"; toId: number; fromId?: number; amount?: number; method?: string | null; reason?: string | null }) =>
  send("popup.pay", { popupId, tempId: allocateTempId(), ...input });

export const answerPayment = (popupId: number, paymentId: number, accept: boolean) => send("popup.pay", { popupId, paymentId, accept });

export const markSeen = (popup: Popup) => {
  const latest = lastServerEventId(popup);
  if (latest > popup.seenEventId) send("popup.seen", { popupId: popup.id, eventId: latest });
};

export const undoable = () => {
  const op = heldOp();
  return op && UNDOABLE.has(op.type) ? op : null;
};

export const undo = () => undoHeld();

export const release = () => releaseHeld();
