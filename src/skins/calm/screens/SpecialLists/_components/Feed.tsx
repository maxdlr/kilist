import Press from "@/components/elements/Press";
import { buildFeed, localDay, type FeedEntry } from "@/special-lists/feed";
import { memberOf } from "@/special-lists/selectors";
import type { SpecialList, SpecialListEvent } from "@/special-lists/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CText } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import Motion from "@/services/motion";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import P from "../text";
import { eventText, type Segment } from "./eventText";
import { Avatar } from "./ui";

const Segments = ({ specialList, segments, ink, size }: { specialList: SpecialList; segments: Segment[]; ink: string; size: number }) => {
  const skin = useSkin();
  return (
    <Text style={{ color: ink, fontFamily: skin.fonts.body!.regular, fontSize: size, lineHeight: Math.round(size * 1.38) }}>
      {segments.map((segment, index) => {
        const link = segment.item !== undefined || segment.person !== undefined;
        const open = () =>
          segment.item !== undefined
            ? router.push(`/special-lists/${specialList.id}/item/${segment.item}`)
            : router.push(`/special-lists/${specialList.id}/person/${segment.person}`);
        return (
          <Text
            key={index}
            onPress={link ? open : undefined}
            accessibilityRole={link ? "link" : undefined}
            style={[
              link && { textDecorationLine: segment.strike ? "underline line-through" : "underline" },
              !link && segment.strike && { textDecorationLine: "line-through" },
              (segment.strong || link) && { fontFamily: skin.fonts.body!.medium },
            ]}
          >
            {segment.text}
          </Text>
        );
      })}
    </Text>
  );
};

const Line = ({ specialList, event }: { specialList: SpecialList; event: SpecialListEvent }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const text = eventText(specialList, event);
  return (
    <View style={styles.line}>
      <Segments specialList={specialList} segments={text.main} ink={C.textSoft} size={skin.type.label} />
      {text.sub.length > 0 && (
        <CText size={skin.type.caption} color={C.textFaint} style={styles.center}>
          {text.sub.join(" · ")}
        </CText>
      )}
    </View>
  );
};

const Bubble = ({
  specialList,
  entry,
  onUndo,
}: {
  specialList: SpecialList;
  entry: Extract<FeedEntry, { type: "bubble" }>;
  onUndo?: () => void;
}) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const text = eventText(specialList, entry.event, entry.group);
  const actor = memberOf(specialList, entry.event.actorId);
  const openGroup = entry.group.length > 1 ? () => router.push(`/special-lists/${specialList.id}/person/${entry.event.actorId}`) : undefined;
  const ink = entry.mine ? C.onFill : C.text;
  return (
    <View style={[styles.bubbleRow, entry.mine && styles.mineRow]}>
      {!entry.mine && (
        <Press onPress={() => router.push(`/special-lists/${specialList.id}/person/${entry.event.actorId}`)} accessibilityRole="link" accessibilityLabel={actor?.name}>
          <Avatar name={actor?.name} />
        </Press>
      )}
      <View style={[styles.bubble, entry.mine ? { backgroundColor: C.fill } : { backgroundColor: C.card, borderColor: C.line, borderWidth: skin.shape.border }]}>
        <Text onPress={openGroup}>
          <Segments specialList={specialList} segments={text.main} ink={ink} size={skin.type.body} />
        </Text>
        <View style={styles.subRow}>
          <CText size={skin.type.caption} color={entry.mine ? C.onFill : C.textSoft} style={[styles.time, entry.mine && { opacity: 0.7 }]}>
            {text.sub.join(" · ")}
          </CText>
          {onUndo && <CButton small variant="text" tone="ink" label={P.feed.undo} onPress={onUndo} />}
        </View>
      </View>
    </View>
  );
};

export const FeedList = ({
  specialList,
  events,
  undoEventId,
  onUndo,
}: {
  specialList: SpecialList;
  events?: SpecialListEvent[];
  undoEventId?: number | null;
  onUndo?: () => void;
}) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const entries = buildFeed(specialList, events);
  const now = new Date();
  const today = localDay(now);
  const yesterday = localDay(new Date(now.getTime() - 86400000));
  return (
    <View style={styles.feed}>
      {entries.map((entry) => (
        <Animated.View key={entry.key} entering={Motion.show} exiting={Motion.hide} layout={Motion.move}>
          {entry.type === "day" && (
            <CText size={skin.type.caption} weight="medium" color={C.textSoft} style={styles.center}>
              {P.dayHeader(entry.at, today, yesterday)}
            </CText>
          )}
          {entry.type === "unread" && (
            <CText size={skin.type.caption} color={C.textSoft} style={styles.center}>
              {`— ${P.feed.newSince(entry.count)} —`}
            </CText>
          )}
          {entry.type === "line" && <Line specialList={specialList} event={entry.event} />}
          {entry.type === "bubble" && (
            <Bubble specialList={specialList} entry={entry} onUndo={entry.group.some((event) => event.id === undoEventId) ? onUndo : undefined} />
          )}
        </Animated.View>
      ))}
    </View>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    feed: { gap: s.spacing.inline },
    center: { textAlign: "center" },
    line: { alignItems: "center", gap: 2, paddingHorizontal: s.spacing.section },
    bubbleRow: { alignItems: "flex-end", flexDirection: "row", gap: s.spacing.small, paddingRight: s.spacing.page },
    mineRow: { justifyContent: "flex-end", paddingLeft: s.spacing.page, paddingRight: 0 },
    bubble: {
      borderRadius: s.shape.radius + 4,
      flexShrink: 1,
      gap: 2,
      paddingHorizontal: s.spacing.inline + 2,
      paddingVertical: s.spacing.small + 2,
    },
    subRow: { alignItems: "center", flexDirection: "row", gap: s.spacing.small },
    time: { flexShrink: 1 },
    divider: { backgroundColor: C.line, height: s.shape.divider },
  });
