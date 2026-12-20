import { SettingsIcon } from "@/components/icons";
import { resolveAlias } from "@/offline/store";
import { actOnItem } from "@/special-lists/actions";
import { localDay } from "@/special-lists/feed";
import { useSpecialList } from "@/special-lists/hooks";
import { isAdmin, memberOf, paidBy, personCards } from "@/special-lists/selectors";
import type { SpecialList, SpecialListEvent, SpecialListItem } from "@/special-lists/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CText, Screen } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { eventText } from "./_components/eventText";
import { FeedList } from "./_components/Feed";
import { ItemSheets, type ItemSheet } from "./_components/ItemSheets";
import { Avatar, Card, Chip, Chips, Header, IconPress, Label, Row } from "./_components/ui";
import P from "./text";

const priceLine = (specialList: SpecialList, item: SpecialListItem) =>
  item.status === "bought" ? P.amount(item.price ?? 0, specialList.currency) : item.estimate ? P.estimate(item.estimate, specialList.currency) : "";

const statusLine = (specialList: SpecialList, item: SpecialListItem) => {
  const who = (id: number | null) => (id === specialList.meId ? P.feed.youInline : (memberOf(specialList, id)?.name ?? P.list.hidden));
  const mine = item.holderId === specialList.meId;
  switch (item.status) {
    case "pile":
      return specialList.shared ? P.item.addedBy(who(item.addedById), P.shortDay((item.createdAt ?? new Date().toISOString()).slice(0, 10))) : P.item.toBuy;
    case "claimed":
      return mine ? P.item.takenByYou : P.item.takenBy(who(item.holderId));
    case "bought":
      return P.item.boughtBy(who(item.holderId));
    case "home":
      return mine ? P.item.fromHomeByYou : P.item.fromHomeBy(who(item.holderId));
    case "dropped":
      return P.item.dropped;
    default:
      return P.item.removed;
  }
};

export const ItemStory = ({ specialListId, itemId }: { specialListId: number; itemId: number }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const specialList = useSpecialList(specialListId);
  const [sheet, setSheet] = useState<ItemSheet | null>(null);
  const item = specialList?.items.find((entry) => entry.id === resolveAlias(itemId));
  if (!specialList || !item) return <Header title={P.home.title} />;
  const events = specialList.events.filter((event) => event.itemId === item.id);
  const mine = item.holderId === specialList.meId;
  const open = specialList.status === "open";
  const holder = memberOf(specialList, item.holderId);
  const dock = !open
    ? undefined
    : item.status === "pile" && !specialList.shared
      ? <CButton label={P.item.bought} onPress={() => setSheet({ type: "buy", itemId: item.id })} />
      : item.status === "pile"
      ? [
          <CButton key="b" variant="secondary" label={P.item.alreadyBought} onPress={() => setSheet({ type: "buy", itemId: item.id })} />,
          <CButton key="t" label={P.item.take} onPress={() => actOnItem(specialList.id, item.id, "take")} />,
        ]
      : item.status === "claimed" && mine
        ? [
            <CButton key="g" variant="secondary" label={P.item.giveBack} onPress={() => setSheet({ type: "giveBack", itemId: item.id })} />,
            <CButton key="b" label={P.item.bought} onPress={() => setSheet({ type: "buy", itemId: item.id })} />,
          ]
        : item.status === "claimed"
          ? [
              <CButton key="f" variant="secondary" label={P.item.takeFrom(holder?.name ?? P.list.hidden)} onPress={() => actOnItem(specialList.id, item.id, "takeFrom")} />,
              ...(isAdmin(specialList) ? [<CButton key="b" label={P.item.bought} onPress={() => setSheet({ type: "buy", itemId: item.id })} />] : []),
            ]
          : undefined;

  return (
    <View style={styles.flex}>
      <Header
        title={specialList.title}
        right={
          isAdmin(specialList) ? (
            <IconPress label={P.admin.corrections} onPress={() => setSheet({ type: "admin", itemId: item.id })}>
              <SettingsIcon size={22} color={C.text} strokeWidth={1.8} />
            </IconPress>
          ) : undefined
        }
      />
      <Screen padded={false} dock={dock}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.head}>
            <CText weight="medium" size={skin.type.headline} style={item.status === "removed" && styles.struck}>
              {item.name}
            </CText>
            <CText size={skin.type.label} color={C.textSoft}>
              {[priceLine(specialList, item), statusLine(specialList, item)].filter(Boolean).join(" · ")}
            </CText>
          </View>
          {!!item.note && (
            <Card onPress={() => setSheet({ type: "note", itemId: item.id })} label={P.item.editNote}>
              <Label>{P.item.note}</Label>
              <CText>{item.note}</CText>
            </Card>
          )}
          <FeedList specialList={specialList} events={events} />
        </ScrollView>
      </Screen>
      <ItemSheets specialList={specialList} sheet={sheet} open={setSheet} close={() => setSheet(null)} />
    </View>
  );
};

