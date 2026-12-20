import { computeDebts, isSettled, openDebts } from "./money";
import type { SpecialList, SpecialListEvent, SpecialListItem, SpecialListMember } from "./types";

type SpecialListState = { specialLists?: SpecialList[] };
type Op = { type: string; at: string; payload: Record<string, any> };

let localEventId = -1;

const isActive = (member: SpecialListMember) => member.status === "invited" || member.status === "joined";

const event = (specialList: SpecialList, at: string, kind: string, fields: Partial<SpecialListEvent> = {}) => {
  specialList.events.push({ id: localEventId--, kind, at, actorId: null, itemId: null, targetId: null, data: null, ...fields });
};

const meOf = (specialList: SpecialList) => specialList.members.find((member) => member.id === specialList.meId);

const item = (specialList: SpecialList, id: unknown) => specialList.items.find((entry) => entry.id === Number(id) && entry.status !== "removed");

const newItem = (specialList: SpecialList, meId: number, input: Record<string, any>, at: string): SpecialListItem => {
  const mode = String(input.mode ?? "pile");
  const modes: Record<string, SpecialListItem["status"]> = { pile: "pile", bring: "claimed", bought: "bought", home: "home" };
  const status = modes[mode] ?? "pile";
  return {
    id: Number(input.tempId),
    name: String(input.name ?? "").trim(),
    note: input.note ?? null,
    estimate: input.estimate ?? null,
    price: status === "bought" ? Number(input.price ?? 0) : null,
    shared: specialList.settings.split && input.shared !== false,
    status,
    holderId: status === "pile" ? null : meId,
    addedById: meId,
    boughtAt: status === "bought" ? at : null,
    createdAt: at,
  };
};

const archive = (specialList: SpecialList, at: string, settled: boolean, actorId: number | null = null) => {
  specialList.status = "archived";
  specialList.archivedAt = at;
  event(specialList, at, "archived", { actorId, data: { settled } });
};

const count = (specialList: SpecialList, at: string, actorId: number | null = null) => {
  for (const entry of specialList.items) if (entry.status === "pile") entry.status = "dropped";
  specialList.debts = computeDebts(specialList.members, specialList.items);
  specialList.status = "settling";
  event(specialList, at, "counted", { actorId, data: { debts: specialList.debts } });
  if (specialList.debts.length === 0) archive(specialList, at, true);
};

export const endSpecialListLocally = (specialList: SpecialList, at: string, actorId: number | null = null) => {
  if (specialList.status !== "open") return;
  specialList.endedAt = at;
  event(specialList, at, "ended", { actorId });
  if (!specialList.shared || !specialList.settings.split) return archive(specialList, at, true);
  if (specialList.items.some((entry) => entry.status === "claimed")) {
    specialList.status = "counting";
    return;
  }
  count(specialList, at, actorId);
};

const archiveIfSettled = (specialList: SpecialList, at: string) => {
  if (isSettled(specialList.debts, specialList.payments)) archive(specialList, at, true);
};

