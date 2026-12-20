import BottomPanel from "@/components/elements/BottomPanel";
import Press from "@/components/elements/Press";
import { NavArrowLeftIcon, NavArrowRightIcon } from "@/components/icons";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CText } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import Motion from "@/services/motion";
import withPressed from "@/utils/withPressed";
import { router } from "expo-router";
import { Children, Fragment, isValidElement, ReactNode, useState } from "react";
import { StyleSheet, TextInput, TextInputProps, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import P from "../text";

const AVATAR = 32;

export const Avatar = ({ name, size = AVATAR, ink = false }: { name: string | undefined; size?: number; ink?: boolean }) => {
  const C = useCalmColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: ink ? C.fill : C.tint,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <CText weight="semibold" size={Math.round(size * 0.42)} color={ink ? C.onFill : C.text}>
        {(name ?? "?").trim().charAt(0).toUpperCase() || "?"}
      </CText>
    </View>
  );
};

export const Header = ({
  title,
  line,
  right,
  onBack,
}: {
  title: string;
  line?: string;
  right?: ReactNode;
  onBack?: () => void;
}) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + skin.spacing.small }]}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={P.create.back}
        hitSlop={skin.spacing.small}
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/special-lists")))}
        style={withPressed(styles.back)}
      >
        <NavArrowLeftIcon size={24} color={C.text} strokeWidth={1.8} />
      </Press>
      <View style={styles.headerText}>
        <CText weight="medium" size={skin.type.lead} numberOfLines={1} accessibilityRole="header">
          {title}
        </CText>
        {!!line && (
          <CText size={skin.type.label} color={C.textSoft} numberOfLines={1}>
            {line}
          </CText>
        )}
      </View>
      {right}
    </View>
  );
};

export const IconPress = ({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) => {
  const skin = useSkin();
  const styles = useSkinStyles(createStyles);
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} hitSlop={skin.spacing.tight} onPress={onPress} style={withPressed(styles.icon)}>
      {children}
    </Press>
  );
};

export const Moving = ({ children }: { children: ReactNode }) => (
  <Animated.View entering={Motion.show} exiting={Motion.hide} layout={Motion.move}>
    {children}
  </Animated.View>
);

export const Row = ({
  label,
  detail,
  onPress,
  danger = false,
  chevron = true,
  left,
  right,
}: {
  label: string;
  detail?: string;
  onPress?: () => void;
  danger?: boolean;
  chevron?: boolean;
  left?: ReactNode;
  right?: ReactNode;
}) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  return (
    <Moving>
      <Press
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={detail ? `${label}. ${detail}` : label}
        disabled={!onPress}
        onPress={onPress}
        style={withPressed(styles.row)}
      >
        {left}
        <View style={styles.rowText}>
          <CText size={skin.type.body} color={danger ? C.danger : C.text} numberOfLines={1}>
            {label}
          </CText>
          {!!detail && (
            <CText size={skin.type.label} color={C.textSoft} numberOfLines={1}>
              {detail}
            </CText>
          )}
        </View>
        {right}
        {chevron && onPress && !danger && <NavArrowRightIcon size={18} color={C.textFaint} strokeWidth={2} />}
      </Press>
    </Moving>
  );
};

export const Chip = ({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={withPressed([styles.chip, on && { backgroundColor: C.fill, borderColor: C.fill }])}
    >
      <CText size={skin.type.label + 1} weight="medium" color={on ? C.onFill : C.text}>
        {label}
      </CText>
    </Press>
  );
};

export const Chips = ({ children }: { children: ReactNode }) => {
  const styles = useSkinStyles(createStyles);
  return <View style={styles.chips}>{children}</View>;
};

export const Label = ({ children }: { children: ReactNode }) => {
  const skin = useSkin();
  const C = useCalmColors();
  return (
    <CText size={skin.type.label} color={C.textSoft}>
      {children}
    </CText>
  );
};

export const Title = ({ children }: { children: ReactNode }) => {
  const skin = useSkin();
  return (
    <CText weight="medium" size={skin.type.headline} accessibilityRole="header">
      {children}
    </CText>
  );
};

export const Field = ({ label, ...props }: TextInputProps & { label: string }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.textFaint}
        style={[styles.input, { fontFamily: skin.fonts.body!.regular, color: C.text }]}
        {...props}
      />
    </View>
  );
};

export const Card = ({ children, onPress, label }: { children: ReactNode; onPress?: () => void; label?: string }) => {
  const styles = useSkinStyles(createStyles);
  return (
    <Moving>
      {onPress ? (
        <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={withPressed(styles.card)}>
          {children}
        </Press>
      ) : (
        <View style={styles.card}>{children}</View>
      )}
    </Moving>
  );
};

export const Stat = ({ value, label }: { value: string; label: string }) => {
  const skin = useSkin();
  const C = useCalmColors();
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <CText weight="medium" size={skin.type.lead} numberOfLines={1}>
        {value}
      </CText>
      <CText size={skin.type.caption} color={C.textSoft} numberOfLines={1}>
        {label}
      </CText>
    </View>
  );
};

