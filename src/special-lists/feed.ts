import type { SpecialList, SpecialListEvent } from "./types";

const FOLD_MS = 15 * 60000;
const FOLDABLE = new Set(["item.pile", "item.bring", "item.home"]);
const BUBBLES = new Set([
  "joined",
  "left",
  "item.pile",
  "item.bring",
  "item.bought",
  "item.home",
  "took",
  "tookFrom",
  "bought",
  "gaveBack",
  "noted",
  "fromHome",
  "paid",
  "cancelled",
  "answered",
]);
const HIDDEN = new Set(["notMe"]);

export type FeedEntry =
  | { key: string; type: "day"; at: string }
  | { key: string; type: "unread"; count: number }
  | { key: string; type: "line"; event: SpecialListEvent }
  | { key: string; type: "bubble"; event: SpecialListEvent; group: SpecialListEvent[]; mine: boolean };

export const localDay = (at: string | Date) => {
  const date = typeof at === "string" ? new Date(at) : at;
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 10);
};

export const isBubble = (event: SpecialListEvent) => BUBBLES.has(event.kind) && event.actorId !== null;

const foldsWith = (previous: SpecialListEvent | undefined, event: SpecialListEvent) =>
  !!previous &&
  FOLDABLE.has(event.kind) &&
  previous.kind === event.kind &&
  previous.actorId === event.actorId &&
  Date.parse(event.at) - Date.parse(previous.at) < FOLD_MS &&
  localDay(previous.at) === localDay(event.at);

export const unreadCount = (specialList: SpecialList) =>
  specialList.seenEventId > 0 ? specialList.events.filter((event) => event.id > specialList.seenEventId && event.actorId !== specialList.meId).length : 0;

export const buildFeed = (specialList: SpecialList, events: SpecialListEvent[] = specialList.events): FeedEntry[] => {
  const entries: FeedEntry[] = [];
  const unread = events === specialList.events ? unreadCount(specialList) : 0;
  let lastDay = "";
  let dividerPlaced = unread === 0;
  let bubble: Extract<FeedEntry, { type: "bubble" }> | null = null;

  for (const event of events) {
    if (HIDDEN.has(event.kind)) continue;
    const day = localDay(event.at);
    if (day !== lastDay) {
      entries.push({ key: `day-${day}`, type: "day", at: event.at });
      lastDay = day;
      bubble = null;
    }
    if (!dividerPlaced && event.id > specialList.seenEventId && event.actorId !== specialList.meId) {
      entries.push({ key: "unread", type: "unread", count: unread });
      dividerPlaced = true;
      bubble = null;
    }
    if (!isBubble(event)) {
      entries.push({ key: `e${event.id}`, type: "line", event });
      bubble = null;
      continue;
    }
    if (bubble && foldsWith(bubble.group[bubble.group.length - 1], event)) {
      bubble.group.push(event);
      continue;
    }
    bubble = { key: `e${event.id}`, type: "bubble", event, group: [event], mine: event.actorId === specialList.meId };
    entries.push(bubble);
  }
  return entries;
};

export const lastServerEventId = (specialList: SpecialList) =>
  specialList.events.reduce((max, event) => (event.id > max ? event.id : max), 0);