export const PersonStory = ({ specialListId, memberId }: { specialListId: number; memberId: number }) => {
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const specialList = useSpecialList(specialListId);
  const member = specialList?.members.find((entry) => entry.id === resolveAlias(memberId));
  if (!specialList || !member) return <Header title={P.home.title} />;
  const card = personCards(specialList).find((entry) => entry.member.id === member.id);
  const events = specialList.events.filter((event) => event.actorId === member.id);
  const showPrices = specialList.settings.showPrices || isAdmin(specialList);
  const facts = [member.joinedAt ? P.person.joined(P.shortDay(member.joinedAt.slice(0, 10))) : null, showPrices ? P.person.paid(P.amount(paidBy(specialList, member.id), specialList.currency)) : null];
  return (
    <View style={styles.flex}>
      <Header title={specialList.title} />
      <Screen padded={false}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Card>
            <Row label={member.id === specialList.meId ? P.feed.you : member.name} detail={facts.filter(Boolean).join(" · ")} left={<Avatar name={member.name} size={44} ink={member.id === specialList.meId} />} />
            {[...(card?.bought ?? []), ...(card?.home ?? []), ...(card?.toBuy ?? [])].map((item) => (
              <Row
                key={item.id}
                label={item.status === "claimed" ? `${item.name} · ${P.list.toBuy}` : item.name}
                right={<CText color={C.textSoft}>{showPrices ? priceLine(specialList, item) : ""}</CText>}
                onPress={() => router.push(`/special-lists/${specialList.id}/item/${item.id}`)}
                chevron={false}
              />
            ))}
          </Card>
          <Label>{P.person.did(member.id === specialList.meId ? P.feed.you : member.name)}</Label>
          <FeedList specialList={specialList} events={events} />
        </ScrollView>
      </Screen>
    </View>
  );
};

type Filter = "corrections" | "toBuy" | "givenBack" | "yesterday" | "over" | `by:${number}`;

const OVER_CENTS = 5000;

const matchesFilter = (specialList: SpecialList, event: SpecialListEvent, filter: Filter) => {
  if (filter === "corrections") return ["corrected", "itemRemoved", "reassigned", "shared"].includes(event.kind);
  if (filter === "givenBack") return event.kind === "gaveBack";
  if (filter === "yesterday") return localDay(event.at) === localDay(new Date(Date.now() - 86400000));
  if (filter === "over") return (event.kind === "bought" || event.kind === "item.bought") && (event.data?.price ?? 0) > OVER_CENTS;
  if (filter === "toBuy") return specialList.items.some((item) => item.id === event.itemId && item.status === "claimed");
  return (event.kind === "bought" || event.kind === "item.bought") && event.actorId === Number(filter.slice(3));
};

