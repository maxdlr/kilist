import type { ActionPanelRequest } from "@/components/elements/ActionPanel";
import type { SwipeDeckFling, SwipeDeckReturn, SwipeDirection } from "@/components/elements/SwipeDeck";
import useSwipeFoods from "@/providers/SwipeFoodsProvider";
import { isNeededFoodsKey, NEEDED_FOODS_URL } from "@/hooks/screens/useShopList";
import { useSkin } from "@/providers/SkinProvider";
import useMark from "@/providers/MarkProvider";
import { useReportFeedback } from "@/providers/FeedbackStore";
import { putFoodLevel } from "@/utils/foodLevel";
import { problemOf } from "@/utils/problem";
import axios from "@/services/axios";
import { caseFor } from "@/skins";
import common from "@/i18n/common";
import { FoodType, ListType } from "@/types/model";
import { useFocusEffect } from "expo-router";
import { useSWRConfig } from "swr";
import { useCallback, useEffect, useRef, useState } from "react";

const IN_STOCK: Record<SwipeDirection, boolean | null> = {
  right: true,
  left: false,
  up: null,
};
const HINT_VISIBLE_MS = 900;

type SwipeMode = "daily" | "replay" | "more";

type HeldSwipe = { food: FoodType; direction: SwipeDirection; replay: boolean };

export type SwipeGameScreen = "loading" | "start" | "play" | "done" | "closed" | "empty";

