import Press from "@/components/elements/Press";
import { ThemedText } from "@/components/elements/ThemedText";
import { LockIcon } from "@/components/icons";
import common from "@/i18n/common";
import useTickets from "@/providers/TicketsProvider";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import type { Skin } from "@/skins/types";
import withPressed from "@/utils/withPressed";
import { type Href, router } from "expo-router";
import { StyleSheet, View } from "react-native";

export const usePremium = () => useTickets().counter?.premium === true;

export const openPremium = () => router.navigate("/premium" as Href);

export const usePremiumFade = () => ({ opacity: useSkin().feedback.held.opacity });

export const PremiumTag = () => {
  const skin = useSkin();
  const styles = useSkinStyles(createStyles);
  const color = skin.colors.premium;
  return (
    <View style={styles.tag}>
      <LockIcon color={color} size={skin.type.caption + 2} />
      <ThemedText size={skin.type.caption} color={color} numberOfLines={1}>
        {common.premium.tag}
      </ThemedText>
    </View>
  );
};

const PremiumLock = ({ feature, onOpen }: { feature: string; onOpen?: () => void }) => {
  const skin = useSkin();
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={common.premium.lockAria(feature)}
      hitSlop={skin.spacing.small}
      onPress={() => {
        onOpen?.();
        openPremium();
      }}
      style={withPressed({})}
    >
      <PremiumTag />
    </Press>
  );
};

const createStyles = (s: Skin) =>
  StyleSheet.create({
    tag: { alignItems: "center", flexDirection: "row", gap: s.spacing.tight },
  });

export default PremiumLock;
