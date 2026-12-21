import ActionPanel from "@/components/elements/ActionPanel";
import { FeedbackSlot } from "@/components/elements/Feedback";
import SyncNote from "@/components/elements/SyncNote";
import AddFoodPanel from "@/components/features/Inventory/AddFoodPanel";
import EditFoodPanel from "@/components/features/Inventory/EditFoodPanel";
import useAisleManager from "@/hooks/screens/useAisleManager";
import { OTHER_AISLE, type ShopList, type ShopSection, shopSections } from "@/hooks/screens/useShopList";
import useStatusBarStyle from "@/hooks/useStatusBarStyle";
import common from "@/i18n/common";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import AnimationService from "@/services/animation";
import type { Skin } from "@/skins/types";
import { FoodType } from "@/types/model";
import { type ComponentRef, useEffect, useEffectEvent, useRef, useState } from "react";
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Keyboard,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import T from "@/skins/calm/text";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import { CButton, CText, HelpTip, Screen, screenTop } from "@/skins/calm/components";
import { CalmMessage } from "../../States";
import useShopView from "../useShopView";
import AisleGroup from "./AisleGroup";
import AisleManager from "./AisleManager";
import AisleRail, { type RailStop } from "./AisleRail";
import NewsCard from "./NewsCard";
import { ShopRow } from "./ShopRow";
import { useShortcuts } from "./shortcuts";

const TINT = {
  transitionDuration: AnimationService.config.duration,
  transitionProperty: ["backgroundColor", "color"] as string[],
  transitionTimingFunction: "ease-out",
};

type Place = { y: number; height: number };

