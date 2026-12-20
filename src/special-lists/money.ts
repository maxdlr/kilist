import type { SpecialListDebt, SpecialListItem, SpecialListMember, SpecialListPayment } from "./types";

type MoneyMember = Pick<SpecialListMember, "id" | "status">;
type MoneyItem = Pick<SpecialListItem, "status" | "price" | "shared" | "holderId">;
type MoneyPayment = Pick<SpecialListPayment, "fromId" | "toId" | "amount" | "status">;

export const spentBy = (items: MoneyItem[]) => {
  const paid = new Map<number, number>();
  for (const item of items) {
    if (item.status !== "bought" || !item.shared || item.holderId === null) continue;
    paid.set(item.holderId, (paid.get(item.holderId) ?? 0) + (item.price ?? 0));
  }
  return paid;
};

export const shareOut = (total: number, ids: number[]) => {
  const sorted = [...ids].sort((a, b) => a - b);
  const base = sorted.length ? Math.floor(total / sorted.length) : 0;
  const rest = total - base * sorted.length;
  return new Map(sorted.map((id, index) => [id, base + (index < rest ? 1 : 0)]));
};

export const splitTotals = (members: MoneyMember[], items: MoneyItem[]) => {
  const paid = spentBy(items);
  const ids = members
    .filter((member) => member.status === "joined" || (paid.get(member.id) ?? 0) > 0)
    .map((member) => member.id);
  const total = [...paid.values()].reduce((sum, amount) => sum + amount, 0);
  return { total, share: ids.length ? Math.floor(total / ids.length) : 0, paid, shares: shareOut(total, ids), ids };
};

export const planDebts = (balances: Map<number, number>): SpecialListDebt[] => {
  type Side = { id: number; left: number };
  const order = (list: Side[]) => list.sort((a, b) => b.left - a.left || a.id - b.id);
  const debtors = order([...balances].filter(([, value]) => value < 0).map(([id, value]) => ({ id, left: -value })));
  const creditors = order([...balances].filter(([, value]) => value > 0).map(([id, value]) => ({ id, left: value })));
  const debts: SpecialListDebt[] = [];
  for (let d = 0, c = 0; d < debtors.length && c < creditors.length; ) {
    const debtor = debtors[d]!;
    const creditor = creditors[c]!;
    const amount = Math.min(debtor.left, creditor.left);
    if (amount > 0) debts.push({ fromId: debtor.id, toId: creditor.id, amount });
    debtor.left -= amount;
    creditor.left -= amount;
    if (debtor.left === 0) d += 1;
    if (creditor.left === 0) c += 1;
  }
  return debts;
};

export const computeDebts = (members: MoneyMember[], items: MoneyItem[]) => {
  const { paid, shares } = splitTotals(members, items);
  const balances = new Map<number, number>();
  for (const [id, share] of shares) balances.set(id, (paid.get(id) ?? 0) - share);
  return planDebts(balances);
};

export const openDebts = (debts: SpecialListDebt[], payments: MoneyPayment[]) =>
  debts.map((debt) => {
    const settled = payments
      .filter((p) => p.status === "confirmed" && p.fromId === debt.fromId && p.toId === debt.toId)
      .reduce((sum, p) => sum + p.amount, 0);
    const pending = payments
      .filter((p) => p.status === "claimed" && p.fromId === debt.fromId && p.toId === debt.toId)
      .reduce((sum, p) => sum + p.amount, 0);
    const open = Math.max(0, debt.amount - settled);
    return { ...debt, open, pending, available: Math.max(0, open - pending) };
  });

export const isSettled = (debts: SpecialListDebt[], payments: MoneyPayment[]) =>
  openDebts(debts, payments).every((debt) => debt.open === 0) && !payments.some((payment) => payment.status === "claimed");
