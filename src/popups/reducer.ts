import { computeDebts, isSettled, openDebts } from "./money";
import type { Popup, PopupEvent, PopupItem, PopupMember } from "./types";

type PopupState = { popups?: Popup[] };
type Op = { type: string; at: string; payload: Record<string, any> };

let localEventId = -1;

const isActive = (member: PopupMember) => member.status === "invited" || member.status === "joined";

const event = (popup: Popup, at: string, kind: string, fields: Partial<PopupEvent> = {}) => {
  popup.events.push({ id: localEventId--, kind, at, actorId: null, itemId: null, targetId: null, data: null, ...fields });
};

const meOf = (popup: Popup) => popup.members.find((member) => member.id === popup.meId);

const item = (popup: Popup, id: unknown) => popup.items.find((entry) => entry.id === Number(id) && entry.status !== "removed");

const newItem = (popup: Popup, meId: number, input: Record<string, any>, at: string): PopupItem => {
  const mode = String(input.mode ?? "pile");
  const modes: Record<string, PopupItem["status"]> = { pile: "pile", bring: "claimed", bought: "bought", home: "home" };
  const status = modes[mode] ?? "pile";
  return {
    id: Number(input.tempId),
    name: String(input.name ?? "").trim(),
    note: input.note ?? null,
    estimate: input.estimate ?? null,
    price: status === "bought" ? Number(input.price ?? 0) : null,
    shared: popup.settings.split && input.shared !== false,
    status,
    holderId: status === "pile" ? null : meId,
    addedById: meId,
    boughtAt: status === "bought" ? at : null,
    createdAt: at,
  };
};

const archive = (popup: Popup, at: string, settled: boolean, actorId: number | null = null) => {
  popup.status = "archived";
  popup.archivedAt = at;
  event(popup, at, "archived", { actorId, data: { settled } });
};

const count = (popup: Popup, at: string, actorId: number | null = null) => {
  for (const entry of popup.items) if (entry.status === "pile") entry.status = "dropped";
  popup.debts = computeDebts(popup.members, popup.items);
  popup.status = "settling";
  event(popup, at, "counted", { actorId, data: { debts: popup.debts } });
  if (popup.debts.length === 0) archive(popup, at, true);
};

export const endPopupLocally = (popup: Popup, at: string, actorId: number | null = null) => {
  if (popup.status !== "open") return;
  popup.endedAt = at;
  event(popup, at, "ended", { actorId });
  if (!popup.shared || !popup.settings.split) return archive(popup, at, true);
  if (popup.items.some((entry) => entry.status === "claimed")) {
    popup.status = "counting";
    return;
  }
  count(popup, at, actorId);
};

const archiveIfSettled = (popup: Popup, at: string) => {
  if (isSettled(popup.debts, popup.payments)) archive(popup, at, true);
};

const create = (state: PopupState, payload: Record<string, any>, at: string) => {
  const meId = Number(payload.meTempId);
  const shared = payload.shared !== false;
  const popup: Popup = {
    id: Number(payload.tempId),
    title: String(payload.title ?? ""),
    startsOn: payload.startsOn,
    endsOn: payload.endsOn,
    shared,
    template: payload.template ?? "blank",
    preset: payload.preset ?? "friends",
    settings: payload.settings,
    welcome: null,
    currency: "EUR",
    code: null,
    status: "open",
    createdAt: at,
    endedAt: null,
    archivedAt: null,
    debts: [],
    meId,
    seenEventId: 0,
    members: [{ id: meId, name: payload.meName ?? "", role: "admin", status: "joined", onKilist: true, email: null, joinedAt: at, invitedAt: null }],
    items: [],
    events: [],
    payments: [],
  };
  event(popup, at, "created", { actorId: meId, data: { title: popup.title } });
  if (shared) {
    const invited = (payload.members ?? []).map((input: Record<string, any>) => {
      popup.members.push({
        id: Number(input.tempId),
        name: input.name,
        role: "member",
        status: "invited",
        onKilist: false,
        email: input.email ?? null,
        joinedAt: null,
        invitedAt: input.email ? at : null,
      });
      return Number(input.tempId);
    });
    if (invited.length) event(popup, at, "invited", { actorId: meId, data: { memberIds: invited } });
  }
  for (const input of payload.items ?? []) {
    const entry = newItem(popup, meId, { ...input, mode: "pile" }, at);
    popup.items.push(entry);
    event(popup, at, "item.pile", { actorId: meId, itemId: entry.id, data: { name: entry.name, estimate: entry.estimate } });
  }
  state.popups = [...(state.popups ?? []), popup];
};