const flat = (children: ReactNode): ReactNode[] =>
  Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment ? flat(child.props.children) : [child],
  );

export const Actions = ({ children }: { children: ReactNode }) => {
  const styles = useSkinStyles(createStyles);
  return (
    <View style={styles.actions}>
      {flat(children).map((child, index) => (
        <View key={index} style={styles.action}>
          {child}
        </View>
      ))}
    </View>
  );
};

export const Sheet = ({
  visible,
  onClose,
  actions,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  actions?: ReactNode;
  children: ReactNode;
}) => (
  <BottomPanel visible={visible} onClose={onClose} dismissible footer={actions ? <Actions>{actions}</Actions> : undefined}>
    {children}
  </BottomPanel>
);

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "⌫"];
const MAX_DIGITS = 7;

export const centsOf = (typed: string) => {
  const [whole = "0", fraction = ""] = typed.split(",");
  return Number(whole || 0) * 100 + Number((fraction + "00").slice(0, 2));
};

export const typedOf = (cents: number | null | undefined) => {
  if (!cents) return "";
  const whole = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest ? `${whole},${String(rest).padStart(2, "0")}` : String(whole);
};

export const useKeypad = (start: number | null | undefined) => {
  const [typed, setTyped] = useState(typedOf(start));
  const press = (key: string) =>
    setTyped((current) => {
      if (key === "⌫") return current.slice(0, -1);
      if (key === ",") return current.includes(",") ? current : `${current || "0"},`;
      const [whole = "", fraction] = current.split(",");
      if (fraction !== undefined) return fraction.length >= 2 ? current : current + key;
      if (whole.length >= MAX_DIGITS) return current;
      return whole === "0" ? key : current + key;
    });
  return { typed, cents: centsOf(typed), press, set: setTyped };
};

export const Keypad = ({ onKey }: { onKey: (key: string) => void }) => {
  const skin = useSkin();
  const styles = useSkinStyles(createStyles);
  return (
    <View style={styles.keypad}>
      {KEYS.map((key) => (
        <Press key={key} accessibilityRole="button" accessibilityLabel={key} onPress={() => onKey(key)} style={withPressed(styles.key)}>
          <CText weight="medium" size={skin.type.lead + 2}>
            {key}
          </CText>
        </Press>
      ))}
    </View>
  );
};

export const BigAmount = ({ value, struck }: { value: string; struck?: string }) => {
  const skin = useSkin();
  const C = useCalmColors();
  return (
    <View style={{ alignItems: "center", gap: skin.spacing.tight }}>
      {!!struck && (
        <CText size={skin.type.body} color={C.textSoft} style={{ textDecorationLine: "line-through" }}>
          {struck}
        </CText>
      )}
      <CText weight="medium" size={skin.type.display.md}>
        {value}
      </CText>
    </View>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    header: {
      alignItems: "center",
      backgroundColor: C.ground,
      flexDirection: "row",
      gap: s.spacing.small,
      paddingBottom: s.spacing.small,
      paddingHorizontal: s.spacing.inline,
    },
    back: { alignItems: "center", height: s.size.button.xs, justifyContent: "center", width: s.size.button.xs - 8 },
    headerText: { flex: 1, minWidth: 0 },
    icon: { alignItems: "center", height: s.size.button.xs, justifyContent: "center", width: s.size.button.xs },
    row: {
      alignItems: "center",
      borderBottomColor: C.line,
      borderBottomWidth: s.shape.divider,
      flexDirection: "row",
      gap: s.spacing.inline,
      minHeight: s.size.row.list - 4,
      paddingVertical: s.spacing.small,
    },
    rowText: { flex: 1, minWidth: 0 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: s.spacing.small },
    chip: {
      borderColor: C.fieldLine,
      borderRadius: 20,
      borderWidth: s.shape.border,
      paddingHorizontal: s.spacing.stack - 2,
      paddingVertical: s.spacing.small,
    },
    field: { gap: s.spacing.tight },
    input: {
      backgroundColor: C.card,
      borderColor: C.fieldLine,
      borderRadius: s.shape.radius - 2,
      borderWidth: s.shape.fieldBorder,
      fontSize: s.type.body,
      height: s.size.button.md,
      paddingHorizontal: s.spacing.inline + 2,
    },
    card: {
      backgroundColor: C.card,
      borderColor: C.line,
      borderRadius: s.shape.radius + 2,
      borderWidth: s.shape.border,
      gap: s.spacing.small,
      padding: s.spacing.stack,
    },
    actions: {
      alignItems: "center",
      flexDirection: "row",
      gap: 10,
      justifyContent: "center",
      paddingTop: s.spacing.small,
    },
    action: { flexShrink: 1, minWidth: 0 },
    keypad: { flexDirection: "row", flexWrap: "wrap", rowGap: s.spacing.tight },
    key: { alignItems: "center", height: s.size.button.md, justifyContent: "center", width: "33.33%" },
  });
