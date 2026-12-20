import Press from "@/components/elements/Press";
import useHomeLinks from "@/hooks/screens/useHomeLinks";
import common from "@/i18n/common";
import { useAccountGate } from "@/providers/AccountGateProvider";
import { router } from "expo-router";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import type { Skin } from "@/skins/types";
import type { ReactNode } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { MailIcon } from "@/components/icons";
import Svg, { Circle, Path } from "react-native-svg";

const SIZE = 46;
const ICON = 23;

const GEAR =
  "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z";
const LIST = "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01";
const PLUS = "M12 5v14M5 12h14";
const BUBBLE = "M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 20.5l1.4-5.3A8.5 8.5 0 1 1 21 11.5z";
const SHIELD = "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z";

export type HomeShortcut = {
  label: string;
  open: () => void;
  icon: (color: string) => ReactNode;
};

const drawIcon = (path: string, dot: boolean, color: string) => (
  <Svg
    width={ICON}
    height={ICON}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d={path} />
    {dot && <Circle cx={12} cy={12} r={3} />}
  </Svg>
);

const drawn =
  (path: string, dot = false) =>
  (color: string) =>
    drawIcon(path, dot, color);

export const useHomeShortcuts = ({
  withNotice = false,
  onAdd,
}: { withNotice?: boolean; onAdd?: () => void } = {}): HomeShortcut[] => {
  const skin = useSkin();
  const links = useHomeLinks();
  const notice = withNotice && !links.isGuest ? links.notice : null;
  const { requireAccount } = useAccountGate();

  return [
    ...(notice
      ? [
          {
            label: notice.label,
            open: notice.open,
            icon: (color: string) => (
              <MailIcon size={ICON} color={color} strokeWidth={1.8} />
            ),
          },
        ]
      : []),
    { label: common.shop.add, open: onAdd ?? links.openAdd, icon: drawn(PLUS) },
    {
      label: skin.copy.tabs.inventory,
      open: links.openInventory,
      icon: drawn(LIST),
    },
    {
      label: common.home.specialLists,
      open: () => (links.isGuest ? requireAccount("specialLists") : router.push("/special-lists")),
      icon: drawn(BUBBLE),
    },
    {
      label: skin.copy.tabs.account,
      open: links.openAccount,
      icon: drawn(GEAR, true),
    },
    ...(links.isAdmin
      ? [{ label: common.home.admin, open: links.openAdmin, icon: drawn(SHIELD) }]
      : []),
  ];
};

const HomeShortcuts = ({
  ink,
  fill,
  style,
  withNotice = false,
}: {
  ink?: string;
  fill?: string;
  style?: StyleProp<ViewStyle>;
  withNotice?: boolean;
}) => {
  const skin = useSkin();
  const styles = useSkinStyles(createStyles);
  const items = useHomeShortcuts({ withNotice });
  const color = ink ?? skin.colors.onGround;

  return (
    <View style={[styles.row, style]}>
      {items.map((item) => (
        <Press
          key={item.label}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          hitSlop={4}
          onPress={item.open}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: fill ?? skin.colors.raised,
              opacity: pressed ? skin.shape.pressedOpacity : 1,
            },
          ]}
        >
          {item.icon(color)}
        </Press>
      ))}
    </View>
  );
};

const createStyles = (s: Skin) =>
  StyleSheet.create({
    row: { flexDirection: "row", gap: s.spacing.small },
    button: {
      alignItems: "center",
      borderRadius: SIZE / 2,
      height: SIZE,
      justifyContent: "center",
      width: SIZE,
    },
  });

export default HomeShortcuts;