const create = (state: SpecialListState, payload: Record<string, any>, at: string) => {
  const meId = Number(payload.meTempId);
  const shared = payload.shared !== false;
  const specialList: SpecialList = {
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
  event(specialList, at, "created", { actorId: meId, data: { title: specialList.title } });
  if (shared) {
    const invited = (payload.members ?? []).map((input: Record<string, any>) => {
      specialList.members.push({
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
    if (invited.length) event(specialList, at, "invited", { actorId: meId, data: { memberIds: invited } });
  }
  for (const input of payload.items ?? []) {
    const entry = newItem(specialList, meId, { ...input, mode: "pile" }, at);
    specialList.items.push(entry);
    event(specialList, at, "item.pile", { actorId: meId, itemId: entry.id, data: { name: entry.name, estimate: entry.estimate } });
  }
  state.specialLists = [...(state.specialLists ?? []), specialList];
};

export const applySpecialListOp = (state: SpecialListState, op: Op) => {
  const { payload, at } = op;
  if (op.type === "specialList.create") return create(state, payload, at);
  const specialList = state.specialLists?.find((entry) => entry.id === Number(payload.specialListId));
  if (!specialList) return;
  const me = meOf(specialList);
  if (!me) return;
  const mark = (kind: string, fields: Partial<SpecialListEvent> = {}) => event(specialList, at, kind, { actorId: me.id, ...fields });

  switch (op.type) {
    case "specialList.invite": {
      const member: SpecialListMember = {
        id: Number(payload.tempId),
        name: payload.name,
        role: "member",
        status: "invited",
        onKilist: false,
        email: payload.email ?? null,
        joinedAt: null,
        invitedAt: payload.email ? at : null,
      };
      specialList.members.push(member);
      mark("invited", { data: { memberIds: [member.id] } });
      return;
    }
    case "specialList.member": {
      const target = specialList.members.find((member) => member.id === Number(payload.memberId));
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
        for (const entry of specialList.items) {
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
    case "specialList.answer":
      if (payload.join === true) {
        me.status = "joined";
        me.joinedAt = at;
        mark("joined", { data: { via: payload.via ?? "home" } });
      } else {
        state.specialLists = state.specialLists!.filter((entry) => entry !== specialList);
      }
      return;
    case "specialList.leave":
      if (payload.handTo !== undefined && payload.handTo !== null) {
        const heir = specialList.members.find((member) => member.id === Number(payload.handTo));
        if (heir) heir.role = "admin";
      }
      state.specialLists = state.specialLists!.filter((entry) => entry !== specialList);
      return;
    case "specialList.item.add": {
      const entry = newItem(specialList, me.id, payload, at);
      specialList.items.push(entry);
      mark(`item.${payload.mode ?? "pile"}`, { itemId: entry.id, data: { name: entry.name, estimate: entry.estimate, price: entry.price, shared: entry.shared } });
      return;
    }
    case "specialList.item": {
      const entry = item(specialList, payload.itemId);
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
          entry.shared = specialList.settings.split && payload.shared !== false;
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
    case "specialList.item.admin": {
      const entry = item(specialList, payload.itemId);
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
    case "specialList.settings":
      if (payload.preset !== undefined || payload.settings !== undefined) {
        specialList.preset = payload.preset ?? specialList.preset;
        specialList.settings = { ...specialList.settings, ...(payload.settings ?? {}) };
        mark("settings", { data: { preset: specialList.preset, settings: specialList.settings } });
      }
      if (payload.welcome !== undefined) {
        specialList.welcome = payload.welcome || null;
        mark("welcome", { data: { welcome: specialList.welcome } });
      }
      if (payload.title !== undefined) {
        mark("titled", { data: { from: specialList.title, to: payload.title } });
        specialList.title = payload.title;
      }
      if (payload.currency !== undefined) specialList.currency = payload.currency;
      return;
    case "specialList.dates":
      mark("dates", { data: { startsOn: payload.startsOn, endsOn: payload.endsOn, fromStartsOn: specialList.startsOn, fromEndsOn: specialList.endsOn } });
      specialList.startsOn = payload.startsOn;
      specialList.endsOn = payload.endsOn;
      return;
    case "specialList.close":
      if (payload.step === "end") return endSpecialListLocally(specialList, at, me.id);
      if (payload.step === "count") return count(specialList, at, me.id);
      if (payload.step === "archive") return archive(specialList, at, false, me.id);
      if (payload.step === "delete") state.specialLists = state.specialLists!.filter((entry) => entry !== specialList);
      return;
    case "specialList.pay": {
      if (payload.paymentId !== undefined) {
        const payment = specialList.payments.find((entry) => entry.id === Number(payload.paymentId));
        if (!payment) return;
        payment.status = payload.accept === true ? "confirmed" : "refused";
        payment.answeredAt = at;
        mark("answered", { targetId: payment.fromId, data: { paymentId: payment.id, kind: payment.kind, amount: payment.amount, accept: payload.accept === true } });
        return archiveIfSettled(specialList, at);
      }
      const kind = payload.kind;
      const fromId = kind === "outside" ? Number(payload.fromId) : me.id;
      const toId = Number(payload.toId);
      const debt = openDebts(specialList.debts, specialList.payments).find((entry) => entry.fromId === fromId && entry.toId === toId);
      if (!debt || debt.available <= 0) return;
      const amount = kind === "pay" ? Number(payload.amount) : debt.available;
      const id = Number(payload.tempId);
      specialList.payments.push({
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
      return archiveIfSettled(specialList, at);
    }
    case "specialList.seen":
      specialList.seenEventId = Math.max(specialList.seenEventId, Number(payload.eventId) || 0);
      return;
  }
};

export const activeMembers = (specialList: SpecialList) => specialList.members.filter(isActive);