const useSwipeGame = () => {
  const skin = useSkin();
  const report = useReportFeedback();
  const { mark } = useMark();
  const { mutate } = useSWRConfig();
  const [removing, setRemoving] = useState<FoodType | null>(null);
  const [mode, setMode] = useState<SwipeMode>("daily");
  const [allSorted, setAllSorted] = useState(false);
  const {
    foods,
    game,
    isLoading,
    isGameLoading,
    mutateFoods,
    mutateGame,
    swipe,
    unswipe,
    update,
    loadDeck,
    rememberDeck,
    completeSession,
    freezeDeck,
    roundRecap,
    setRoundRecap,
  } = useSwipeFoods();
  const today = new Date().toDateString();
  const recap = roundRecap?.day === today ? roundRecap : undefined;

  const [phase, setPhase] = useState<"idle" | "play" | "done">("idle");
  const [quit, setQuit] = useState(false);
  const [swiped, setSwiped] = useState(0);
  const [outFoods, setOutFoods] = useState<FoodType[]>([]);
  const [intent, setIntentState] = useState<SwipeDirection | null>(null);
  const [hint, setHint] = useState<SwipeDirection | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdHint = useRef(false);
  const flingRef = useRef<SwipeDeckFling | null>(null);
  const outRef = useRef<FoodType[]>([]);
  const pendingUpdates = useRef<Promise<boolean>[]>([]);
  const heldRef = useRef<HeldSwipe | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [returning, setReturning] = useState<SwipeDeckReturn>(null);

  useEffect(() => {
    freezeDeck(phase === "play");
  }, [phase, freezeDeck]);

  useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );

  const setIntent = useCallback((next: SwipeDirection | null) => {
    setIntentState(next);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = null;
    if (next) {
      setHint(next);
    } else if (holdHint.current) {
      hintTimer.current = setTimeout(() => setHint(null), HINT_VISIBLE_MS);
    } else {
      setHint(null);
    }
    holdHint.current = false;
  }, []);

  const updateRef = useRef(update);

  useEffect(() => {
    updateRef.current = update;
  });

  const commitHeld = useCallback(() => {
    const held = heldRef.current;
    if (!held) return;
    heldRef.current = null;
    setCanUndo(false);
    pendingUpdates.current.push(
      updateRef.current({
        foodId: held.food.id,
        isInStock: IN_STOCK[held.direction],
        ...(held.replay && { replay: true }),
      }),
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      mutateGame();
      mutateFoods();
      return () => {
        commitHeld();
        setPhase((current) => (current === "done" ? "idle" : current));
        setQuit(false);
        setAllSorted(false);
      };
    }, [mutateFoods, mutateGame, commitHeld]),
  );

  useEffect(() => () => commitHeld(), [commitHeld]);

  const playDeck = async (next: Exclude<SwipeMode, "daily">) => {
    const count = await loadDeck(next);
    if (count === 0) {
      if (next === "more") setAllSorted(true);
      return false;
    }
    setMode(next);
    start();
    return true;
  };

  const begin = () => {
    setMode("daily");
    rememberDeck((foods ?? []).map((food) => food.id));
    start();
  };

  const start = () => {
    setSwiped(0);
    outRef.current = [];
    setOutFoods([]);
    pendingUpdates.current = [];
    heldRef.current = null;
    setCanUndo(false);
    setReturning(null);
    setQuit(false);
    setPhase("play");
  };

  const leave = () => {
    commitHeld();
    setIntent(null);
    setQuit(true);
    setPhase("idle");
  };

  const listedIds = async () => {
    const { data: needed } = await axios.get<FoodType[]>(NEEDED_FOODS_URL);
    return new Set((needed ?? []).map((food) => food.id));
  };

  const checkRecap = async (out: FoodType[]) => {
    try {
      const listed = await listedIds();
      setRoundRecap({
        day: today,
        added: out.filter((food) => listed.has(food.id)),
        kept: out.filter((food) => !listed.has(food.id)),
        checking: false,
      });
    } catch {
      setRoundRecap({ day: today, added: out, kept: [], checking: false });
    }
  };

  const finishRound = (out: FoodType[]) => {
    setPhase("done");
    setRoundRecap({ day: today, added: [], kept: [], checking: out.length > 0 });
    Promise.allSettled(pendingUpdates.current)
      .then(() => checkRecap(out))
      .then(completeSession)
      .then(() => mutate(isNeededFoodsKey));
  };

  const addAnyway = async (food: FoodType) => {
    try {
      await putFoodLevel(food.id, 1);
      report("play", null);
    } catch (error) {
      report("play", {
        tone: "error",
        title: common.feedback.addFailed(caseFor(skin, food.name)),
        body: problemOf(error).message,
        action: { label: common.feedback.retry, onPress: () => addAnyway(food) },
      });
      return;
    }
    if (recap) await checkRecap([...recap.added, ...recap.kept]);
  };

  const handleSwipe = (food: FoodType, direction: SwipeDirection) => {
    const isLast = foods?.length === 1;

    holdHint.current = true;
    if (direction === "left") outRef.current = [...outRef.current, food];
    const added = outRef.current;
    setSwiped((count) => count + 1);
    setOutFoods(added);
    swipe(food.id);
    commitHeld();
    heldRef.current = { food, direction, replay: mode === "replay" };
    setCanUndo(true);

    if (isLast) {
      commitHeld();
      finishRound(added);
    }
  };

  const undo = () => {
    const held = heldRef.current;
    if (!held) return;
    heldRef.current = null;
    setCanUndo(false);
    if (held.direction === "left") {
      outRef.current = outRef.current.filter((entry) => entry.id !== held.food.id);
      setOutFoods(outRef.current);
    }
    setSwiped((count) => Math.max(0, count - 1));
    holdHint.current = false;
    setIntent(null);
    setReturning({ key: held.food.id, direction: held.direction });
    unswipe(held.food);
  };

  const remove = async (food: FoodType) => {
    commitHeld();
    try {
      const { data: list } = await axios.get<ListType>("lists/read?main=true");
      if (!list?.id) throw new Error("no list");
      await axios.put(`lists/${list.id}/remove-foods`, { foodIds: [food.id] });
    } catch (error) {
      report("play", {
        tone: "error",
        title: common.feedback.removeFailed(1),
        body: problemOf(error).message,
        action: { label: common.feedback.retry, onPress: () => remove(food) },
      });
      return;
    }
    report("play", null);
    mark("removed", common.marks.removed(1));
    const isLast = foods?.length === 1;
    swipe(food.id);
    if (!isLast) return;
    if (swiped > 0) finishRound(outRef.current);
    else {
      setPhase("idle");
      mutateFoods();
    }
  };

  const removeRequest: ActionPanelRequest | null = removing && {
    title: skin.copy.inventory.removeOne(caseFor(skin, removing.name)),
    message: skin.copy.inventory.removeLine,
    cancelLabel: skin.copy.common.keep,
    actions: [{ label: skin.copy.common.remove, destructive: true, onPress: () => remove(removing) }],
  };

  const fling = (direction: SwipeDirection) => flingRef.current?.(direction);

  const isFetching = (isLoading && !foods) || (isGameLoading && !game);
  const screen: SwipeGameScreen =
    phase === "done"
      ? "done"
      : isFetching
        ? "loading"
        : phase === "play" && foods?.length
          ? "play"
          : quit
            ? "closed"
            : !foods?.length
              ? "empty"
              : "start";

  return {
    screen,
    foods: foods ?? [],
    position: swiped,
    total: swiped + (foods?.length ?? 0),
    outFoods,
    intent,
    hint,
    setIntent,
    flingRef,
    fling,
    begin,
    leave,
    replay: () => playDeck("replay"),
    playMore: () => playDeck("more"),
    allSorted,
    isReplay: mode === "replay",
    mode,
    recap,
    addAnyway,
    handleSwipe,
    canUndo,
    undo,
    returning,
    askRemove: setRemoving,
    removeRequest,
    cancelRemove: () => setRemoving(null),
    reset: () => setPhase("idle"),
    refreshFoods: () => mutateFoods(),
  };
};

export type SwipeGame = ReturnType<typeof useSwipeGame>;

export default useSwipeGame;
