import HomeShortcuts from "@/components/features/Home/HomeShortcuts";
import useBuyRange from "@/hooks/screens/useBuyRange";
import SyncNote from "@/components/elements/SyncNote";
import type { Skin } from "@/skins/types";
import HomeLinksBlock from "@/components/features/Home/HomeLinksBlock";
import Title from "@/components/elements/Title";
import PullToRefresh from "@/components/gestures/PullToRefresh";
import { ThemedText } from "@/components/elements/ThemedText";
import useStatusBarStyle from "@/hooks/useStatusBarStyle";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { levelOf, THRESHOLDS } from "@/utils/scoreUtils";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DashboardType } from "@/components/features/Home/types";
import { useInvitations } from "@/special-lists/hooks";
import SpecialListInvitation from "./SpecialListInvitation";

export const stripeHeights = (
  counts: number[],
  available: number,
  minStripe: number,
) => {
  const floor = Math.min(minStripe, available / counts.length);
  const extra = Math.max(0, available - floor * counts.length);
  const total = counts.reduce((sum, count) => sum + count, 0);

  return counts.map(
    (count) =>
      floor + (total ? (extra * count) / total : extra / counts.length),
  );
};

const Dashboard = ({
  dashboard,
  onRefresh,
}: {
  dashboard: DashboardType;
  onRefresh: () => unknown;
}) => {
  const skin = useSkin();
  const styles = useSkinStyles(createStyles);
  const copy = skin.copy.home;
  const insets = useSafeAreaInsets();
  const [available, setAvailable] = useState(0);
  useStatusBarStyle(skin.statusBarOnGround);
  const range = useBuyRange();
  const invitation = useInvitations()[0];

  const { foods, shopLists, swipes } = dashboard;
  const counts = THRESHOLDS.map((threshold) => foods.scoreSummary[threshold]);
  const heights = stripeHeights(counts, available, skin.size.row.stripe);

  return (
    <PullToRefresh onRefresh={onRefresh}>
      <View style={[styles.root, { backgroundColor: skin.colors.ground }]}>
        <View style={[styles.header, { paddingTop: insets.top + skin.spacing.top }]}>
          <HomeShortcuts style={styles.shortcuts} />
          {invitation ? (
            <SpecialListInvitation specialList={invitation} />
          ) : (
            <Title size={skin.type.display.md} lines={2} color={skin.colors.accent}>
              {copy.headline(range.low, range.high)}
            </Title>
          )}
        </View>

        <View
          style={styles.levels}
          onLayout={(event) => setAvailable(event.nativeEvent.layout.height)}
        >
          {available > 0 &&
            THRESHOLDS.map((threshold, index) => {
              const level = levelOf(threshold);
              const label = skin.copy.levels[level];
              const count = counts[index]!;

              return (
                <View
                  key={threshold}
                  accessible
                  accessibilityLabel={`${label}: ${count}`}
                  style={[
                    styles.level,
                    {
                      backgroundColor: skin.colors.levels[level],
                      height: heights[index],
                    },
                  ]}
                >
                  <ThemedText size={skin.type.lead} color={skin.colors.onLevel}>
                    {label}
                  </ThemedText>
                  <ThemedText size={skin.type.headline} color={skin.colors.onLevel}>
                    {String(count)}
                  </ThemedText>
                </View>
              );
            })}
        </View>

        <HomeLinksBlock style={styles.cta} />
        <ThemedText size={skin.type.label} color={skin.colors.onGround} style={styles.tally}>
          {copy.tally(foods.total, shopLists.total, swipes.total)}
        </ThemedText>
        <SyncNote />
      </View>
    </PullToRefresh>
  );
};

const createStyles = (s: Skin) =>
  StyleSheet.create({
    shortcuts: { alignSelf: "flex-end" },
    root: {
      flex: 1,
    },
    header: {
      paddingBottom: s.spacing.section,
      paddingHorizontal: s.spacing.gutter,
    },
    levels: {
      flex: 1,
      minHeight: 0,
      overflow: "hidden",
    },
    level: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      overflow: "hidden",
      paddingHorizontal: s.spacing.gutter,
    },
    cta: {
      marginBottom: s.spacing.inline,
      marginHorizontal: s.spacing.dock,
      marginTop: s.spacing.inline,
    },
    tally: {
      paddingBottom: s.spacing.section,
      paddingHorizontal: s.spacing.gutter,
      textAlign: "center",
    },
  });

export default Dashboard;
