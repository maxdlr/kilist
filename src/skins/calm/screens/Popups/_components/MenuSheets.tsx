import BottomPanel from "@/components/elements/BottomPanel";
import { leave } from "@/popups/actions";
import { active, daysUntil, freeNames, isAdmin, joined } from "@/popups/selectors";
import type { Popup } from "@/popups/types";
import { useSkinStyles } from "@/providers/SkinProvider";
import { CButton } from "@/skins/calm/components";
import type { Skin } from "@/skins/types";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import P from "../text";
import { Actions, Avatar, Row, Title } from "./ui";

export type MenuSheet = { type: "menu" } | { type: "leave" };

export const MenuSheets = ({ popup, sheet, open, close }: { popup: Popup; sheet: MenuSheet | null; open: (sheet: MenuSheet) => void; close: () => void }) => {
  const styles = useSkinStyles(createStyles);
  const admin = isAdmin(popup);
  const others = joined(popup).filter((member) => member.id !== popup.meId);
  const otherAdmins = others.filter((member) => member.role === "admin");
  const mustHandOver = admin && otherAdmins.length === 0 && others.length > 0;
  const [heir, setHeir] = useState<number | null>(null);
  const missing = active(popup).filter((member) => member.status === "invited");
  const free = freeNames(popup);
  const go = (path: string) => {
    close();
    router.push(`/popups/${popup.id}/${path}` as never);
  };
  const days = daysUntil(popup.endsOn);
  const heirName = others.find((member) => member.id === heir)?.name;

  return (
    <>
      <BottomPanel visible={sheet?.type === "menu"} onClose={close} dismissible>
        <View style={styles.sheet}>
          <Title>{admin ? P.admin.title : popup.title}</Title>
          {admin && (
            <>
              <Row label={P.admin.people} detail={P.admin.peopleLine(active(popup).length, missing[0]?.name ?? null)} onPress={() => go("people")} />
              {popup.shared && <Row label={P.admin.qr} detail={P.admin.qrLine(free.length)} onPress={() => go("qr")} />}
              {popup.status === "open" && <Row label={P.admin.settings} detail={P.admin.presetLine(P.admin.presets[popup.preset] ?? popup.preset)} onPress={() => go("settings")} />}
              {popup.status === "open" && <Row label={P.admin.dates} detail={`${P.dates(popup.startsOn, popup.endsOn)} · ${P.endsIn(days)}`} onPress={() => go("dates")} />}
              <Row label={P.admin.corrections} detail={P.admin.correctionsLine} onPress={() => go("search?filter=corrections")} />
              <Row label={P.admin.close} onPress={() => go("close")} />
            </>
          )}
          <Row label={P.feed.search} onPress={() => go("search")} />
          {popup.shared && <Row label={P.admin.leave(popup.title)} danger onPress={() => open({ type: "leave" })} />}
        </View>
      </BottomPanel>

      <BottomPanel visible={sheet?.type === "leave"} onClose={close} dismissible>
        <View style={styles.sheet}>
          <Title>{P.admin.leaveAsk(popup.title)}</Title>
          {mustHandOver && (
            <>
              <Row label={P.admin.heir} chevron={false} />
              {others.map((member) => (
                <Row key={member.id} label={member.name} left={<Avatar name={member.name} ink={heir === member.id} />} onPress={() => setHeir(member.id)} chevron={false} />
              ))}
            </>
          )}
          <View style={styles.grow} />
          <Actions>
            <CButton variant="secondary" label={P.admin.cancel} onPress={close} />
            <CButton
              variant="danger"
              disabled={mustHandOver && heir === null}
              label={mustHandOver && heirName ? P.admin.handOver(heirName) : P.admin.leaveNow}
              onPress={() => {
                leave(popup.id, mustHandOver ? heir : null);
                close();
                router.replace("/popups");
              }}
            />
          </Actions>
        </View>
      </BottomPanel>
    </>
  );
};

const createStyles = (s: Skin) =>
  StyleSheet.create({
    sheet: { flexGrow: 1, gap: s.spacing.tight, paddingBottom: s.spacing.stack },
    grow: { flex: 1 },
  });
