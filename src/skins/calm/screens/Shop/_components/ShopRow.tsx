import type { ComponentRef, RefObject } from "react";
import { FeedbackRow } from "@/components/elements/Feedback";
import Press from "@/components/elements/Press";
import { CheckIcon, MoreHorizIcon, XmarkIcon } from "@/components/icons";
import common from "@/i18n/common";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import AnimationService from "@/services/animation";
import type { Skin } from "@/skins/types";
import { FoodType } from "@/types/model";
import withPressed from "@/utils/withPressed";
import { StyleSheet, TextInput, View } from "react-native";
import T from "@/skins/calm/text";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import { CText } from "@/skins/calm/components";

type Rename = {
  draft: string;
  anchor: RefObject<ComponentRef<typeof View> | null>;
  onDraft: (draft: string) => void;
  onCommit: () => void;
  onCancel: () => void;
};

export const ShopRow = ({
  food,
  selected,
  selecting,
  rename,
  error,
  onRetry,
  onSelect,
  onHold,
  onDetails,
}: {
  food: FoodType;
  selected: boolean;
  selecting: boolean;
  rename: Rename | null;
  error?: string | null;
  onRetry?: () => void;
  onSelect: () => void;
  onHold: () => void;
  onDetails: () => void;
}) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const quantity = food.quantity ?? null;

  return (
    <FeedbackRow error={error} retryLabel={common.feedback.rowRetry} onRetry={onRetry}>
      <View ref={rename?.anchor} style={styles.slot}>
        <Press
          accessibilityRole="button"
          accessibilityLabel={[food.name, quantity, food.note].filter(Boolean).join(", ")}
          accessibilityHint={T.shop.rowHint}
          accessibilityState={{ selected }}
          accessibilityActions={[
            { name: "activate", label: T.shop.select },
            { name: "longpress", label: T.shop.rename },
          ]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === "longpress") onHold();
            else onSelect();
          }}
          onPress={rename ? undefined : onSelect}
          onLongPress={rename ? undefined : onHold}
          style={rename ? [styles.row, styles.renaming] : withPressed([styles.row, selected && styles.selected])}
        >
          {selecting && (
            <View style={[styles.check, selected && styles.checkOn]}>
              {selected && <CheckIcon size={skin.type.caption} color={C.onFill} strokeWidth={3} />}
            </View>
          )}
          {rename ? (
            <TextInput
              autoFocus
              accessibilityLabel={T.shop.nameField}
              value={rename.draft}
              onChangeText={rename.onDraft}
              onSubmitEditing={rename.onCommit}
              onBlur={rename.onCommit}
              returnKeyType="done"
              selectionColor={C.positive}
              style={styles.edit}
            />
          ) : null}
          {rename && (
            <View style={styles.editActions}>
              <Press
                accessibilityRole="button"
                accessibilityLabel={T.shop.renameCancel}
                onPress={rename.onCancel}
                hitSlop={skin.spacing.tight}
                style={withPressed([styles.editButton, styles.editCancel])}
              >
                <XmarkIcon size={skin.type.body} color={C.text} strokeWidth={2} />
              </Press>
              <Press
                accessibilityRole="button"
                accessibilityLabel={T.shop.renameSave}
                onPress={rename.onCommit}
                hitSlop={skin.spacing.tight}
                style={withPressed([styles.editButton, styles.editSave])}
              >
                <CheckIcon size={skin.type.body} color={C.onFill} strokeWidth={2.4} />
              </Press>
            </View>
          )}
          {rename ? null : (
            <>
              <CText weight="medium" size={skin.type.body} numberOfLines={1} style={styles.name}>
                {food.name}
              </CText>
              <View style={styles.meta}>
                {quantity && (
                  <CText size={skin.type.label} color={C.textSoft} numberOfLines={1}>
                    {quantity}
                  </CText>
                )}
                {quantity && food.note && <View style={styles.bigDot} />}
                {food.note && (
                  <CText size={skin.type.label} color={C.textFaint} numberOfLines={1} style={styles.note}>
                    {food.note}
                  </CText>
                )}
              </View>
            </>
          )}
        </Press>
        {!rename && (
          <Press
            accessibilityRole="button"
            accessibilityLabel={T.shop.details}
            onPress={onDetails}
            hitSlop={skin.spacing.tight}
            style={withPressed(styles.more)}
          >
            <MoreHorizIcon size={skin.size.icon.action} color={C.textSoft} />
          </Press>
        )}
      </View>
    </FeedbackRow>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    slot: { borderBottomColor: C.shopList.row.divider, borderBottomWidth: s.shape.divider, overflow: "hidden" },
    row: {
      alignItems: "center",
      backgroundColor: C.shopList.row.fill,
      flexDirection: "row",
      gap: s.spacing.inline,
      minHeight: s.size.row.shop,
      paddingEnd: s.size.button.xs + s.spacing.tight,
      paddingStart: s.spacing.tight,
      transitionDuration: AnimationService.feedback.tint.duration,
      transitionProperty: ["backgroundColor"],
    },
    selected: { backgroundColor: C.shopList.row.selected },
    renaming: { paddingEnd: s.spacing.small },
    editActions: { flexDirection: "row", gap: s.spacing.small },
    editButton: {
      alignItems: "center",
      borderRadius: (s.size.button.xs - 10) / 2,
      borderWidth: s.shape.border,
      height: s.size.button.xs - 10,
      justifyContent: "center",
      width: s.size.button.xs - 10,
    },
    editCancel: { borderColor: C.fieldLine },
    editSave: { backgroundColor: C.fill, borderColor: C.fill },
    check: {
      alignItems: "center",
      borderColor: C.ring,
      borderRadius: s.size.icon.action,
      borderWidth: s.shape.border + 0.5,
      height: s.size.icon.action + 2,
      justifyContent: "center",
      width: s.size.icon.action + 2,
    },
    checkOn: { backgroundColor: C.fill, borderColor: C.fill },
    name: { flexShrink: 1, maxWidth: "55%" },
    meta: { alignItems: "center", flex: 1, flexDirection: "row", gap: s.spacing.small, minWidth: 0 },
    bigDot: { backgroundColor: C.ring, borderRadius: 3, height: 6, width: 6 },
    note: { flexShrink: 1, fontStyle: "italic" },
    edit: {
      borderBottomColor: C.text,
      borderBottomWidth: s.shape.border,
      color: C.text,
      flex: 1,
      fontSize: s.type.body,
      paddingVertical: s.spacing.tight,
    },
    more: {
      alignItems: "center",
      bottom: 0,
      justifyContent: "center",
      position: "absolute",
      right: 0,
      top: 0,
      width: s.size.button.xs,
    },
  });
