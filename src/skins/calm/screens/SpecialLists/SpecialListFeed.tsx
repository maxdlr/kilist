import { ListIcon, MoreHorizIcon, PlusIcon, SearchIcon, SettingsIcon } from "@/components/icons";
import { actOnItem, adminItem, answerInvite, closeStep, markSeen, release, undo, undoable } from "@/special-lists/actions";
import { useSpecialList } from "@/special-lists/hooks";
import { active, daysUntil, isAdmin, memberOf, money, pile, summary, unboughtClaims } from "@/special-lists/selectors";
import type { SpecialList } from "@/special-lists/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CText, Screen } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import { router, useFocusEffect } from "expo-router";
import { ComponentRef, useCallback, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { lastServerEventId } from "@/special-lists/feed";
import { FeedList } from "./_components/Feed";
import { ItemSheets, type ItemSheet } from "./_components/ItemSheets";
import { MenuSheets, type MenuSheet } from "./_components/MenuSheets";
import { ArchivedSummary, MoneySheets, NeedsYouPanel, OwePanel, WhoPays, type MoneySheet } from "./_components/Money";
import { Actions, Avatar, Card, Header, IconPress, Label, Row, Stat } from "./_components/ui";
import P from "./text";

const JOIN_CARD_ITEMS = 2;

const subline = (specialList: SpecialList) => {
  if (specialList.status === "archived") return P.feed.archived;
  if (specialList.status === "counting") return P.feed.counting;
  if (specialList.status === "settling") {
    const back = money(specialList).toMe.reduce((sum, debt) => sum + debt.open, 0);
    return back > 0 ? P.money.comingBack(P.amount(back, specialList.currency)) : P.feed.ended;
  }
  const start = daysUntil(specialList.startsOn);
  return [specialList.shared ? P.people(active(specialList).length) : null, start > 0 ? P.startsIn(start) : P.endsIn(daysUntil(specialList.endsOn))].filter(Boolean).join(" · ");
};

const ListCard = ({ specialList, onOpen }: { specialList: SpecialList; onOpen: () => void }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const stats = summary(specialList);
  const showPrices = specialList.settings.showPrices || isAdmin(specialList);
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
        {specialList.shared ? (
          <>
            <Stat value={String(stats.pile)} label={P.feed.upForGrabs} />
            <Stat value={String(stats.mine)} label={P.feed.youTook} />
          </>
        ) : (
          <Stat value={String(stats.pile + stats.toBuy)} label={P.feed.toBuy} />
        )}
        {showPrices && <Stat value={P.amount(stats.spent, specialList.currency)} label={P.feed.spent} />}
      </View>
    </Card>
  );
};

