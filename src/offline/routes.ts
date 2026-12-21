import { neededFoods, nextSuggestion, replayDeck, swipeDeck, swipeGame } from "./domain";
import { getLang } from "@/i18n";
import { getCatalog } from "./catalog";
import { foodKey, shownName } from "./foodNames";
import { resolveLocalId } from "./reducer";
import { allocateTempId, enqueue, getState, resolveAlias } from "./store";
import { isFrequencyDays } from "./scoring";
import type { LocalFood, LocalState } from "./types";

export type Request = {
  method: string;
  path: string;
  query: Record<string, any>;
  body: any;
};

const toFood = ({ histories: _histories, ...food }: LocalFood) => ({ ...food, name: shownName(food.name, getLang()) });

const state = () => getState() as LocalState;

const browseFoods = (query: Record<string, any>) => {
  const raw = query.listIds;
  const listIds: number[] | null = raw === undefined ? null : ([] as unknown[]).concat(raw).map(Number);
  const search = typeof query.search === "string" ? query.search.toLowerCase() : "";
  return state()
    .foods.filter(
      (food) =>
        (!listIds || food.lists.some((id) => listIds.includes(id))) &&
        (!search ||
          shownName(food.name, getLang()).toLowerCase().includes(search)),
    )
    .sort((a, b) => a.inStockScore - b.inStockScore)
    .map(toFood);
};

const readMainList = () => {
  const { mainList, foods } = state();
  if (!mainList) return undefined;
  return {
    ...mainList,
    foods: foods.filter((food) => food.lists.includes(mainList.id)).map(toFood),
  };
};

type Handler = (request: Request, match: RegExpMatchArray) => any;

const LOCAL_ROUTES: [string, RegExp, Handler][] = [
  ["get", /^me$/, () => state().user],
  ["put", /^me\/language$/, ({ body }) => enqueue("me.language", { language: body.language ?? null })],
  [
    "put",
    /^me\/notifications$/,
    ({ body }) => enqueue("me.notifications", { event: body.event, choice: body.choice }),
  ],
  ["get", /^households\/me$/, () => state().household],
  ["get", /^foods\/browse$/, ({ query }) => browseFoods(query)],
  [
    "get",
    /^foods\/swipe\/browse$/,
    ({ query }) => {
      const now = Date.now();
      if (query.replay) {
        const ids = String(query.ids ?? "").split(",").map(Number).filter(Number.isInteger).filter(Boolean);
        return replayDeck(state().foods, now, ids.map((id) => resolveLocalId(state(), resolveAlias(id)))).map(toFood);
      }
      return swipeDeck(state().foods, now).map(toFood);
    },
  ],
  [
    "put",
    /^foods\/swipe\/edit\/(-?\d+)$/,
    ({ body }, match) => enqueue("swipe", {
        foodId: Number(match[1]),
        isInStock: body.isInStock,
        ...(body.replay === true && { replay: true }),
      }),
  ],
  [
    "post",
    /^foods\/create$/,
    ({ body }) => {
      if (!body.name) return undefined;
      const tempId = allocateTempId();
      return toFood(
        enqueue("food.create", {
          tempId,
          name: body.name,
          listId: body.listId,
          fromOnboarding: body.fromOnboarding === true,
          icon: typeof body.icon === "string" ? body.icon : undefined,
          ...(body.needed === true && { needed: true }),
          ...(body.product && typeof body.product === "object" && { product: body.product }),
          ...(isFrequencyDays(body.frequencyDays) && { frequencyDays: body.frequencyDays }),
          ...(typeof body.note === "string" && { note: body.note }),
          ...(typeof body.quantity === "string" && { quantity: body.quantity }),
        }),
      );
    },
  ],
  [
    "put",
    /^foods\/edit\/(-?\d+)$/,
    ({ body }, match) => {
      const food = enqueue("food.edit", {
        foodId: Number(match[1]),
        name: body.name,
        ...(typeof body.aisle === "string" && { aisle: body.aisle }),
        ...((body.frequencyDays === null || isFrequencyDays(body.frequencyDays)) && {
          frequencyDays: body.frequencyDays,
        }),
        ...((body.note === null || typeof body.note === "string") && { note: body.note }),
        ...((body.quantity === null || typeof body.quantity === "string") && { quantity: body.quantity }),
      });
      return food ? toFood(food) : null;
    },
  ],
  [
    "put",
    /^foods\/level\/(-?\d+)$/,
    ({ body }, match) => {
      const food = enqueue("food.setLevel", { foodId: Number(match[1]), level: body.level });
      return food ? toFood(food) : null;
    },
  ],
  [
    "put",
    /^lists\/(-?\d+)\/remove-foods$/,
    ({ body }, match) => {
      enqueue("food.remove", { listId: Number(match[1]), foodIds: body.foodIds });
      return readMainList();
    },
  ],
  ["get", /^lists\/read$/, ({ query }) => (query.main ? readMainList() : undefined)],
  [
    "get",
    /^swipe-list\/game$/,
    ({ query }) => swipeGame(state().playedAt, Number(query.tzOffset) || 0, Date.now()),
  ],
  [
    "post",
    /^swipe-list\/complete$/,
    ({ body }) => {
      const tzOffset = Number(body?.tzOffset) || 0;
      enqueue("swipe.complete", { tzOffset });
      return swipeGame(state().playedAt, tzOffset, Date.now());
    },
  ],
  [
    "get",
    /^foods\/needed$/,
    () =>
      neededFoods(state().foods)
        .sort((a, b) => a.inStockScore - b.inStockScore)
        .map(toFood),
  ],
  [
    "get",
    /^foods\/find$/,
    ({ query }) => {
      const name = String(query.name ?? "").trim();
      const barcode = String(query.barcode ?? "");
      const found = barcode
        ? state().foods.find((food) => food.lists.length > 0 && (food.barcodes ?? []).includes(barcode))
        : name
          ? state().foods.find((food) => foodKey(food.name) === foodKey(name))
          : undefined;
      return found ? { ...toFood(found), onList: found.lists.length > 0 } : null;
    },
  ],
  [
    "put",
    /^households\/profiles$/,
    ({ body }) => enqueue("household.profiles", { profiles: Array.isArray(body?.profiles) ? body.profiles : [] }),
  ],
  [
    "get",
    /^suggestions\/next$/,
    ({ query }) =>
      nextSuggestion(
        state(),
        getCatalog()?.foodBanks[getLang()] ?? [],
        getCatalog()?.rules?.suggestions,
        Number(query.tzOffset) || 0,
        Date.now(),
      ),
  ],
  [
    "post",
    /^suggestions\/decline$/,
    ({ body }) => {
      enqueue("suggestion.decline", { name: String(body?.name ?? "") });
      return null;
    },
  ],
];

