import { allocateTempId, enqueue, getState, heldOp, releaseHeld, undoHeld } from "@/offline/store";
import type { SpecialListOpType } from "@/offline/types";
import { lastServerEventId } from "./feed";
import type { SpecialList, SpecialListSettings } from "./types";

const UNDOABLE = new Set<string>(["specialList.item", "specialList.item.add"]);

const send = (type: SpecialListOpType, payload: Record<string, any>, hold = false) => enqueue(type, payload, { hold });

export type NewSpecialList = {
  title: string;
  startsOn: string;
  endsOn: string;
  shared: boolean;
  template: string;
  preset: string;
  settings: SpecialListSettings;
  members: { name: string; email: string | null }[];
  items: { name: string; estimate: number | null }[];
};

export const createSpecialList = (input: NewSpecialList) => {
  const tempId = allocateTempId();
  send("specialList.create", {
    ...input,
    tempId,
    meTempId: allocateTempId(),
    meName: getState()?.user.username ?? "",
    members: input.members.map((member) => ({ ...member, tempId: allocateTempId() })),
    items: input.items.map((item) => ({ ...item, tempId: allocateTempId() })),
  });
  return tempId;
};

export const invite = (specialListId: number, name: string, email: string | null) =>
  send("specialList.invite", { specialListId, tempId: allocateTempId(), name, email });

export const changeMember = (specialListId: number, memberId: number, action: string, extra: Record<string, unknown> = {}) =>
  send("specialList.member", { specialListId, memberId, action, ...extra });

export const answerInvite = (specialListId: number, join: boolean) => send("specialList.answer", { specialListId, join, via: "home" });

export const leave = (specialListId: number, handTo: number | null) => send("specialList.leave", { specialListId, handTo });

export type AddMode = "pile" | "bring" | "bought" | "home";

export const addItem = (specialListId: number, input: { name: string; note: string | null; estimate: number | null; mode: AddMode; price?: number; shared?: boolean }) =>
  send("specialList.item.add", { specialListId, tempId: allocateTempId(), ...input }, true);

export const actOnItem = (specialListId: number, itemId: number, action: string, extra: Record<string, unknown> = {}) =>
  send("specialList.item", { specialListId, itemId, action, ...extra }, action !== "note");

export const adminItem = (specialListId: number, itemId: number, action: string, extra: Record<string, unknown> = {}) =>
  send("specialList.item.admin", { specialListId, itemId, action, ...extra });

export const editSettings = (specialListId: number, changes: Record<string, unknown>) => send("specialList.settings", { specialListId, ...changes });

export const editDates = (specialListId: number, startsOn: string, endsOn: string) => send("specialList.dates", { specialListId, startsOn, endsOn });

export const closeStep = (specialListId: number, step: "end" | "count" | "archive" | "delete") => send("specialList.close", { specialListId, step });

export const pay = (specialListId: number, input: { kind: "pay" | "cancel" | "outside"; toId: number; fromId?: number; amount?: number; method?: string | null; reason?: string | null }) =>
  send("specialList.pay", { specialListId, tempId: allocateTempId(), ...input });

export const answerPayment = (specialListId: number, paymentId: number, accept: boolean) => send("specialList.pay", { specialListId, paymentId, accept });

export const markSeen = (specialList: SpecialList) => {
  const latest = lastServerEventId(specialList);
  if (latest > specialList.seenEventId) send("specialList.seen", { specialListId: specialList.id, eventId: latest });
};

export const undoable = () => {
  const op = heldOp();
  return op && UNDOABLE.has(op.type) ? op : null;
};

export const undo = () => undoHeld();

export const release = () => releaseHeld();
