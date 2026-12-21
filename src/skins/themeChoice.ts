import db from "@/offline/db";
import { CUSTOM_THEME_ID } from "./customTheme";

const LEGACY_CUSTOM = "blood";
// Keys keep the "calm" skin id so choices saved before 1.1.0 carry over.
const THEME_KEY = "keep:theme:calm";
const COLOR_KEY = "keep:theme:calm:color";

export const savedTheme = () => {
  const saved = db.loadValue<string>(THEME_KEY);
  return saved === LEGACY_CUSTOM ? CUSTOM_THEME_ID : saved;
};

export const saveTheme = (themeId: string) => db.saveValue(THEME_KEY, themeId);

export const savedColor = () => db.loadValue<string>(COLOR_KEY);

export const saveColor = (color: string) => db.saveValue(COLOR_KEY, color);
