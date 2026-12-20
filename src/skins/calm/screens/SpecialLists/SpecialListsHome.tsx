import Press from "@/components/elements/Press";
import { openPremium } from "@/components/features/Premium/PremiumLock";
import { PlusIcon, QrCodeIcon } from "@/components/icons";
import { specialListFeature, useSpecialListAccess, useSpecialLists } from "@/special-lists/hooks";
import { unreadCount } from "@/special-lists/feed";
import { active, lastActivity, liveItems, memberOf, spent } from "@/special-lists/selectors";
import type { SpecialList } from "@/special-lists/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CText, Screen } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import withPressed from "@/utils/withPressed";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { eventText } from "./_components/eventText";
import { Avatar, Header, Label, Moving, Sheet, Title } from "./_components/ui";
import P from "./text";

const lineOf = (specialList: SpecialList) => {
  const mine = memberOf(specialList, specialList.meId);
  if (mine?.status === "invited") {
    const admin = specialList.members.find((member) => member.role === "admin" && member.status === "joined");
    return P.home.invited(admin?.name ?? "");
  }
  if (specialList.status === "archived") return P.home.settled(liveItems(specialList).length, P.amount(spent(specialList), specialList.currency));
  if (!specialList.shared) {
    const left = specialList.items.filter((item) => item.status === "pile" || item.status === "claimed").length;
    return P.home.justYou(left, P.amount(spent(specialList), specialList.currency));
  }
  const last = specialList.events[specialList.events.length - 1];
  return last ? eventText(specialList, last).main.map((segment) => segment.text).join("") : P.people(active(specialList).length);
};

const SpecialListRow = ({ specialList }: { specialList: SpecialList }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const unread = unreadCount(specialList);
  const invited = memberOf(specialList, specialList.meId)?.status === "invited";
  const at = lastActivity(specialList);
  const line = lineOf(specialList);
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={`${specialList.title}. ${line}`}
      onPress={() => router.push(`/special-lists/${specialList.id}`)}
      style={withPressed(styles.row)}
    >
      <Avatar name={specialList.title} size={44} ink={!invited && specialList.status !== "archived"} />
      <View style={styles.rowText}>
        <CText weight="medium" size={skin.type.body} numberOfLines={1}>
          {specialList.title}
        </CText>
        <CText size={skin.type.label} color={C.textSoft} numberOfLines={1}>
          {line}
        </CText>
      </View>
      <View style={styles.rowEnd}>
        {at && (
          <CText size={skin.type.caption} color={C.textSoft}>
            {P.shortDay(at.slice(0, 10))}
          </CText>
        )}
        {(unread > 0 || invited) && (
          <View style={styles.badge}>
            <CText size={skin.type.caption} weight="semibold" color={C.onFill}>
              {invited ? 1 : unread}
            </CText>
          </View>
        )}
      </View>
    </Press>
  );
};

const SpecialListsHome = () => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const specialLists = useSpecialLists();
  const access = useSpecialListAccess();
  const feature = specialListFeature();
  const [locked, setLocked] = useState(false);
  const live = [...specialLists].filter((specialList) => specialList.status !== "archived").sort((a, b) => (lastActivity(b) ?? "").localeCompare(lastActivity(a) ?? ""));
  const archived = specialLists.filter((specialList) => specialList.status === "archived");
  const price = feature ? new Intl.NumberFormat(P.locale, { style: "currency", currency: feature.currency }).format(feature.price / 100) : "";

  return (
    <View style={styles.flex}>
      <Header title={P.home.title} onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <Screen
        padded={false}
        dock={[
          <CButton key="join" variant="secondary" accessibilityLabel={P.home.join} icon={(color) => <QrCodeIcon size={22} color={color} strokeWidth={1.8} />} onPress={() => router.push("/special-lists/join")} />,
          <CButton
            key="new"
            label={P.home.newSpecialList}
            icon={(color) => <PlusIcon size={20} color={color} strokeWidth={2} />}
            onPress={() => (access ? router.push("/special-lists/new") : setLocked(true))}
          />,
        ]}
      >
        <ScrollView contentContainerStyle={styles.scroll}>
          {live.length === 0 && archived.length === 0 && (
            <CText size={skin.type.body} color={C.textSoft}>
              {P.home.empty}
            </CText>
          )}
          {live.map((specialList) => (
            <Moving key={specialList.id}><SpecialListRow specialList={specialList} /></Moving>
          ))}
          {archived.length > 0 && <Label>{P.home.archived}</Label>}
          {archived.map((specialList) => (
            <Moving key={specialList.id}><SpecialListRow specialList={specialList} /></Moving>
          ))}
        </ScrollView>
      </Screen>
      <Sheet
        visible={locked}
        onClose={() => setLocked(false)}
        actions={
          <>
            <CButton variant="secondary" label={P.lock.premium} onPress={() => (setLocked(false), openPremium())} />
            <CButton disabled label={P.lock.unlock(price)} />
          </>
        }
      >
        <View style={styles.panel}>
          <Title>{P.lock.title}</Title>
          <CText size={skin.type.label} color={C.textSoft}>
            {P.lock.storeSoon}
          </CText>
        </View>
      </Sheet>
    </View>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: C.ground },
    scroll: { gap: s.spacing.tight, paddingHorizontal: s.spacing.gutter, paddingBottom: s.spacing.section },
    row: { alignItems: "center", flexDirection: "row", gap: s.spacing.inline, paddingVertical: s.spacing.small },
    rowText: { flex: 1, minWidth: 0 },
    rowEnd: { alignItems: "flex-end", gap: s.spacing.tight },
    badge: {
      alignItems: "center",
      backgroundColor: C.fill,
      borderRadius: 10,
      height: 20,
      justifyContent: "center",
      minWidth: 20,
      paddingHorizontal: 6,
    },
    panel: { flexGrow: 1, gap: s.spacing.stack, paddingBottom: s.spacing.stack },
  });

export default SpecialListsHome;
