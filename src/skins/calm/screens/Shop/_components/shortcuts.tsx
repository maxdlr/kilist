import { MailIcon } from "@/components/icons";
import common from "@/i18n/common";
import useAuth from "@/providers/AuthProvider";
import { useSkin } from "@/providers/SkinProvider";
import { router } from "expo-router";
import type { ReactNode } from "react";
import Svg, { Circle, Path } from "react-native-svg";

const ICON = 23;

const GEAR =
  "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z";
const LIST = "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01";
const PLUS = "M12 5v14M5 12h14";
const SHIELD = "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z";

export type Shortcut = {
  label: string;
  open: () => void;
  icon: (color: string) => ReactNode;
};

const drawn = (path: string, dot = false) => {
  const DrawnIcon = (color: string) => (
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
  return DrawnIcon;
};

export const useShortcuts = ({ onAdd }: { onAdd: () => void }): Shortcut[] => {
  const skin = useSkin();
  const { user, isGuest } = useAuth();
  const needsEmailCode = !isGuest && !!user && !user.emailConfirmedAt;

  return [
    ...(needsEmailCode
      ? [
          {
            label: common.home.confirmEmail,
            open: () => router.navigate("/account?panel=emailCode"),
            icon: (color: string) => (
              <MailIcon size={ICON} color={color} strokeWidth={1.8} />
            ),
          },
        ]
      : []),
    { label: common.shop.add, open: onAdd, icon: drawn(PLUS) },
    {
      label: skin.copy.tabs.inventory,
      open: () => router.navigate("/inventory"),
      icon: drawn(LIST),
    },
    {
      label: skin.copy.tabs.account,
      open: () => router.navigate("/account"),
      icon: drawn(GEAR, true),
    },
    ...(user?.type === "admin"
      ? [
          {
            label: common.home.admin,
            open: () => router.navigate("/admin"),
            icon: drawn(SHIELD),
          },
        ]
      : []),
  ];
};
