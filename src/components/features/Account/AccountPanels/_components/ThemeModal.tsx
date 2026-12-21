import BottomPanel from "@/components/elements/BottomPanel";
import ColorPicker from "@/components/elements/ColorPicker";
import KilButton, { ButtonKindOverride } from "@/components/elements/KilButton";
import { ThemedText } from "@/components/elements/ThemedText";
import Title from "@/components/elements/Title";
import common from "@/i18n/common";
import Press from "@/components/elements/Press";
import { LockIcon } from "@/components/icons";
import useCustomTheme from "@/hooks/useCustomTheme";
import { getLang } from "@/i18n";
import { useSkin, useSkinStyles, useSkinSwitch } from "@/providers/SkinProvider";
import { findSkin } from "@/skins";
import type { LevelNumber, Skin } from "@/skins/types";
import withPressed from "@/utils/withPressed";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

const PREVIEW_EVERY_MS = 80;
const LEVELS: LevelNumber[] = [1, 2, 3, 4, 5];

type ThemeEntry = Skin["themes"][number];

const ThemeCard = ({
  theme,
  current,
  price,
  onPress,
}: {
  theme: ThemeEntry;
  current: boolean;
  price: string | null;
  onPress: () => void;
}) => {
  const skin = useSkin();
  const styles = useSkinStyles(createStyles);
  const gated = price !== null;
  const faded = gated && { opacity: skin.feedback.held.opacity };
  const look = findSkin(getLang(), theme.id, theme.color);
  const colors = look.colors;
  const caption = current ? common.themeCurrent : theme.custom ? common.themeCustomEdit : null;

  return (
    <Press
      accessibilityRole="radio"
      accessibilityState={{ selected: current }}
      accessibilityLabel={
        gated
          ? common.themeLocked.aria(theme.name, price)
          : `${theme.name}${current ? `, ${common.themeCurrent}` : ""}${theme.custom ? `, ${common.themeCustomEdit}` : ""}`
      }
      onPress={onPress}
      style={withPressed([
        styles.card,
        {
          borderColor: current ? skin.panel.title : skin.panel.line,
          borderWidth: current ? skin.shape.border + 1 : skin.shape.border,
        },
      ])}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.swatch, { backgroundColor: colors.ground, borderColor: skin.panel.line }, faded]}
      >
        <View style={styles.levels}>
          {LEVELS.map((level) => (
            <View key={level} style={[styles.level, { backgroundColor: colors.levels[level] }]} />
          ))}
        </View>
        <View
          style={[
            styles.pill,
            {
              backgroundColor: look.actions.primary.fill,
              borderColor: look.actions.primary.line,
              borderRadius: look.shape.radius,
            },
          ]}
        />
      </View>
      <View style={styles.text}>
        <ThemedText size={skin.type.lead} color={skin.panel.title} numberOfLines={1} style={faded}>
          {theme.name}
        </ThemedText>
        {gated ? (
          <View style={styles.tag}>
            <LockIcon color={skin.panel.ink} size={skin.type.caption + 2} />
            <ThemedText size={skin.type.caption} color={skin.panel.ink} numberOfLines={1}>
              {price}
            </ThemedText>
          </View>
        ) : caption && (
          <ThemedText size={skin.type.caption} color={skin.panel.ink} numberOfLines={1}>
            {caption}
          </ThemedText>
        )}
      </View>
    </Press>
  );
};

const ThemeModal = ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
  const { skin, setTheme, previewColor, setCustomColor } = useSkinSwitch();
  const customTheme = useCustomTheme();
  const styles = useSkinStyles(createStyles);
  const [editing, setEditing] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const picked = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopPreview = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  useEffect(() => stopPreview, []);

  const pick = (id: string) => {
    onClose();
    if (id !== skin.theme?.id) setTheme(id);
  };

  const edit = (color: string) => {
    picked.current = color;
    setEditing(color);
    previewColor(color);
  };

  const preview = (color: string) => {
    picked.current = color;
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      if (picked.current) previewColor(picked.current);
    }, PREVIEW_EVERY_MS);
  };

  const cancel = () => {
    stopPreview();
    setEditing(null);
    previewColor(null);
  };

  const apply = () => {
    stopPreview();
    if (picked.current) setCustomColor(picked.current);
    setEditing(null);
    onClose();
  };

  const close = () => {
    if (editing) cancel();
    setLocked(false);
    onClose();
  };

  return (
    <BottomPanel visible={visible} onClose={close} veil={!editing} dismissible>
      {editing ? (
        <>
          <View style={styles.head}>
            <Title size={skin.type.headline} lines={1} color={skin.panel.title}>
              {common.themeCustomTitle}
            </Title>
            <ThemedText size={skin.type.body} color={skin.panel.ink}>
              {common.themeCustomLine}
            </ThemedText>
          </View>
          <ColorPicker
            initial={editing}
            onChange={preview}
            hueLabel={common.themeHue}
            shadeLabel={common.themeShade}
          />
          <ButtonKindOverride.Provider value={null}>
            <View style={styles.choices}>
              <KilButton
                height={skin.size.button.md}
                fontSize={skin.type.lead}
                variant={skin.panel.secondary}
                label={skin.copy.common.cancel}
                onTouch={cancel}
                style={styles.choice}
              />
              <KilButton
                height={skin.size.button.md}
                fontSize={skin.type.lead}
                label={common.themeCustomApply}
                onTouch={apply}
                style={styles.choice}
              />
            </View>
          </ButtonKindOverride.Provider>
        </>
      ) : (
        <>
          <Title size={skin.type.headline} lines={1} color={skin.panel.title}>
            {common.theme}
          </Title>
          <View accessibilityRole="radiogroup" style={styles.list}>
            {skin.themes.map((theme) => {
              const gated = !!theme.custom && !customTheme.owned;
              return (
                <ThemeCard
                  key={theme.id}
                  theme={theme}
                  current={theme.id === skin.theme?.id}
                  price={gated ? (customTheme.price ?? "") : null}
                  onPress={() =>
                    gated ? setLocked(true) : theme.custom && theme.color ? edit(theme.color) : pick(theme.id)
                  }
                />
              );
            })}
          </View>
          {locked && (
            <ThemedText size={skin.type.body} color={skin.panel.ink} accessibilityLiveRegion="polite">
              {common.themeLocked.line(customTheme.price)}
            </ThemedText>
          )}
        </>
      )}
    </BottomPanel>
  );
};

const createStyles = (s: Skin) =>
  StyleSheet.create({
    head: { gap: s.spacing.tight },
    choices: { flexDirection: "row", flexWrap: "wrap", gap: s.spacing.small },
    choice: { alignSelf: "auto", flex: 1 },
    list: { gap: s.spacing.small },
    card: {
      alignItems: "center",
      borderRadius: s.shape.radius + s.spacing.tight,
      flexDirection: "row",
      gap: s.spacing.inline,
      padding: s.spacing.small,
    },
    swatch: {
      alignItems: "flex-end",
      borderRadius: s.shape.radius,
      borderWidth: s.shape.divider,
      flexDirection: "row",
      height: s.size.swatch * 2.5,
      justifyContent: "space-between",
      padding: s.spacing.small,
      width: "45%",
    },
    levels: { flexDirection: "row", gap: s.spacing.tight },
    level: { borderRadius: s.spacing.small, height: s.spacing.inline, width: s.spacing.inline },
    pill: { borderWidth: 1, height: s.spacing.inline + 2, width: s.size.swatch * 1.6 },
    text: { flex: 1, minWidth: 0 },
    tag: { alignItems: "center", flexDirection: "row", gap: s.spacing.tight },
  });

export default ThemeModal;
