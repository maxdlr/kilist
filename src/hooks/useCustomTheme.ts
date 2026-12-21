import { getLang } from "@/i18n";
import { getCatalog } from "@/offline/catalog";
import { getState, subscribeStore } from "@/offline/store";
import { useSyncExternalStore } from "react";

const customThemeUnlock = () => getCatalog()?.unlocks?.find((unlock) => unlock.feature === "customTheme");

const ownsCustomTheme = () => {
  const id = customThemeUnlock()?.id;
  return Boolean(id && getState()?.unlocks.includes(id));
};

const formatPrice = ({ price, currency }: { price: number; currency: string }) =>
  new Intl.NumberFormat(getLang(), { style: "currency", currency }).format(price / 100);

const useCustomTheme = () => {
  const owned = useSyncExternalStore(subscribeStore, ownsCustomTheme, ownsCustomTheme);
  const unlock = customThemeUnlock();
  return { owned, price: unlock ? formatPrice(unlock) : null };
};

export default useCustomTheme;
