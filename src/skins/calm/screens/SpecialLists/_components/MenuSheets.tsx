import BottomPanel from "@/components/elements/BottomPanel";
import { leave } from "@/special-lists/actions";
import { active, daysUntil, freeNames, isAdmin, joined } from "@/special-lists/selectors";
import type { SpecialList } from "@/special-lists/types";
import { useSkinStyles } from "@/providers/SkinProvider";
import { CButton } from "@/skins/calm/components";
import type { Skin } from "@/skins/types";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import P from "../text";
import { Avatar, Row, Sheet, Title } from "./ui";

export type MenuSheet = { type: "menu" } | { type: "leave" };

export const MenuSheets = ({ specialList, sheet, open, close }: { specialList: SpecialList; sheet: MenuSheet | null; open: (sheet: MenuSheet) => void; close: () => void }) => {
  const styles = useSkinStyles(createStyles);
  const admin = isAdmin(specialList);
  const others = joined(specialList).filter((member) => member.id !== specialList.meId);
  const otherAdmins = others.filter((member) => member.role === "admin");
  const mustHandOver = admin && otherAdmins.length === 0 && others.length > 0;
  const [heir, setHeir] = useState<number | null>(null);
  const missing = active(specialList).filter((member) => member.status === "invited");
  const free = freeNames(specialList);
  const go = (path: string) => {
    close();
    router.push(`/special-lists/${specialList.id}/${path}` as never);
  };
  const days = daysUntil(specialList.endsOn);
  const heirName = others.find((member) => member.id === heir)?.name;

  return (
    <>
      <BottomPanel visible={sheet?.type === "menu"} onClose={close} dismissible>
        <View style={styles.sheet}>
          <Title>{admin ? P.admin.title : specialList.title}</Title>
          {admin && (
            <>
              <Row label={P.admin.people} detail={P.admin.peopleLine(active(specialList).length, missing.map((member) => member.name))} onPress={() => go("people")} />
              {specialList.shared && specialList.status === "open" && <Row label={P.admin.qr} detail={P.admin.qrLine(free.length)} onPress={() => go("qr")} />}
              {specialList.status === "open" && <Row label={P.admin.settings} detail={P.admin.presetLine(P.admin.presets[specialList.preset] ?? specialList.preset)} onPress={() => go("settings")} />}
              {specialList.status === "open" && <Row label={P.admin.dates} detail={`${P.dates(specialList.startsOn, specialList.endsOn)} · ${P.endsIn(days)}`} onPress={() => go("dates")} />}
              <Row label={P.admin.corrections} detail={P.admin.correctionsLine} onPress={() => go("search?filter=corrections")} />
              <Row label={P.admin.close} onPress={() => go("close")} />
            </>
          )}
          <Row label={P.feed.search} onPress={() => go("search")} />
          {specialList.shared && <Row label={P.admin.leave(specialList.title)} danger onPress={() => open({ type: "leave" })} />}
        </View>
      </BottomPanel>

      <Sheet
        visible={sheet?.type === "leave"}
        onClose={close}
        actions={
          <>
            <CButton variant="secondary" label={P.admin.cancel} onPress={close} />
            <CButton
              variant="danger"
              disabled={mustHandOver && heir === null}
              label={mustHandOver && heirName ? P.admin.handOver(heirName) : P.admin.leaveNow}
              onPress={() => {
                leave(specialList.id, mustHandOver ? heir : null);
                close();
                router.replace("/special-lists");
              }}
            />
          </>
        }
      >
        <View style={styles.sheet}>
          <Title>{P.admin.leaveAsk(specialList.title)}</Title>
          {mustHandOver && (
            <>
              <Row label={P.admin.heir} chevron={false} />
              {others.map((member) => (
                <Row key={member.id} label={member.name} left={<Avatar name={member.name} ink={heir === member.id} />} onPress={() => setHeir(member.id)} chevron={false} />
              ))}
            </>
          )}
        </View>
      </Sheet>
    </>
  );
};

const createStyles = (s: Skin) =>
  StyleSheet.create({
    sheet: { flexGrow: 1, gap: s.spacing.tight, paddingBottom: s.spacing.stack },
  });
