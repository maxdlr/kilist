import { ListIcon, MoreHorizIcon, PlusIcon, SearchIcon, SettingsIcon } from "@/components/icons";
import { actOnItem, adminItem, answerInvite, closeStep, markSeen, release, undo, undoable } from "@/popups/actions";
import { usePopup } from "@/popups/hooks";
import { active, daysUntil, isAdmin, memberOf, money, pile, summary, unboughtClaims } from "@/popups/selectors";
import type { Popup } from "@/popups/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CText, Screen } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import { router, useFocusEffect } from "expo-router";
import { ComponentRef, useCallback, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { FeedList } from "./_components/Feed";
import { ItemSheets, type ItemSheet } from "./_components/ItemSheets";
import { MenuSheets, type MenuSheet } from "./_components/MenuSheets";
import { ArchivedSummary, MoneySheets, NeedsYouPanel, OwePanel, WhoPays, type MoneySheet } from "./_components/Money";
import { Actions, Avatar, Card, Header, IconPress, Label, Row, Stat } from "./_components/ui";
import P from "./text";

const JOIN_CARD_ITEMS = 2;

const subline = (popup: Popup) => {
  if (popup.status === "archived") return P.feed.archived;
  if (popup.status === "counting") return P.feed.counting;
  if (popup.status === "settling") {
    const back = money(popup).toMe.reduce((sum, debt) => sum + debt.open, 0);
    return back > 0 ? P.money.comingBack(P.amount(back, popup.currency)) : P.feed.ended;
  }
  const start = daysUntil(popup.startsOn);
  return [popup.shared ? P.people(active(popup).length) : null, start > 0 ? P.startsIn(start) : P.endsIn(daysUntil(popup.endsOn))].filter(Boolean).join(" · ");
};

const ListCard = ({ popup, onOpen }: { popup: Popup; onOpen: () => void }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const stats = summary(popup);
  const showPrices = popup.settings.showPrices || isAdmin(popup);
  return (
    <Card onPress={onOpen} label={P.feed.theList}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <CText weight="medium" size={skin.type.body}>
          {P.feed.theList}
        </CText>
        <CText size={skin.type.label} color={C.textSoft}>
          {P.feed.listLine(stats.count)}
        </CText>
      </View>
      <View style={{ flexDirection: "row", gap: skin.spacing.inline }}>
        <Stat value={String(stats.pile)} label={P.feed.upForGrabs} />
        <Stat value={String(popup.shared ? stats.mine : stats.toBuy)} label={popup.shared ? P.feed.youTook : P.feed.toBuy} />
        {showPrices && <Stat value={P.amount(stats.spent, popup.currency)} label={P.feed.spent} />}
      </View>
    </Card>
  );
};

const PopupFeed = ({ id }: { id: number }) => {
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const popup = usePopup(id);
  const [itemSheet, setItemSheet] = useState<ItemSheet | null>(null);
  const [moneySheet, setMoneySheet] = useState<MoneySheet | null>(null);
  const [menuSheet, setMenuSheet] = useState<MenuSheet | null>(null);
  const [joinedNow, setJoinedNow] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useFocusEffect(
    useCallback(() => {
      if (popup) markSeen(popup);
      return () => release();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [popup?.id]),
  );

  if (!popup) {
    return (
      <View style={styles.flex}>
        <Header title={P.home.title} />
      </View>
    );
  }

  const me = memberOf(popup, popup.meId);
  const invited = me?.status === "invited";
  const admin = isAdmin(popup);
  const held = undoable();
  const lastEvent = popup.events[popup.events.length - 1];
  const undoEventId = held && lastEvent && lastEvent.id < 0 && lastEvent.actorId === popup.meId ? lastEvent.id : null;
  const waiting = popup.shared && admin && popup.status === "open" ? active(popup).filter((member) => member.status === "invited") : [];
  const claims = popup.status === "counting" ? unboughtClaims(popup) : [];
  const open = popup.status === "open" && !invited;
  const canAdd = popup.settings.canAdd || admin;

  const dock = invited
    ? [
        <CButton key="notMe" variant="secondary" label={P.feed.notMe} onPress={() => (answerInvite(popup.id, false), router.replace("/popups"))} />,
        <CButton key="join" label={P.feed.join} onPress={() => (answerInvite(popup.id, true), setJoinedNow(true))} />,
      ]
    : open
      ? [
          <CButton key="list" variant="secondary" accessibilityLabel={P.feed.theList} icon={(color) => <ListIcon size={22} color={color} strokeWidth={1.8} />} onPress={() => setItemSheet({ type: "list" })} />,
          ...(canAdd
            ? [<CButton key="add" label={P.feed.add} icon={(color) => <PlusIcon size={20} color={color} strokeWidth={2} />} onPress={() => setItemSheet({ type: "add" })} />]
            : []),
        ]
      : popup.status === "counting" && admin
        ? <CButton label={P.admin.countAll} disabled={claims.length > 0} onPress={() => closeStep(popup.id, "count")} />
        : popup.status !== "archived"
          ? <CButton variant="secondary" accessibilityLabel={P.feed.theList} icon={(color) => <ListIcon size={22} color={color} strokeWidth={1.8} />} onPress={() => setItemSheet({ type: "list" })} />
          : undefined;

  const owes = popup.status === "settling" && money(popup).mine.length > 0;
  const needs = popup.status === "settling" && money(popup).needsMe.length > 0;

  return (
    <View style={styles.flex}>
      <Header
        title={popup.title}
        line={subline(popup)}
        right={
          <View style={styles.headerActions}>
            <IconPress label={P.feed.search} onPress={() => router.push(`/popups/${popup.id}/search`)}>
              <SearchIcon size={22} color={C.text} strokeWidth={1.8} />
            </IconPress>
            {!invited && (
              <IconPress label={admin ? P.feed.adminMenu : P.feed.menu} onPress={() => setMenuSheet({ type: "menu" })}>
                {admin ? <SettingsIcon size={22} color={C.text} strokeWidth={1.8} /> : <MoreHorizIcon size={22} color={C.text} strokeWidth={1.8} />}
              </IconPress>
            )}
          </View>
        }
      />
      <Screen padded={false} dock={owes || needs ? undefined : dock}>
        <ScrollView ref={scroll} contentContainerStyle={styles.scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          <ListCard popup={popup} onOpen={() => setItemSheet({ type: "list" })} />
          {!!popup.welcome && (
            <Card>
              <Label>{P.feed.pinned}</Label>
              <CText>{popup.welcome}</CText>
            </Card>
          )}
          <FeedList popup={popup} undoEventId={undoEventId} onUndo={() => undo()} />
          {waiting.length > 0 && (
            <Card>
              <Label>{P.feed.waiting(waiting.length)}</Label>
              {waiting.map((member) => (
                <Row
                  key={member.id}
                  label={member.name}
                  detail={member.onKilist ? P.feed.notified : member.email ? P.feed.emailed : P.feed.qr}
                  left={<Avatar name={member.name} />}
                  onPress={() => router.push(`/popups/${popup.id}/people`)}
                />
              ))}
            </Card>
          )}
          {joinedNow && pile(popup).length > 0 && (
            <Card>
              <Label>{P.feed.youreIn}</Label>
              {pile(popup)
                .slice(0, JOIN_CARD_ITEMS)
                .map((item) => (
                  <Row
                    key={item.id}
                    label={item.name}
                    detail={item.estimate && popup.settings.showPrices ? P.estimate(item.estimate, popup.currency) : undefined}
                    right={<CButton small variant="secondary" label={P.feed.take} onPress={() => actOnItem(popup.id, item.id, "take")} />}
                  />
                ))}
            </Card>
          )}
          {claims.length > 0 && admin && (
            <Card>
              <Label>{P.admin.neverBought(claims.length)}</Label>
              {claims.map((item) => (
                <View key={item.id} style={styles.claim}>
                  <Row label={item.name} detail={memberOf(popup, item.holderId)?.name} right={<CText color={C.textSoft}>{item.estimate ? P.estimate(item.estimate, popup.currency) : ""}</CText>} />
                  <Actions>
                    <CButton small variant="secondary" label={P.admin.drop} onPress={() => adminItem(popup.id, item.id, "drop")} />
                    <CButton small label={P.admin.count(P.amount(item.estimate ?? 0, popup.currency))} onPress={() => adminItem(popup.id, item.id, "count")} />
                  </Actions>
                </View>
              ))}
            </Card>
          )}
          {(popup.status === "settling" || popup.status === "archived") && <WhoPays popup={popup} />}
          {popup.status === "archived" && <ArchivedSummary popup={popup} />}
        </ScrollView>
        {needs ? <NeedsYouPanel popup={popup} /> : owes ? <OwePanel popup={popup} onSheet={setMoneySheet} /> : null}
      </Screen>
      <ItemSheets popup={popup} sheet={itemSheet} open={setItemSheet} close={() => setItemSheet(null)} />
      <MoneySheets popup={popup} sheet={moneySheet} close={() => setMoneySheet(null)} />
      <MenuSheets popup={popup} sheet={menuSheet} open={setMenuSheet} close={() => setMenuSheet(null)} />
    </View>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: C.ground },
    headerActions: { flexDirection: "row" },
    scroll: { gap: s.spacing.stack, paddingHorizontal: s.spacing.gutter, paddingBottom: s.spacing.section, paddingTop: s.spacing.small },
    claim: { gap: s.spacing.tight },
  });

export default PopupFeed;
