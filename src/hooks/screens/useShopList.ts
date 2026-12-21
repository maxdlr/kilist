import { getLang } from "@/i18n";
import common from "@/i18n/common";
import { groupSmallAisles } from "@/offline/aisleGroups";
import { aisleList, aisleName, aisleOf } from "@/offline/foodNames";
import { useReportFeedback } from "@/providers/FeedbackStore";
import axios from "@/services/axios";
import { isQuietError } from "@/services/fetcher";
import { FoodType, ListType } from "@/types/model";
import { problemOf } from "@/utils/problem";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import useSWR from "swr";

export const NEEDED_FOODS_URL = "foods/needed";

export const isNeededFoodsKey = (key: unknown) =>
  typeof key === "object" && key !== null && (key as { url?: string }).url === NEEDED_FOODS_URL;

export const OTHER_AISLE = "other";

export type ShopSection = { id: string; label: string; foods: FoodType[] };

export const shopSections = (foods: FoodType[], otherLabel: string): ShopSection[] => {
  const lang = getLang();
  const byAisle = new Map<string, FoodType[]>();
  for (const food of foods) {
    const aisle = aisleOf(food) ?? OTHER_AISLE;
    byAisle.set(aisle, [...(byAisle.get(aisle) ?? []), food]);
  }
  const known = aisleList().filter((aisle) => byAisle.has(aisle.id));
  const rest = [...byAisle.keys()].filter((id) => !known.some((aisle) => aisle.id === id));
  return groupSmallAisles(
    [
      ...known.map((aisle) => ({ id: aisle.id, label: aisleName(aisle, lang), foods: byAisle.get(aisle.id)! })),
      ...(rest.length > 0
        ? [{ id: OTHER_AISLE, label: otherLabel, foods: rest.flatMap((id) => byAisle.get(id)!) }]
        : []),
    ],
    common.aisleFamilies,
  );
};

const useShopList = () => {
  const report = useReportFeedback();
  const [selected, setSelected] = useState<number[]>([]);
  const [adding, setAdding] = useState(false);
  const { panel: requestedPanel } = useLocalSearchParams<{ panel?: string }>();
  const [handledPanel, setHandledPanel] = useState<string | undefined>();

  if (requestedPanel !== handledPanel) {
    setHandledPanel(requestedPanel);
    if (requestedPanel === "add") setAdding(true);
  }

  useEffect(() => {
    if (requestedPanel) router.setParams({ panel: undefined });
  }, [requestedPanel]);

  const { data, error, mutate } = useSWR<FoodType[]>(
    { url: NEEDED_FOODS_URL },
    {
      onSuccess: () => report("list", null),
      onError: (err) =>
        !isQuietError(err) &&
        report("list", {
          tone: "error",
          title: common.feedback.load.list,
          body: err?.message || common.feedback.loadLine,
          action: { label: common.feedback.retry, onPress: () => mutate() },
        }),
    },
  );
  const { data: mainList } = useSWR<ListType>({ url: "lists/read?main=true" });
  const foods = data ?? [];
  const refresh = useCallback(async () => {
    await mutate();
  }, [mutate]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const failSave = (failure: unknown, retry: () => void) =>
    report("list", {
      tone: "error",
      title: common.feedback.saveFailed,
      body: problemOf(failure).message,
      action: { label: common.feedback.retry, onPress: retry },
    });

  const rename = async (foodId: number, name: string) => {
    const next = name.trim();
    if (!next || next === foods.find((food) => food.id === foodId)?.name) return;
    try {
      await axios.put(`foods/edit/${foodId}`, { name: next });
      report("list", null);
    } catch (failure) {
      failSave(failure, () => rename(foodId, next));
    }
    refresh();
  };

  const removeFoods = async (ids: number[]) => {
    if (!mainList?.id || ids.length === 0) return;
    try {
      await axios.put(`lists/${mainList.id}/remove-foods`, { foodIds: ids });
      report("list", null);
    } catch (failure) {
      failSave(failure, () => removeFoods(ids));
    }
    refresh();
  };

  return {
    foods,
    isLoading: data === undefined && !error,
    refresh,
    rename,
    selected,
    toggleSelect: (food: FoodType) =>
      setSelected((ids) => (ids.includes(food.id) ? ids.filter((id) => id !== food.id) : [...ids, food.id])),
    clearSelection: () => setSelected([]),
    removeSelected: () => {
      const ids = selected;
      setSelected([]);
      return removeFoods(ids);
    },
    adding,
    openAdd: () => setAdding(true),
    closeAdd: () => setAdding(false),
  };
};

export type ShopList = ReturnType<typeof useShopList>;

export default useShopList;
