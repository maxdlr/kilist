import type { Popup, PopupEvent } from "./types";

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
  | { key: string; type: "line"; event: PopupEvent }
  | { key: string; type: "bubble"; event: PopupEvent; group: PopupEvent[]; mine: boolean };

export const localDay = (at: string | Date) => {
  const date = typeof at === "string" ? new Date(at) : at;
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 10);
};

export const isBubble = (event: PopupEvent) => BUBBLES.has(event.kind) && event.actorId !== null;

const foldsWith = (previous: PopupEvent | undefined, event: PopupEvent) =>
  !!previous &&
  FOLDABLE.has(event.kind) &&
  previous.kind === event.kind &&
  previous.actorId === event.actorId &&
  Date.parse(event.at) - Date.parse(previous.at) < FOLD_MS &&
  localDay(previous.at) === localDay(event.at);

export const unreadCount = (popup: Popup) =>
  popup.seenEventId > 0 ? popup.events.filter((event) => event.id > popup.seenEventId && event.actorId !== popup.meId).length : 0;

export const buildFeed = (popup: Popup, events: PopupEvent[] = popup.events): FeedEntry[] => {
  const entries: FeedEntry[] = [];
  const unread = events === popup.events ? unreadCount(popup) : 0;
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
    if (!dividerPlaced && event.id > popup.seenEventId && event.actorId !== popup.meId) {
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
    bubble = { key: `e${event.id}`, type: "bubble", event, group: [event], mine: event.actorId === popup.meId };
    entries.push(bubble);
  }
  return entries;
};

export const lastServerEventId = (popup: Popup) =>
  popup.events.reduce((max, event) => (event.id > max ? event.id : max), 0);
