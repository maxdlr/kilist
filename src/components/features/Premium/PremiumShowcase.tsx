import { ThemedText } from "@/components/elements/ThemedText";
import Title from "@/components/elements/Title";
import { CheckIcon } from "@/components/icons";
import common from "@/i18n/common";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { useSceneInset } from "@/providers/TabBarProvider";
import type { Skin } from "@/skins/types";
import { ScrollView, StyleSheet, View } from "react-native";
import { PremiumTag } from "./PremiumLock";

const PremiumShowcase = () => {
  const skin = useSkin();
  const styles = useSkinStyles(createStyles);
  const sceneInset = useSceneInset();
  const T = common.premium;

  return (
    <ScrollView
      style={{ backgroundColor: skin.colors.ground }}
      contentContainerStyle={[styles.content, { paddingBottom: skin.spacing.section + sceneInset }]}
    >
      <View style={styles.head}>
        <PremiumTag />
        <Title size={skin.type.title} lines={2} color={skin.colors.onGround}>
          {T.title}
        </Title>
        <ThemedText size={skin.type.label} color={skin.colors.onGround}>
          {T.line}
        </ThemedText>
      </View>
      <View
        style={[
          styles.card,
          {
            backgroundColor: skin.colors.paper,
            borderColor: skin.colors.fieldLine ?? skin.colors.muted,
            borderRadius: skin.shape.radius + skin.spacing.tight,
            borderWidth: skin.shape.border,
          },
        ]}
      >
        {T.perks.map((perk) => (
          <View key={perk} style={styles.perk}>
            <CheckIcon size={skin.size.icon.action - 4} color={skin.colors.onPaper} strokeWidth={2} />
            <ThemedText size={skin.type.body} color={skin.colors.onPaper} style={styles.perkText}>
              {perk}
            </ThemedText>
          </View>
        ))}
      </View>
      <ThemedText size={skin.type.caption} color={skin.colors.onGround}>
        {T.soon}
      </ThemedText>
    </ScrollView>
  );
};

const createStyles = (s: Skin) =>
  StyleSheet.create({
    content: {
      gap: s.spacing.stack,
      paddingHorizontal: s.spacing.gutter,
      paddingTop: s.spacing.stack,
    },
    head: { gap: s.spacing.tight },
    card: { gap: s.spacing.inline, padding: s.spacing.inline },
    perk: { alignItems: "center", flexDirection: "row", gap: s.spacing.small },
    perkText: { flex: 1, minWidth: 0 },
  });

export default PremiumShowcase;
