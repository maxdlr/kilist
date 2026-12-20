import { localDay } from "./feed";
import { openDebts, splitTotals } from "./money";
import type { SpecialList, SpecialListItem, SpecialListMember } from "./types";

export const memberOf = (specialList: SpecialList, id: number | null | undefined) =>
  id === null || id === undefined ? undefined : specialList.members.find((member) => member.id === id);

export const me = (specialList: SpecialList) => memberOf(specialList, specialList.meId)!;

export const isAdmin = (specialList: SpecialList) => {
  const mine = memberOf(specialList, specialList.meId);
  return mine?.role === "admin" && mine.status === "joined";
};

export const isJoined = (specialList: SpecialList) => memberOf(specialList, specialList.meId)?.status === "joined";

export const joined = (specialList: SpecialList) => specialList.members.filter((member) => member.status === "joined");

export const active = (specialList: SpecialList) => specialList.members.filter((member) => member.status === "joined" || member.status === "invited");

export const liveItems = (specialList: SpecialList) => specialList.items.filter((item) => item.status !== "removed" && item.status !== "dropped");

export const pile = (specialList: SpecialList) => specialList.items.filter((item) => item.status === "pile");

export const spent = (specialList: SpecialList) =>
  specialList.items.filter((item) => item.status === "bought").reduce((sum, item) => sum + (item.price ?? 0), 0);

export const summary = (specialList: SpecialList) => ({
  pile: pile(specialList).length,
  mine: specialList.items.filter((item) => item.status === "claimed" && item.holderId === specialList.meId).length,
  toBuy: specialList.items.filter((item) => item.status === "claimed").length,
  spent: spent(specialList),
  count: liveItems(specialList).length,
});

export const paidBy = (specialList: SpecialList, memberId: number) =>
  specialList.items
    .filter((item) => item.status === "bought" && item.holderId === memberId)
    .reduce((sum, item) => sum + (item.price ?? 0), 0);

export type PersonCard = { member: SpecialListMember; paid: number; bought: SpecialListItem[]; toBuy: SpecialListItem[]; home: SpecialListItem[] };

export const personCards = (specialList: SpecialList): PersonCard[] => {
  const holders = new Set(specialList.items.map((item) => item.holderId));
  return specialList.members
    .filter((member) => member.status === "joined" || holders.has(member.id))
    .map((member) => {
      const held = specialList.items.filter((item) => item.holderId === member.id);
      return {
        member,
        paid: paidBy(specialList, member.id),
        bought: held.filter((item) => item.status === "bought"),
        toBuy: held.filter((item) => item.status === "claimed"),
        home: held.filter((item) => item.status === "home"),
      };
    })
    .sort((a, b) => Number(b.member.id === specialList.meId) - Number(a.member.id === specialList.meId));
};

export const daysUntil = (day: string) => {
  const today = Date.parse(`${localDay(new Date())}T00:00:00Z`);
  return Math.round((Date.parse(`${day}T00:00:00Z`) - today) / 86400000);
};

export const money = (specialList: SpecialList) => {
  const debts = openDebts(specialList.debts, specialList.payments);
  const { total, share, paid } = splitTotals(specialList.members, specialList.items);
  return {
    total,
    share,
    paid,
    debts,
    mine: debts.filter((debt) => debt.fromId === specialList.meId && debt.available > 0),
    toMe: debts.filter((debt) => debt.toId === specialList.meId),
    needsMe: specialList.payments.filter((payment) => payment.status === "claimed" && payment.toId === specialList.meId),
  };
};

export const lastActivity = (specialList: SpecialList) => specialList.events[specialList.events.length - 1]?.at ?? specialList.createdAt ?? null;

export const unboughtClaims = (specialList: SpecialList) => specialList.items.filter((item) => item.status === "claimed");

export const freeNames = (specialList: SpecialList) =>
  specialList.members.filter((member) => !member.onKilist && (member.status === "invited" || member.status === "joined") && member.id !== specialList.meId);
