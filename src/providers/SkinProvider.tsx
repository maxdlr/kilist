import useCustomTheme from "@/hooks/useCustomTheme";
import { findSkin, Skin } from "@/skins";
import { CUSTOM_THEME_ID } from "@/skins/customTheme";
import { savedColor, saveColor, savedTheme, saveTheme } from "@/skins/themeChoice";
import { useLanguage } from "./LanguageProvider";
import React, { createContext, ReactNode, useCallback, useMemo, useState } from "react";

type SkinContextType = {
  skin: Skin;
  setTheme: (id: string) => void;
  previewColor: (color: string | null) => void;
  setCustomColor: (color: string) => void;
};

const SkinContext = createContext<SkinContextType>({
  skin: findSkin(),
  setTheme: () => {},
  previewColor: () => {},
  setCustomColor: () => {},
});

export const SkinProvider = ({ children }: { children: ReactNode }) => {
  const { lang } = useLanguage();
  const { owned: customOwned } = useCustomTheme();
  const [picked, setPicked] = useState(savedTheme);
  const [color, setColor] = useState(savedColor);
  const [preview, setPreview] = useState<string | null>(null);

  const themeId = preview ? CUSTOM_THEME_ID : picked === CUSTOM_THEME_ID && !customOwned ? null : picked;
  const skin = findSkin(lang, themeId, preview ?? color);

  const setTheme = useCallback((id: string) => {
    saveTheme(id);
    setPicked(id);
  }, []);

  const setCustomColor = useCallback((next: string) => {
    saveColor(next);
    saveTheme(CUSTOM_THEME_ID);
    setColor(next);
    setPicked(CUSTOM_THEME_ID);
    setPreview(null);
  }, []);

  const value = useMemo(
    () => ({ skin, setTheme, previewColor: setPreview, setCustomColor }),
    [skin, setTheme, setCustomColor],
  );

  return <SkinContext.Provider value={value}>{children}</SkinContext.Provider>;
};

export const PanelSkin = ({ children }: { children: ReactNode }) => {
  const parent = React.useContext(SkinContext);
  const value = useMemo(
    () => (parent.skin.onPanel ? { ...parent, skin: parent.skin.onPanel } : parent),
    [parent],
  );

  return <SkinContext.Provider value={value}>{children}</SkinContext.Provider>;
};

export const usePanelSkin = () => {
  const skin = React.useContext(SkinContext).skin;
  return skin.onPanel ?? skin;
};

export const useSkinSwitch = () => React.useContext(SkinContext);

export const useSkin = () => React.useContext(SkinContext).skin;

export const useSkinStyles = <T,>(factory: (skin: Skin) => T): T => {
  const skin = useSkin();
  return useMemo(() => factory(skin), [factory, skin]);
};
