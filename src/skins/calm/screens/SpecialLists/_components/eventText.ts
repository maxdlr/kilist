import { memberOf } from "@/special-lists/selectors";
import type { SpecialList, SpecialListEvent } from "@/special-lists/types";
import P from "../text";

export type Segment = { text: string; item?: number; person?: number; strike?: boolean; strong?: boolean };

export type EventText = { main: Segment[]; sub: string[] };

const plain = (text: string): Segment => ({ text });

export const reasonText = (reason: string | null | undefined) =>
  reason ? (P.giveBack.reasons[reason] ?? P.money.reasons[reason] ?? reason) : null;

export const eventText = (specialList: SpecialList, event: SpecialListEvent, group: SpecialListEvent[] = [event]): EventText => {
  const realName = (id: number | null | undefined) => memberOf(specialList, id)?.name ?? P.list.hidden;
  const name = (id: number | null | undefined) => (id === specialList.meId ? P.feed.youInline : realName(id));
  const byMe = event.actorId === specialList.meId;
  const actor: Segment = { text: byMe ? P.event.you : realName(event.actorId), person: event.actorId ?? undefined };
  const lead = (...rest: Segment[]): Segment[] => {
    const [first, ...others] = rest;
    const aux = byMe ? P.event.aux.you : P.event.aux.other;
    return first ? [actor, { ...first, text: `${aux}${first.text}` }, ...others] : [actor];
  };
  const data = event.data ?? {};
  const item = specialList.items.find((entry) => entry.id === event.itemId);
  const itemName = item?.name ?? data.name ?? "";
  const itemSegment: Segment = { text: itemName, item: event.itemId ?? undefined, strike: item?.status === "removed" };
  const money = (cents: number | null | undefined) => P.amount(cents ?? 0, specialList.currency);
  const showPrices = specialList.settings.showPrices || specialList.members.find((member) => member.id === specialList.meId)?.role === "admin";
  const time = P.time(event.at);
  const sub = [time];
  const removed = item?.status === "removed" ? [P.event.removedTag] : [];
  const quoted = (text: string | null | undefined) => (text ? [P.quote(text)] : []);

  switch (event.kind) {
    case "created":
      return { main: lead(plain(P.event.created(data.title ?? specialList.title, P.dates(specialList.startsOn, specialList.endsOn)))), sub: [] };
    case "invited": {
      const ids: number[] = data.memberIds ?? [];
      if (ids.length === 1 && ids[0] === specialList.meId) return { main: [actor, plain(P.event.invitedYou)], sub: [] };
      const names = [...ids.filter((id) => id !== specialList.meId).map(realName), ...(ids.includes(specialList.meId) ? [P.feed.youInline] : [])];
      return { main: lead(plain(P.event.invited(names))), sub: [] };
    }
    case "removed":
      return { main: lead(plain(P.event.removed(name(event.targetId)))), sub: [] };
    case "renamed":
      return { main: lead(plain(P.event.renamed(data.from, data.to))), sub: [] };
    case "resent":
      if (event.targetId === specialList.meId) return { main: [actor, plain(P.event.resentYou)], sub: [] };
      return { main: lead(plain(P.event.resent(name(event.targetId)))), sub: [] };
    case "role":
      return { main: lead(plain(data.role === "admin" ? P.event.roleAdmin(name(event.targetId)) : P.event.roleMember(name(event.targetId)))), sub: [] };
    case "settings":
      return { main: lead(plain(P.event.settings)), sub: [] };
    case "welcome":
      return { main: lead(plain(P.event.welcome)), sub: [] };
    case "titled":
      return { main: lead(plain(P.event.titled(data.to))), sub: [] };
    case "dates":
      return { main: lead(plain(P.event.dates(P.shortDay(data.endsOn)))), sub: [] };
    case "corrected":
      return {
        main: lead(plain(`${P.event.corrected} `), itemSegment, plain(" · "), { text: money(data.from), strike: true }, plain(` → ${money(data.to)}`)),
        sub: [],
      };
    case "reassigned":
      return { main: lead(plain(`${P.event.reassigned} `), itemSegment, plain(` ${P.event.reassignedTo(name(event.targetId))}`)), sub: [] };
    case "shared": {
      const [verb, rest] = P.event.shared(data.shared);
      return { main: lead(plain(`${verb} `), itemSegment, plain(rest)), sub: [] };
    }
    case "itemRemoved":
      return { main: lead(plain(`${P.event.itemRemoved} `), itemSegment), sub: [] };
    case "dropped":
      return { main: lead(plain(`${P.event.dropped} `), itemSegment), sub: [] };
    case "countedAt":
      return { main: lead(plain(`${P.event.counted} `), itemSegment, plain(` ${P.event.countedAt(money(data.price))}`)), sub: [] };
    case "ended":
      return { main: [plain(P.event.ended(specialList.title))], sub: [P.shortDay(event.at.slice(0, 10))] };
    case "counted": {
      const total = data.total ?? specialList.items.filter((entry) => entry.status === "bought" && entry.shared).reduce((sum, entry) => sum + (entry.price ?? 0), 0);
      return { main: [plain(P.event.countedAll(money(total), money(data.share ?? 0)))], sub: [] };
    }
    case "archived":
      return { main: [plain(data.settled ? P.event.archivedSettled(specialList.title) : P.event.archivedNow(specialList.title))], sub: [] };
    case "settledOutside": {
      const creditor = specialList.payments.find((entry) => entry.id === data.paymentId)?.toId;
      return { main: lead(plain(P.event.settledOutside(name(event.targetId), name(creditor)))), sub: [] };
    }

    case "joined":
      return {
        main: [plain(data.added || data.via === "web" ? P.event.joinedAs(realName(event.actorId)) : P.event.joined)],
        sub: [time, P.event.via[data.via] ?? ""].filter(Boolean),
      };
    case "left":
      return { main: [plain(P.event.left)], sub: data.returned ? [time, P.event.leftReturned(data.returned)] : sub };
    case "item.pile":
    case "item.bring":
    case "item.home":
    case "fromHome": {
      if (group.length > 1) {
        const names = group.map((entry) => specialList.items.find((found) => found.id === entry.itemId)?.name ?? entry.data?.name ?? "");
        const verb = event.kind === "item.pile" ? P.event.putMany(group.length) : P.event.addedMany(group.length);
        return { main: [plain(verb)], sub: [P.feed.andMore(names.slice(0, 2), names.length - 2), time] };
      }
      if (event.kind === "item.pile") {
        const estimate = showPrices && data.estimate ? [P.estimate(data.estimate, specialList.currency)] : [];
        if (!specialList.shared) return { main: [plain(`${P.event.added} `), itemSegment], sub: [time, ...estimate, ...removed] };
        return { main: [plain(`${P.event.put} `), itemSegment, plain(` ${P.event.upForGrabs}`)], sub: [time, ...estimate, ...removed] };
      }
      const home = event.kind !== "item.bring";
      return { main: [plain(`${P.event.willBring} `), itemSegment, ...(home ? [plain(` ${P.event.fromHome}`)] : [])], sub: [time, ...removed] };
    }
    case "took":
      return { main: [plain(`${P.event.took} `), itemSegment], sub: [time, ...removed] };
    case "tookFrom":
      return { main: [plain(`${P.event.took} `), itemSegment, plain(` ${P.event.tookFrom(name(event.targetId))}`)], sub: [time, ...removed] };
    case "item.bought":
    case "bought": {
      const price = data.price as number | null;
      const corrected = showPrices && item && item.status === "bought" && price !== null && item.price !== price;
      const amount: Segment[] = !showPrices || price === null
        ? []
        : corrected
          ? [plain(" · "), { text: money(price), strike: true }, plain(` ${money(item!.price)}`)]
          : [plain(` · ${money(price)}`)];
      const sharing = data.shared === false ? [P.event.notShared] : specialList.settings.split ? [P.event.split(specialList.members.filter((member) => member.status === "joined").length)] : [];
      return {
        main: [plain(`${P.event.bought} `), itemSegment, ...amount],
        sub: [time, ...sharing, ...(corrected ? [P.event.corrected2] : []), ...removed],
      };
    }
    case "gaveBack": {
      const reason = reasonText(data.reason);
      return { main: [plain(`${P.event.gaveBack} `), itemSegment, plain(` ${P.event.toThePile}`)], sub: [time, ...quoted(reason), ...removed] };
    }
    case "noted":
      return { main: [plain(`${P.event.noted} `), itemSegment], sub: [time, ...quoted(data.note), ...removed] };
    case "paid": {
      const payment = specialList.payments.find((entry) => entry.id === data.paymentId);
      const toMe = event.targetId === specialList.meId;
      const head = toMe ? plain(`${P.event.paidYou} `) : plain(`${P.event.paid(name(event.targetId))} `);
      const amount: Segment[] = [{ text: money(data.amount), strong: true }];
      const partial = data.of && data.amount < data.of ? [plain(` ${P.event.of(money(data.of))}`)] : [];
      const state =
        payment?.status === "confirmed"
          ? P.money.settled
          : payment?.status === "refused"
            ? P.event.refused(name(event.actorId))
            : P.event.waitingFor(name(event.targetId));
      const method = data.method ? [P.money.methods[data.method] ?? data.method] : [];
      return { main: [head, ...amount, ...partial], sub: [time, ...method, state] };
    }
    case "cancelled":
      return {
        main: [plain(`${P.event.cancelled} `), { text: money(data.amount), strong: true }, plain(` ${P.event.to(name(event.targetId))}`)],
        sub: [time, ...quoted(reasonText(data.reason))],
      };
    case "answered": {
      const who = name(event.targetId);
      const text = !data.accept ? P.event.refused(who) : data.kind === "cancel" ? P.event.accepted(who) : P.event.confirmed(who);
      return { main: [plain(text)], sub: [time, money(data.amount)] };
    }
    default:
      return { main: [plain(event.kind)], sub };
  }
};