const CACHED_READS = [/^food-bank\/browse$/];

const ONLINE_ACTIONS = [
  /^logout$/,
  /^users\/delete$/,
  /^households\/switch$/,
  /^households\/name$/,
  /^me\/username$/,
];

export const matchLocal = ({ method, path }: Pick<Request, "method" | "path">) => {
  for (const [routeMethod, pattern, handler] of LOCAL_ROUTES) {
    const match = path.match(pattern);
    if (routeMethod === method && match) {
      return { handler, match };
    }
  }
  return null;
};

export class LocalError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

const GUEST_ROUTES: [string, RegExp, Handler][] = [
  ["put", /^me\/username$/, ({ body }) => enqueue("me.username", { username: body?.username ?? "" })],
  [
    "get",
    /^food-bank\/browse$/,
    () => {
      const onList = new Set(
        state()
          .foods.filter((food) => food.lists.length > 0)
          .map((food) => foodKey(food.name)),
      );
      const bank = getCatalog()?.foodBanks[getLang()];
      if (!bank) throw new LocalError(503, "catalog.missing");
      return bank.filter((item) => !onList.has(foodKey(item.name)));
    },
  ],
];

const GUEST_NETWORK = [/^login$/, /^login\/google$/, /^signup$/, /^refresh$/, /^password\/(forgot|reset)$/, /^products\/\d+$/];

export const matchGuest = ({ method, path }: Pick<Request, "method" | "path">) => {
  for (const [routeMethod, pattern, handler] of GUEST_ROUTES) {
    const match = path.match(pattern);
    if (routeMethod === method && match) return { handler, match };
  }
  return null;
};

export const isGuestNetwork = ({ path }: Pick<Request, "path">) =>
  GUEST_NETWORK.some((pattern) => pattern.test(path));

const PHONE_ONLY_READS = [/^foods\/needed$/, /^suggestions\/next$/, /^foods\/find$/];

export const isPhoneOnlyRead = ({ method, path }: Pick<Request, "method" | "path">) =>
  method === "get" && PHONE_ONLY_READS.some((pattern) => pattern.test(path));

export const isCachedRead = ({ method, path }: Pick<Request, "method" | "path">) =>
  method === "get" && CACHED_READS.some((pattern) => pattern.test(path));

export const isOnlineAction = ({ method, path }: Pick<Request, "method" | "path">) =>
  method !== "get" && ONLINE_ACTIONS.some((pattern) => pattern.test(path));

export const cacheKeyOf = (path: string, query: Record<string, unknown>) =>
  `${path}?${JSON.stringify(query)}`;
