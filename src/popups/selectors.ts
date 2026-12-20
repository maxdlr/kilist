import { localDay } from "./feed";
import { openDebts, splitTotals } from "./money";
import type { Popup, PopupItem, PopupMember } from "./types";

export const memberOf = (popup: Popup, id: number | null | undefined) =>
  id === null || id === undefined ? undefined : popup.members.find((member) => member.id === id);

export const me = (popup: Popup) => memberOf(popup, popup.meId)!;

export const isAdmin = (popup: Popup) => {
  const mine = memberOf(popup, popup.meId);
  return mine?.role === "admin" && mine.status === "joined";
};

export const isJoined = (popup: Popup) => memberOf(popup, popup.meId)?.status === "joined";

export const joined = (popup: Popup) => popup.members.filter((member) => member.status === "joined");

export const active = (popup: Popup) => popup.members.filter((member) => member.status === "joined" || member.status === "invited");

export const liveItems = (popup: Popup) => popup.items.filter((item) => item.status !== "removed" && item.status !== "dropped");

export const pile = (popup: Popup) => popup.items.filter((item) => item.status === "pile");

export const spent = (popup: Popup) =>
  popup.items.filter((item) => item.status === "bought").reduce((sum, item) => sum + (item.price ?? 0), 0);

export const summary = (popup: Popup) => ({
  pile: pile(popup).length,
  mine: popup.items.filter((item) => item.status === "claimed" && item.holderId === popup.meId).length,
  toBuy: popup.items.filter((item) => item.status === "claimed").length,
  spent: spent(popup),
  count: liveItems(popup).length,
});

export const paidBy = (popup: Popup, memberId: number) =>
  popup.items
    .filter((item) => item.status === "bought" && item.holderId === memberId)
    .reduce((sum, item) => sum + (item.price ?? 0), 0);

export type PersonCard = { member: PopupMember; paid: number; bought: PopupItem[]; toBuy: PopupItem[]; home: PopupItem[] };

export const personCards = (popup: Popup): PersonCard[] => {
  const holders = new Set(popup.items.map((item) => item.holderId));
  return popup.members
    .filter((member) => member.status === "joined" || holders.has(member.id))
    .map((member) => {
      const held = popup.items.filter((item) => item.holderId === member.id);
      return {
        member,
        paid: paidBy(popup, member.id),
        bought: held.filter((item) => item.status === "bought"),
        toBuy: held.filter((item) => item.status === "claimed"),
        home: held.filter((item) => item.status === "home"),
      };
    })
    .sort((a, b) => Number(b.member.id === popup.meId) - Number(a.member.id === popup.meId));
};

export const daysUntil = (day: string) => {
  const today = Date.parse(`${localDay(new Date())}T00:00:00Z`);
  return Math.round((Date.parse(`${day}T00:00:00Z`) - today) / 86400000);
};

export const money = (popup: Popup) => {
  const debts = openDebts(popup.debts, popup.payments);
  const { total, share, paid } = splitTotals(popup.members, popup.items);
  return {
    total,
    share,
    paid,
    debts,
    mine: debts.filter((debt) => debt.fromId === popup.meId && debt.available > 0),
    toMe: debts.filter((debt) => debt.toId === popup.meId),
    needsMe: popup.payments.filter((payment) => payment.status === "claimed" && payment.toId === popup.meId),
  };
};

export const lastActivity = (popup: Popup) => popup.events[popup.events.length - 1]?.at ?? popup.createdAt ?? null;

export const unboughtClaims = (popup: Popup) => popup.items.filter((item) => item.status === "claimed");

export const freeNames = (popup: Popup) =>
  popup.members.filter((member) => !member.onKilist && (member.status === "invited" || member.status === "joined") && member.id !== popup.meId);
