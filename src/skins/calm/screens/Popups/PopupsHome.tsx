import BottomPanel from "@/components/elements/BottomPanel";
import Press from "@/components/elements/Press";
import { openPremium } from "@/components/features/Premium/PremiumLock";
import { PlusIcon, QrCodeIcon } from "@/components/icons";
import { popupFeature, usePopupAccess, usePopups } from "@/popups/hooks";
import { unreadCount } from "@/popups/feed";
import { active, lastActivity, liveItems, memberOf, spent } from "@/popups/selectors";
import type { Popup } from "@/popups/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CText, Screen } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import withPressed from "@/utils/withPressed";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { eventText } from "./_components/eventText";
import { Actions, Avatar, Header, Label, Title } from "./_components/ui";
import P from "./text";

const lineOf = (popup: Popup) => {
  const mine = memberOf(popup, popup.meId);
  if (mine?.status === "invited") {
    const admin = popup.members.find((member) => member.role === "admin" && member.status === "joined");
    return P.home.invited(admin?.name ?? "");
  }
  if (popup.status === "archived") return P.home.settled(liveItems(popup).length, P.amount(spent(popup), popup.currency));
  if (!popup.shared) {
    const left = popup.items.filter((item) => item.status === "pile" || item.status === "claimed").length;
    return P.home.justYou(left, P.amount(spent(popup), popup.currency));
  }
  const last = popup.events[popup.events.length - 1];
  return last ? eventText(popup, last).main.map((segment) => segment.text).join("") : P.people(active(popup).length);
};

const PopupRow = ({ popup }: { popup: Popup }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const unread = unreadCount(popup);
  const invited = memberOf(popup, popup.meId)?.status === "invited";
  const at = lastActivity(popup);
  const line = lineOf(popup);
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={`${popup.title}. ${line}`}
      onPress={() => router.push(`/popups/${popup.id}`)}
      style={withPressed(styles.row)}
    >
      <Avatar name={popup.title} size={44} ink={!invited && popup.status !== "archived"} />
      <View style={styles.rowText}>
        <CText weight="medium" size={skin.type.body} numberOfLines={1}>
          {popup.title}
        </CText>
        <CText size={skin.type.label} color={C.textSoft} numberOfLines={1}>
          {line}
        </CText>
      </View>
      <View style={styles.rowEnd}>
        {at && (
          <CText size={skin.type.caption} color={C.textFaint}>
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

const PopupsHome = () => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const popups = usePopups();
  const access = usePopupAccess();
  const feature = popupFeature();
  const [locked, setLocked] = useState(false);
  const live = [...popups].filter((popup) => popup.status !== "archived").sort((a, b) => (lastActivity(b) ?? "").localeCompare(lastActivity(a) ?? ""));
  const archived = popups.filter((popup) => popup.status === "archived");
  const price = feature ? new Intl.NumberFormat(P.locale, { style: "currency", currency: feature.currency }).format(feature.price / 100) : "";

  return (
    <View style={styles.flex}>
      <Header title={P.home.title} onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <Screen
        padded={false}
        dock={[
          <CButton key="join" variant="secondary" accessibilityLabel={P.home.join} icon={(color) => <QrCodeIcon size={22} color={color} strokeWidth={1.8} />} onPress={() => router.push("/popups/join")} />,
          <CButton
            key="new"
            label={P.home.newPopup}
            icon={(color) => <PlusIcon size={20} color={color} strokeWidth={2} />}
            onPress={() => (access ? router.push("/popups/new") : setLocked(true))}
          />,
        ]}
      >
        <ScrollView contentContainerStyle={styles.scroll}>
          {live.length === 0 && archived.length === 0 && (
            <CText size={skin.type.body} color={C.textSoft}>
              {P.home.empty}
            </CText>
          )}
          {live.map((popup) => (
            <PopupRow key={popup.id} popup={popup} />
          ))}
          {archived.length > 0 && <Label>{P.home.archived}</Label>}
          {archived.map((popup) => (
            <PopupRow key={popup.id} popup={popup} />
          ))}
        </ScrollView>
      </Screen>
      <BottomPanel visible={locked} onClose={() => setLocked(false)} dismissible>
        <View style={styles.panel}>
          <Title>{P.lock.title}</Title>
          <View style={styles.flex} />
          <Actions>
            <CButton variant="secondary" label={P.lock.premium} onPress={() => (setLocked(false), openPremium())} />
            <CButton disabled label={P.lock.unlock(price)} />
          </Actions>
          <CText size={skin.type.caption} color={C.textSoft} style={styles.center}>
            {P.lock.storeSoon}
          </CText>
        </View>
      </BottomPanel>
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
    panel: { flex: 1, gap: s.spacing.stack },
    center: { textAlign: "center" },
  });

export default PopupsHome;