const ShopListView = ({ list }: { list: ShopList }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const insets = useSafeAreaInsets();
  const view = useShopView(list);
  const shortcuts = useShortcuts({ onAdd: list.openAdd });
  const [focus, setFocus] = useState<string | null>(null);
  const [gliding, setGliding] = useState<string | null>(null);
  const [touches, setTouches] = useState(0);
  const listRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const stageRef = useRef<ComponentRef<typeof View>>(null);
  const editRef = useRef<ComponentRef<typeof View>>(null);
  const places = useRef(new Map<string, Place>());
  const port = useRef({ offset: 0, height: 0, content: 0 });
  const pinned = useRef(true);
  const aisles = useAisleManager({
    foods: list.foods,
    text: {
      confirmTitle: T.shop.aislesConfirmTitle,
      confirmLine: T.shop.aislesConfirmLine,
      confirmKeep: T.shop.aislesConfirmKeep,
      confirmSave: T.shop.aislesConfirmSave,
      confirmDiscard: T.shop.aislesConfirmDiscard,
    },
    onSaved: list.refresh,
  });

  const head = C.shopList.header;
  const selecting = list.selected.length > 0;
  useStatusBarStyle(skin.statusBarOnGround);

  const sections = shopSections(list.foods, T.shop.otherAisle);
  const focusId = focus && sections.some((section) => section.id === focus) ? focus : (sections[0]?.id ?? null);
  const stops: RailStop[] = sections.map((section) => ({
    id: section.id,
    label: section.label,
    left: section.foods.length,
  }));

  const reveal = useEffectEvent(() => {
    editRef.current?.measureInWindow((_x, rowTop, _w, rowHeight) => {
      stageRef.current?.measureInWindow((_sx, stageTop, _sw, stageHeight) => {
        const over = rowTop + rowHeight - (stageTop + stageHeight) + skin.spacing.small;
        if (over > 0) listRef.current?.scrollTo({ y: port.current.offset + over, animated: true });
      });
    });
  });

  const editing = view.renaming !== null;

  useEffect(() => {
    if (!editing) return;
    const shown = Keyboard.addListener("keyboardDidShow", () => reveal());
    return () => shown.remove();
  }, [editing]);

  const readFocus = () => {
    const { offset, height } = port.current;
    const anchor = offset + height - skin.size.row.shop * 1.4;
    let best: string | null = null;
    let distance = Infinity;
    for (const [id, place] of places.current) {
      if (anchor >= place.y && anchor <= place.y + place.height) {
        best = id;
        break;
      }
      const gap = Math.min(Math.abs(place.y - anchor), Math.abs(place.y + place.height - anchor));
      if (gap < distance) {
        distance = gap;
        best = id;
      }
    }
    if (best !== focus) setFocus(best);
  };

  const scrollTo = (id: string) => {
    const place = places.current.get(id);
    if (!place) return;
    const target = place.y + place.height - port.current.height + skin.spacing.inline;
    listRef.current?.scrollTo({ y: Math.max(0, target), animated: true });
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    port.current = { offset: contentOffset.y, height: layoutMeasurement.height, content: contentSize.height };
    if (!gliding) readFocus();
  };

  const stickToEnd = () => {
    if (!pinned.current) return;
    listRef.current?.scrollToEnd({ animated: false });
    requestAnimationFrame(() => {
      if (pinned.current) listRef.current?.scrollToEnd({ animated: false });
    });
  };

  const settleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    pinned.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - skin.spacing.section;
  };

  const measure = (id: string) => (event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    places.current.set(id, { y, height });
  };

  const rowOf = (food: FoodType) => {
    const renaming = view.renaming?.id === food.id;
    return (
      <ShopRow
        key={food.id}
        food={food}
        selected={list.selected.includes(food.id)}
        selecting={selecting}
        rename={
          renaming
            ? {
                draft: view.renaming!.draft,
                anchor: editRef,
                onDraft: view.setDraft,
                onCommit: view.commitRename,
                onCancel: view.cancelRename,
              }
            : null
        }
        onSelect={() => list.toggleSelect(food)}
        onHold={() => view.startRename(food)}
        onDetails={() => view.openDetails(food)}
      />
    );
  };

  const group = (section: ShopSection) => (
    <AisleGroup
      key={section.id}
      label={section.label}
      count={String(section.foods.length)}
      focused={section.id === focusId}
      targeted={section.id === gliding}
      dimmed={gliding !== null && section.id !== gliding}
      onLayout={measure(section.id)}
      action={
        section.id === OTHER_AISLE && aisles.canManage && !selecting ? (
          <CButton
            small
            variant="text"
            label={T.shop.manageAisles}
            accessibilityLabel={T.shop.manageAislesAria}
            onPress={aisles.open}
          />
        ) : undefined
      }
    >
      {[...section.foods].reverse().map(rowOf)}
    </AisleGroup>
  );

  const dock = selecting ? (
    <>
      <CText size={skin.type.label} weight="semibold" color={C.text} accessibilityLiveRegion="polite">
        {common.shop.selected(list.selected.length)}
      </CText>
      <CButton variant="danger" label={T.shop.deleteSelected} onPress={view.askDelete} />
    </>
  ) : (
    shortcuts.map((item) => (
      <CButton
        key={item.label}
        variant="secondary"
        accessibilityLabel={item.label}
        onPress={item.open}
        icon={item.icon}
      />
    ))
  );

  const panels = (
    <>
      <AisleManager manager={aisles} />
      <EditFoodPanel food={view.details} onClose={view.closeDetails} />
      <AddFoodPanel visible={list.adding} onClose={list.closeAdd} />
      <ActionPanel
        request={
          view.confirmDelete
            ? {
                title: T.shop.deleteTitle(list.selected.length),
                message: T.shop.deleteLine(list.selected.length),
                cancelLabel: T.shop.deleteKeep,
                actions: [{ label: T.shop.deleteSelected, onPress: list.removeSelected, destructive: true }],
              }
            : null
        }
        onClose={view.closeDelete}
      />
    </>
  );

  if (list.foods.length === 0) {
    return (
      <View style={styles.flex}>
        <CalmMessage title={skin.copy.shop.emptyTitle} line={skin.copy.shop.emptyLine} dock={dock} onRefresh={list.refresh}>
          <SyncNote collapse={skin.spacing.small} />
          <FeedbackSlot place="list" />
        </CalmMessage>
        {panels}
      </View>
    );
  }

  return (
    <View style={styles.flex} onTouchStart={() => setTouches((count) => count + 1)}>
      <Screen padded={false} flushTop dock={dock} dockMode={selecting ? "select" : "ground"}>
        <View style={styles.flex}>
          <View style={[styles.head, { paddingTop: screenTop(skin, insets.top) }, TINT]}>
            <View style={styles.titles}>
              <CText weight="semibold" size={skin.type.headline} color={head.title} accessibilityRole="header">
                {T.shop.title}
              </CText>
              <CText size={skin.type.label} color={head.subtitle} accessibilityLiveRegion="polite" numberOfLines={1}>
                {T.shop.toBuy(list.foods.length)}
              </CText>
            </View>
            <View style={styles.help}>
              <HelpTip text={T.shop.rowHelp} accessibilityLabel={T.shop.howAria} activity={touches} />
            </View>
          </View>
          <SyncNote collapse={skin.spacing.small} />
          <NewsCard />
          <View ref={stageRef} style={styles.stage}>
            <ScrollView
              ref={listRef}
              style={styles.flex}
              contentContainerStyle={styles.list}
              scrollEventThrottle={32}
              keyboardShouldPersistTaps="handled"
              onScroll={onScroll}
              onScrollEndDrag={settleScroll}
              onMomentumScrollEnd={settleScroll}
              onLayout={(event) => {
                port.current.height = event.nativeEvent.layout.height;
                stickToEnd();
              }}
              onContentSizeChange={() => {
                stickToEnd();
                requestAnimationFrame(readFocus);
              }}
              refreshControl={<RefreshControl refreshing={false} onRefresh={list.refresh} tintColor={C.textSoft} />}
            >
              <FeedbackSlot place="list" />
              {[...sections].reverse().map(group)}
            </ScrollView>
            <AisleRail
              stops={stops}
              focusId={focusId}
              onGlide={(id) => {
                setGliding(id);
                if (id) scrollTo(id);
              }}
              onPick={(id) => {
                setFocus(id);
                scrollTo(id);
              }}
            />
          </View>
        </View>
      </Screen>
      {panels}
    </View>
  );
};

const createStyles = (s: Skin, L = calmColors(s).shopList) =>
  StyleSheet.create({
    flex: { flex: 1, minWidth: 0 },
    head: {
      alignItems: "center",
      backgroundColor: L.header.fill,
      flexDirection: "row",
      gap: s.spacing.stack,
      paddingBottom: s.spacing.stack,
      paddingHorizontal: s.spacing.gutter,
    },
    titles: { flexShrink: 0 },
    help: { alignItems: "center", flex: 1, flexDirection: "row", justifyContent: "flex-end", minWidth: 0 },
    stage: { flex: 1, minHeight: 0 },
    list: {
      flexGrow: 1,
      gap: s.spacing.section,
      justifyContent: "flex-end",
      paddingBottom: s.spacing.inline,
      paddingEnd: s.size.button.xs + s.spacing.tight,
      paddingStart: s.spacing.stack,
      paddingTop: s.spacing.stack,
    },
  });

export default ShopListView;
