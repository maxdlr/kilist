import { memberOf } from "@/popups/selectors";
import type { Popup, PopupEvent } from "@/popups/types";
import P from "../text";

export type Segment = { text: string; item?: number; person?: number; strike?: boolean; strong?: boolean };

export type EventText = { main: Segment[]; sub: string[] };

const plain = (text: string): Segment => ({ text });

export const reasonText = (reason: string | null | undefined) =>
  reason ? (P.giveBack.reasons[reason] ?? P.money.reasons[reason] ?? reason) : null;

export const eventText = (popup: Popup, event: PopupEvent, group: PopupEvent[] = [event]): EventText => {
  const name = (id: number | null | undefined) => (id === popup.meId ? P.feed.you : (memberOf(popup, id)?.name ?? P.list.hidden));
  const person = (id: number | null | undefined): Segment => ({ text: name(id), person: id ?? undefined });
  const actor = person(event.actorId);
  const data = event.data ?? {};
  const item = popup.items.find((entry) => entry.id === event.itemId);
  const itemName = item?.name ?? data.name ?? "";
  const itemSegment: Segment = { text: itemName, item: event.itemId ?? undefined, strike: item?.status === "removed" };
  const money = (cents: number | null | undefined) => P.amount(cents ?? 0, popup.currency);
  const showPrices = popup.settings.showPrices || popup.members.find((member) => member.id === popup.meId)?.role === "admin";
  const time = P.time(event.at);
  const sub = [time];
  const removed = item?.status === "removed" ? [P.event.removedTag] : [];

  switch (event.kind) {
    case "created":
      return { main: [actor, plain(` ${P.event.created(data.title ?? popup.title, P.dates(popup.startsOn, popup.endsOn))}`)], sub: [] };
    case "invited":
      return { main: [actor, plain(` ${P.event.invited((data.memberIds ?? []).map((id: number) => name(id)))}`)], sub: [] };
    case "removed":
      return { main: [actor, plain(` ${P.event.removed(name(event.targetId))}`)], sub: [] };
    case "renamed":
      return { main: [actor, plain(` ${P.event.renamed(data.from, data.to)}`)], sub: [] };
    case "resent":
      return { main: [actor, plain(` ${P.event.resent(name(event.targetId))}`)], sub: [] };
    case "role":
      return { main: [actor, plain(` ${data.role === "admin" ? P.event.roleAdmin(name(event.targetId)) : P.event.roleMember(name(event.targetId))}`)], sub: [] };
    case "settings":
      return { main: [actor, plain(` ${P.event.settings}`)], sub: [] };
    case "welcome":
      return { main: [actor, plain(` ${P.event.welcome}`)], sub: [] };
    case "titled":
      return { main: [actor, plain(` ${P.event.titled(data.to)}`)], sub: [] };
    case "dates":
      return { main: [actor, plain(` ${P.event.dates(P.shortDay(data.endsOn))}`)], sub: [] };
    case "corrected":
      return {
        main: [actor, plain(` ${P.event.corrected} `), itemSegment, plain(": "), { text: money(data.from), strike: true }, plain(` → ${money(data.to)}`)],
        sub: [],
      };
    case "reassigned":
      return { main: [actor, plain(" · "), itemSegment, plain(` ${P.event.reassigned(name(event.targetId))}`)], sub: [] };
    case "shared":
      return { main: [actor, plain(" · "), itemSegment, plain(` ${P.event.shared(data.shared)}`)], sub: [] };
    case "itemRemoved":
      return { main: [actor, plain(` ${P.event.itemRemoved} `), itemSegment], sub: [] };
    case "dropped":
      return { main: [itemSegment, plain(` · ${P.event.dropped}`)], sub: [] };
    case "countedAt":
      return { main: [itemSegment, plain(` · ${P.event.countedAt} ${money(data.price)}`)], sub: [] };
    case "ended":
      return { main: [plain(P.event.ended(popup.title))], sub: [P.shortDay(event.at.slice(0, 10))] };
    case "counted": {
      const debts: { amount: number }[] = data.debts ?? [];
      const total = data.total ?? popup.items.filter((entry) => entry.status === "bought" && entry.shared).reduce((sum, entry) => sum + (entry.price ?? 0), 0);
      return { main: [plain(P.event.counted(money(total), money(data.share ?? 0)))], sub: debts.length ? [] : [] };
    }
    case "archived":
      return { main: [plain(data.settled ? P.event.archivedSettled(popup.title) : P.event.archivedNow(popup.title))], sub: [] };
    case "settledOutside":
      return { main: [actor, plain(` ${P.event.settledOutside(name(event.targetId))}`)], sub: [] };

    case "joined":
      return {
        main: [plain(data.added || data.via === "web" ? P.event.joinedAs(name(event.actorId)) : P.event.joined)],
        sub: [time, P.event.via[data.via] ?? ""].filter(Boolean),
      };
    case "left":
      return { main: [plain(P.event.left)], sub: data.returned ? [time, P.event.leftReturned(data.returned)] : sub };
    case "item.pile":
    case "item.bring":
    case "item.home":
    case "fromHome": {
      if (group.length > 1) {
        const names = group.map((entry) => popup.items.find((found) => found.id === entry.itemId)?.name ?? entry.data?.name ?? "");
        const verb = event.kind === "item.pile" ? P.event.putMany(group.length) : P.event.addedMany(group.length);
        return { main: [plain(verb)], sub: [P.feed.andMore(names.slice(0, 2), names.length - 2), time] };
      }
      if (event.kind === "item.pile") {
        const estimate = showPrices && data.estimate ? [P.estimate(data.estimate, popup.currency)] : [];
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
      const sharing = data.shared === false ? [P.event.notShared] : popup.settings.split ? [P.event.split(popup.members.filter((member) => member.status === "joined").length)] : [];
      return {
        main: [plain(`${P.event.bought} `), itemSegment, ...amount],
        sub: [time, ...sharing, ...(corrected ? [P.event.corrected2] : []), ...removed],
      };
    }
    case "gaveBack": {
      const reason = reasonText(data.reason);
      return { main: [plain(`${P.event.gaveBack} `), itemSegment, plain(` ${P.event.toThePile}`)], sub: [time, ...(reason ? [`“${reason}”`] : [])] };
    }
    case "noted":
      return { main: [plain(`${P.event.noted} `), itemSegment, ...(data.note ? [plain(`: “${data.note}”`)] : [])], sub: [time] };
    case "paid": {
      const payment = popup.payments.find((entry) => entry.id === data.paymentId);
      const toMe = event.targetId === popup.meId;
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
        sub: [time, `“${reasonText(data.reason) ?? ""}”`],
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