const SpecialListFeed = ({ id, joined = false }: { id: number; joined?: boolean }) => {
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const specialList = useSpecialList(id);
  const [itemSheet, setItemSheet] = useState<ItemSheet | null>(null);
  const [moneySheet, setMoneySheet] = useState<MoneySheet | null>(null);
  const [menuSheet, setMenuSheet] = useState<MenuSheet | null>(null);
  const [joinedNow, setJoinedNow] = useState(joined);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const latestEvent = specialList ? lastServerEventId(specialList) : 0;
  useFocusEffect(
    useCallback(() => {
      if (specialList) markSeen(specialList);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [specialList?.id, latestEvent]),
  );
  useFocusEffect(useCallback(() => () => release(), []));

  if (!specialList) {
    return (
      <View style={styles.flex}>
        <Header title={P.home.title} />
      </View>
    );
  }

  const me = memberOf(specialList, specialList.meId);
  const invited = me?.status === "invited";
  const admin = isAdmin(specialList);
  const held = undoable();
  const lastEvent = specialList.events[specialList.events.length - 1];
  const undoEventId = held && lastEvent && lastEvent.id < 0 && lastEvent.actorId === specialList.meId ? lastEvent.id : null;
  const waiting = specialList.shared && admin && specialList.status === "open" ? active(specialList).filter((member) => member.status === "invited") : [];
  const claims = specialList.status === "counting" ? unboughtClaims(specialList) : [];
  const open = specialList.status === "open" && !invited;
  const canAdd = specialList.settings.canAdd || admin;

  const dock = invited
    ? [
        <CButton key="notMe" variant="secondary" label={P.feed.notMe} onPress={() => (answerInvite(specialList.id, false), router.replace("/special-lists"))} />,
        <CButton key="join" label={P.feed.join} onPress={() => (answerInvite(specialList.id, true), setJoinedNow(true))} />,
      ]
    : open
      ? [
          <CButton key="list" variant="secondary" accessibilityLabel={P.feed.theList} icon={(color) => <ListIcon size={22} color={color} strokeWidth={1.8} />} onPress={() => setItemSheet({ type: "list" })} />,
          ...(canAdd
            ? [<CButton key="add" label={P.feed.add} icon={(color) => <PlusIcon size={20} color={color} strokeWidth={2} />} onPress={() => setItemSheet({ type: "add" })} />]
            : []),
        ]
      : specialList.status === "counting" && admin
        ? <CButton label={P.admin.countAll} disabled={claims.length > 0} onPress={() => closeStep(specialList.id, "count")} />
        : specialList.status !== "archived"
          ? <CButton variant="secondary" accessibilityLabel={P.feed.theList} icon={(color) => <ListIcon size={22} color={color} strokeWidth={1.8} />} onPress={() => setItemSheet({ type: "list" })} />
          : undefined;

  const owes = specialList.status === "settling" && money(specialList).mine.length > 0;
  const needs = specialList.status === "settling" && money(specialList).needsMe.length > 0;

  return (
    <View style={styles.flex}>
      <Header
        title={specialList.title}
        line={subline(specialList)}
        right={
          <View style={styles.headerActions}>
            <IconPress label={P.feed.search} onPress={() => router.push(`/special-lists/${specialList.id}/search`)}>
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
        <View style={styles.pinned}>
          <ListCard specialList={specialList} onOpen={() => setItemSheet({ type: "list" })} />
          {!!specialList.welcome && (
            <Card onPress={() => setWelcomeOpen((value) => !value)} label={P.feed.pinned}>
              <Label>{P.feed.pinned}</Label>
              <CText numberOfLines={welcomeOpen ? undefined : 2}>{specialList.welcome}</CText>
            </Card>
          )}
        </View>
        <ScrollView ref={scroll} contentContainerStyle={styles.scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          {waiting.length > 0 && (
            <Card>
              <Label>{P.feed.waiting(waiting.length)}</Label>
              {waiting.map((member) => (
                <Row
                  key={member.id}
                  label={member.name}
                  detail={member.onKilist ? P.feed.notified : member.email ? P.feed.emailed : P.feed.qr}
                  left={<Avatar name={member.name} />}
                  onPress={() => router.push(`/special-lists/${specialList.id}/people`)}
                />
              ))}
            </Card>
          )}
          <FeedList specialList={specialList} undoEventId={undoEventId} onUndo={() => undo()} />
          {joinedNow && open && pile(specialList).length > 0 && (
            <Card>
              <Label>{P.feed.youreIn}</Label>
              {pile(specialList)
                .slice(0, JOIN_CARD_ITEMS)
                .map((item) => (
                  <Row
                    key={item.id}
                    label={item.name}
                    detail={item.estimate && specialList.settings.showPrices ? P.estimate(item.estimate, specialList.currency) : undefined}
                    right={<CButton small variant="secondary" label={P.feed.take} onPress={() => actOnItem(specialList.id, item.id, "take")} />}
                  />
                ))}
            </Card>
          )}
          {claims.length > 0 && admin && (
            <Card>
              <Label>{P.admin.neverBought(claims.length)}</Label>
              {claims.map((item) => (
                <View key={item.id} style={styles.claim}>
                  <Row label={item.name} detail={memberOf(specialList, item.holderId)?.name} right={<CText color={C.textSoft}>{item.estimate ? P.estimate(item.estimate, specialList.currency) : ""}</CText>} />
                  <Actions>
                    <CButton small variant="secondary" label={P.admin.drop} onPress={() => adminItem(specialList.id, item.id, "drop")} />
                    <CButton small label={P.admin.count(P.amount(item.estimate ?? 0, specialList.currency))} onPress={() => adminItem(specialList.id, item.id, "count")} />
                  </Actions>
                </View>
              ))}
            </Card>
          )}
          {(specialList.status === "settling" || specialList.status === "archived") && <WhoPays specialList={specialList} onSheet={setMoneySheet} />}
          {specialList.status === "archived" && <ArchivedSummary specialList={specialList} />}
        </ScrollView>
        {needs ? <NeedsYouPanel specialList={specialList} /> : owes ? <OwePanel specialList={specialList} onSheet={setMoneySheet} /> : null}
      </Screen>
      <ItemSheets specialList={specialList} sheet={itemSheet} open={setItemSheet} close={() => setItemSheet(null)} />
      <MoneySheets specialList={specialList} sheet={moneySheet} close={() => setMoneySheet(null)} />
      <MenuSheets specialList={specialList} sheet={menuSheet} open={setMenuSheet} close={() => setMenuSheet(null)} />
    </View>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: C.ground },
    headerActions: { flexDirection: "row" },
    pinned: { gap: s.spacing.small, paddingHorizontal: s.spacing.gutter, paddingBottom: s.spacing.small, paddingTop: s.spacing.small },
    scroll: { gap: s.spacing.stack, paddingHorizontal: s.spacing.gutter, paddingBottom: s.spacing.section },
    claim: { gap: s.spacing.tight },
  });

export default SpecialListFeed;