export const SpecialListSearch = ({ specialListId, initial }: { specialListId: number; initial?: string }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const specialList = useSpecialList(specialListId);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter | null>((initial as Filter) ?? null);
  if (!specialList) return <Header title={P.home.title} />;
  const needle = query.trim().toLowerCase();
  const textOf = (event: SpecialListEvent) => eventText(specialList, event).main.map((segment) => segment.text).join("").toLowerCase();
  const items = needle ? specialList.items.filter((item) => item.name.toLowerCase().includes(needle)) : [];
  const grouped = new Map<string, SpecialListItem[]>();
  for (const item of items) grouped.set(item.name.toLowerCase(), [...(grouped.get(item.name.toLowerCase()) ?? []), item]);
  const events = specialList.events.filter((event) => (!needle || textOf(event).includes(needle)) && (!filter || matchesFilter(specialList, event, filter)));
  const someone = specialList.members.find((member) => member.status === "joined" && member.id !== specialList.meId);
  const filters: { id: Filter; label: string }[] = [
    ...(someone ? [{ id: `by:${someone.id}` as Filter, label: P.search.filters.boughtBy(someone.name) }] : []),
    { id: "over", label: P.search.filters.over(P.amount(OVER_CENTS, specialList.currency)) },
    { id: "toBuy", label: P.search.filters.toBuy },
    { id: "givenBack", label: P.search.filters.givenBack },
    { id: "yesterday", label: P.search.filters.yesterday },
    { id: "corrections", label: P.search.filters.corrections },
  ];
  const names = (list: SpecialListItem[]) => [...new Set(list.map((item) => memberOf(specialList, item.holderId)?.name).filter(Boolean))].join(", ");

  return (
    <View style={styles.flex}>
      <Header title={specialList.title} />
      <Screen padded={false}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TextInput
            value={query}
            onChangeText={setQuery}
            autoFocus={!initial}
            placeholder={P.search.placeholder}
            placeholderTextColor={C.textFaint}
            accessibilityLabel={P.search.placeholder}
            style={[styles.search, { fontFamily: skin.fonts.body!.regular, color: C.text }]}
          />
          {!needle && <Label>{P.search.try}</Label>}
          <Chips>
            {filters.map((entry) => (
              <Chip key={entry.id} label={entry.label} on={filter === entry.id} onPress={() => setFilter(filter === entry.id ? null : entry.id)} />
            ))}
          </Chips>
          {grouped.size > 0 && <Label>{P.search.items}</Label>}
          {[...grouped.values()].map((list) => {
            const bought = list.filter((item) => item.status === "bought");
            const first = list[0]!;
            const detail =
              bought.length > 0
                ? P.search.boughtTimes(bought.length, P.amount(bought.reduce((sum, item) => sum + (item.price ?? 0), 0), specialList.currency), names(bought))
                : first.status === "home"
                  ? P.search.fromHome(names(list))
                  : first.status === "claimed"
                    ? P.search.toBuy(names(list))
                    : P.search.pile;
            return <Row key={first.id} label={first.name} detail={detail} onPress={() => router.push(`/special-lists/${specialList.id}/item/${first.id}`)} />;
          })}
          {(needle || filter) && (
            <>
              <Label>{P.search.events}</Label>
              {events.length === 0 ? <CText color={C.textSoft}>{P.search.nothing}</CText> : <FeedList specialList={specialList} events={events} />}
            </>
          )}
        </ScrollView>
      </Screen>
    </View>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: C.ground },
    scroll: { gap: s.spacing.stack, paddingHorizontal: s.spacing.gutter, paddingBottom: s.spacing.section },
    head: { gap: s.spacing.tight },
    struck: { textDecorationLine: "line-through" },
    search: {
      backgroundColor: C.card,
      borderColor: C.fieldLine,
      borderRadius: s.size.button.md / 2,
      borderWidth: s.shape.fieldBorder,
      fontSize: s.type.body,
      height: s.size.button.md,
      paddingHorizontal: s.spacing.stack,
    },
  });