export const applyPopupOp = (state: PopupState, op: Op) => {
  const { payload, at } = op;
  if (op.type === "popup.create") return create(state, payload, at);
  const popup = state.popups?.find((entry) => entry.id === Number(payload.popupId));
  if (!popup) return;
  const me = meOf(popup);
  if (!me) return;
  const mark = (kind: string, fields: Partial<PopupEvent> = {}) => event(popup, at, kind, { actorId: me.id, ...fields });

  switch (op.type) {
    case "popup.invite": {
      const member: PopupMember = {
        id: Number(payload.tempId),
        name: payload.name,
        role: "member",
        status: "invited",
        onKilist: false,
        email: payload.email ?? null,
        joinedAt: null,
        invitedAt: payload.email ? at : null,
      };
      popup.members.push(member);
      mark("invited", { data: { memberIds: [member.id] } });
      return;
    }
    case "popup.member": {
      const target = popup.members.find((member) => member.id === Number(payload.memberId));
      if (!target) return;
      if (payload.action === "rename") {
        mark("renamed", { targetId: target.id, data: { from: target.name, to: payload.name } });
        target.name = payload.name;
      } else if (payload.action === "email" || payload.action === "resend") {
        if (payload.action === "email") target.email = payload.email;
        target.invitedAt = at;
        mark("resent", { targetId: target.id });
      } else if (payload.action === "admin" || payload.action === "member") {
        target.role = payload.action;
        mark("role", { targetId: target.id, data: { role: payload.action } });
      } else if (payload.action === "remove") {
        let returned = 0;
        for (const entry of popup.items) {
          if (entry.status === "claimed" && entry.holderId === target.id) {
            entry.status = "pile";
            entry.holderId = null;
            returned += 1;
          }
        }
        target.status = "removed";
        target.role = "member";
        mark("removed", { targetId: target.id, data: { returned } });
      }
      return;
    }
    case "popup.answer":
      if (payload.join === true) {
        me.status = "joined";
        me.joinedAt = at;
        mark("joined", { data: { via: payload.via ?? "home" } });
      } else {
        state.popups = state.popups!.filter((entry) => entry !== popup);
      }
      return;
    case "popup.leave":
      if (payload.handTo !== undefined && payload.handTo !== null) {
        const heir = popup.members.find((member) => member.id === Number(payload.handTo));
        if (heir) heir.role = "admin";
      }
      state.popups = state.popups!.filter((entry) => entry !== popup);
      return;
    case "popup.item.add": {
      const entry = newItem(popup, me.id, payload, at);
      popup.items.push(entry);
      mark(`item.${payload.mode ?? "pile"}`, { itemId: entry.id, data: { name: entry.name, estimate: entry.estimate, price: entry.price, shared: entry.shared } });
      return;
    }
    case "popup.item": {
      const entry = item(popup, payload.itemId);
      if (!entry) return;
      const log = (kind: string, data: Record<string, any> = {}, targetId: number | null = null) =>
        mark(kind, { itemId: entry.id, targetId, data: { name: entry.name, ...data } });
      switch (payload.action) {
        case "take":
          if (entry.status !== "pile") return;
          entry.status = "claimed";
          entry.holderId = me.id;
          return log("took");
        case "takeFrom": {
          const previous = entry.holderId;
          entry.holderId = me.id;
          return log("tookFrom", {}, previous);
        }
        case "giveBack":
          entry.status = "pile";
          entry.holderId = null;
          return log("gaveBack", { reason: payload.reason ?? null });
        case "buy":
          if (entry.status === "pile" || entry.holderId === me.id) entry.holderId = me.id;
          entry.status = "bought";
          entry.price = Number(payload.price);
          entry.shared = popup.settings.split && payload.shared !== false;
          entry.boughtAt = at;
          return log("bought", { price: entry.price, shared: entry.shared });
        case "home":
          entry.status = "home";
          entry.holderId = me.id;
          entry.price = null;
          return log("fromHome");
        case "note":
          entry.note = payload.note || null;
          return log("noted", { note: entry.note });
      }
      return;
    }
    case "popup.item.admin": {
      const entry = item(popup, payload.itemId);
      if (!entry) return;
      const log = (kind: string, data: Record<string, any> = {}, targetId: number | null = null) =>
        mark(kind, { itemId: entry.id, targetId, data: { name: entry.name, ...data } });
      switch (payload.action) {
        case "price":
          log("corrected", { from: entry.price, to: Number(payload.price) });
          entry.price = Number(payload.price);
          return;
        case "holder": {
          const from = entry.holderId;
          entry.holderId = Number(payload.memberId);
          return log("reassigned", { from }, entry.holderId);
        }
        case "shared":
          entry.shared = payload.shared === true;
          return log("shared", { shared: entry.shared });
        case "remove":
          entry.status = "removed";
          return log("itemRemoved");
        case "drop":
          entry.status = "dropped";
          return log("dropped");
        case "count":
          entry.status = "bought";
          entry.price = entry.estimate ?? 0;
          entry.shared = true;
          entry.boughtAt = at;
          return log("countedAt", { price: entry.price });
      }
      return;
    }
    case "popup.settings":
      if (payload.preset !== undefined || payload.settings !== undefined) {
        popup.preset = payload.preset ?? popup.preset;
        popup.settings = { ...popup.settings, ...(payload.settings ?? {}) };
        mark("settings", { data: { preset: popup.preset, settings: popup.settings } });
      }
      if (payload.welcome !== undefined) {
        popup.welcome = payload.welcome || null;
        mark("welcome", { data: { welcome: popup.welcome } });
      }
      if (payload.title !== undefined) {
        mark("titled", { data: { from: popup.title, to: payload.title } });
        popup.title = payload.title;
      }
      if (payload.currency !== undefined) popup.currency = payload.currency;
      return;
    case "popup.dates":
      mark("dates", { data: { startsOn: payload.startsOn, endsOn: payload.endsOn, fromStartsOn: popup.startsOn, fromEndsOn: popup.endsOn } });
      popup.startsOn = payload.startsOn;
      popup.endsOn = payload.endsOn;
      return;
    case "popup.close":
      if (payload.step === "end") return endPopupLocally(popup, at, me.id);
      if (payload.step === "count") return count(popup, at, me.id);
      if (payload.step === "archive") return archive(popup, at, false, me.id);
      if (payload.step === "delete") state.popups = state.popups!.filter((entry) => entry !== popup);
      return;
    case "popup.pay": {
      if (payload.paymentId !== undefined) {
        const payment = popup.payments.find((entry) => entry.id === Number(payload.paymentId));
        if (!payment) return;
        payment.status = payload.accept === true ? "confirmed" : "refused";
        payment.answeredAt = at;
        mark("answered", { targetId: payment.fromId, data: { paymentId: payment.id, kind: payment.kind, amount: payment.amount, accept: payload.accept === true } });
        return archiveIfSettled(popup, at);
      }
      const kind = payload.kind;
      const fromId = kind === "outside" ? Number(payload.fromId) : me.id;
      const toId = Number(payload.toId);
      const debt = openDebts(popup.debts, popup.payments).find((entry) => entry.fromId === fromId && entry.toId === toId);
      if (!debt || debt.available <= 0) return;
      const amount = kind === "pay" ? Number(payload.amount) : debt.available;
      const id = Number(payload.tempId);
      popup.payments.push({
        id,
        fromId,
        toId,
        amount,
        kind,
        method: payload.method ?? null,
        reason: payload.reason ?? null,
        status: kind === "outside" ? "confirmed" : "claimed",
        at,
        answeredAt: kind === "outside" ? at : null,
      });
      mark(kind === "pay" ? "paid" : kind === "cancel" ? "cancelled" : "settledOutside", {
        targetId: kind === "outside" ? fromId : toId,
        data: { paymentId: id, amount, of: debt.available, method: payload.method ?? null, reason: payload.reason ?? null },
      });
      return archiveIfSettled(popup, at);
    }
    case "popup.seen":
      popup.seenEventId = Math.max(popup.seenEventId, Number(payload.eventId) || 0);
      return;
  }
};

export const activeMembers = (popup: Popup) => popup.members.filter(isActive);
