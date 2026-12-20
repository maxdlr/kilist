import { answerPayment, pay } from "@/special-lists/actions";
import { specialListCatalog } from "@/special-lists/hooks";
import { isAdmin, liveItems, memberOf, money } from "@/special-lists/selectors";
import type { SpecialList, SpecialListDebt } from "@/special-lists/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CText } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import P from "../text";
import { reasonText } from "./eventText";
import { Actions, Avatar, BigAmount, Card, Chip, Chips, Field, Keypad, Label, Row, Sheet, Stat, Title, typedOf, useKeypad } from "./ui";

export type MoneySheet = { type: "pay" | "part" | "cancel" | "settle"; debt: SpecialListDebt & { available: number } };

const name = (specialList: SpecialList, id: number) => (id === specialList.meId ? P.feed.you : (memberOf(specialList, id)?.name ?? P.list.hidden));

export const WhoPays = ({ specialList, onSheet }: { specialList: SpecialList; onSheet: (sheet: MoneySheet) => void }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const { debts } = money(specialList);
  if (debts.length === 0) return null;
  const sheetFor = (debt: (typeof debts)[number]): MoneySheet | null => {
    if (specialList.status !== "settling" || debt.available <= 0) return null;
    if (debt.fromId === specialList.meId) return { type: "pay", debt };
    if (debt.toId === specialList.meId || isAdmin(specialList)) return { type: "settle", debt };
    return null;
  };
  return (
    <Card>
      <Label>{P.money.whoPays}</Label>
      {debts.map((debt) => {
        const sheet = sheetFor(debt);
        return (
        <Row
          key={`${debt.fromId}-${debt.toId}`}
          onPress={sheet ? () => onSheet(sheet) : undefined}
          chevron={false}
          label={`${name(specialList, debt.fromId)} → ${name(specialList, debt.toId)}`}
          detail={debt.open === 0 ? P.money.settled : debt.pending > 0 ? P.money.waiting : debt.open < debt.amount ? P.money.open(P.amount(debt.open, specialList.currency)) : undefined}
          left={<Avatar name={memberOf(specialList, debt.fromId)?.name} ink={debt.fromId === specialList.meId} />}
          right={
            <CText weight="medium" size={skin.type.body} color={debt.open === 0 ? C.textSoft : C.text} style={debt.open === 0 && { textDecorationLine: "line-through" }}>
              {P.amount(debt.amount, specialList.currency)}
            </CText>
          }
        />
        );
      })}
    </Card>
  );
};

export const ArchivedSummary = ({ specialList }: { specialList: SpecialList }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const items = liveItems(specialList);
  const total = items.filter((item) => item.status === "bought").reduce((sum, item) => sum + (item.price ?? 0), 0);
  const counts = new Map<string, number>();
  for (const event of specialList.events) {
    if (event.kind !== "bought" && event.kind !== "item.bought") continue;
    const key = (event.data?.name ?? "").toLowerCase();
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const [top, times] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  return (
    <Card>
      <Title>{P.money.summaryTitle(specialList.title)}</Title>
      <View style={{ flexDirection: "row", gap: skin.spacing.inline }}>
        <Stat value={String(items.length)} label={P.money.summaryItems} />
        <Stat value={P.amount(total, specialList.currency)} label={P.money.summarySpent} />
        <Stat value={String(specialList.events.length)} label={P.money.summaryEvents} />
      </View>
      {times > 1 && (
        <CText size={skin.type.label} color={C.textSoft}>
          {P.money.mostBought(top, times)}
        </CText>
      )}
    </Card>
  );
};

export const OwePanel = ({ specialList, onSheet }: { specialList: SpecialList; onSheet: (sheet: MoneySheet) => void }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const { mine, share, paid } = money(specialList);
  const debt = mine[0];
  if (!debt) return null;
  return (
    <View style={styles.pinned}>
      <CText size={skin.type.label} color={C.textSoft}>
        {P.money.shareLine(P.amount(share, specialList.currency), P.amount(paid.get(specialList.meId) ?? 0, specialList.currency))}
      </CText>
      <View style={styles.titleRow}>
        <CText weight="medium" size={skin.type.lead}>
          {P.money.youOwe(name(specialList, debt.toId))}
        </CText>
        <CText weight="medium" size={skin.type.lead}>
          {P.amount(debt.available, specialList.currency)}
        </CText>
      </View>
      <Actions>
        <CButton variant="secondary" label={P.money.part} onPress={() => onSheet({ type: "part", debt })} />
        <CButton label={P.money.paid} onPress={() => onSheet({ type: "pay", debt })} />
      </Actions>
      <CButton variant="text" label={P.money.cancelDebt} onPress={() => onSheet({ type: "cancel", debt })} />
    </View>
  );
};

export const NeedsYouPanel = ({ specialList }: { specialList: SpecialList }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const { needsMe } = money(specialList);
  const payment = needsMe[0];
  if (!payment) return null;
  const who = name(specialList, payment.fromId);
  const amount = P.amount(payment.amount, specialList.currency);
  const cancel = payment.kind === "cancel";
  return (
    <View style={styles.pinned}>
      <Label>{P.money.needsYou(1, needsMe.length)}</Label>
      <CText weight="medium" size={skin.type.lead}>
        {cancel ? P.money.acceptReason(who, amount) : P.money.didArrive(who, amount)}
      </CText>
      <CText size={skin.type.label} color={C.textSoft}>
        {cancel ? P.quote(reasonText(payment.reason) ?? "") : [payment.method ? P.money.methods[payment.method] : null, P.time(payment.at)].filter(Boolean).join(" · ")}
      </CText>
      <Actions>
        <CButton variant="secondary" label={cancel ? P.money.refuse : P.money.notYet} onPress={() => answerPayment(specialList.id, payment.id, false)} />
        <CButton label={cancel ? P.money.accept : P.money.received} onPress={() => answerPayment(specialList.id, payment.id, true)} />
      </Actions>
    </View>
  );
};

export const MoneySheets = ({ specialList, sheet, close }: { specialList: SpecialList; sheet: MoneySheet | null; close: () => void }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const catalog = specialListCatalog();
  const keypad = useKeypad(null);
  const [method, setMethod] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [text, setText] = useState("");
  const debt = sheet?.debt;

  const [opened, setOpened] = useState<MoneySheet | null>(null);
  if (sheet !== opened) {
    setOpened(sheet);
    if (sheet) {
      keypad.set(typedOf(sheet.type === "part" ? null : sheet.debt.available));
      setMethod(null);
      setReason(null);
      setText("");
    }
  }

  if (!debt) return null;
  const to = name(specialList, debt.toId);
  const from = name(specialList, debt.fromId);
  const full = P.amount(debt.available, specialList.currency);
  const done = (action: () => void) => {
    action();
    close();
  };

  return (
    <>
      <Sheet
        visible={sheet?.type === "pay"}
        onClose={close}
        actions={<CButton label={P.money.yesPaid(full)} onPress={() => done(() => pay(specialList.id, { kind: "pay", toId: debt.toId, amount: debt.available, method }))} />}
      >
        <View style={styles.sheet}>
          <Title>{P.money.paidTitle(to, full)}</Title>
          <Label>{P.money.how}</Label>
          <Chips>
            {(catalog?.payMethods ?? ["transfer", "cash", "app", "other"]).map((code) => (
              <Chip key={code} label={P.money.methods[code] ?? code} on={method === code} onPress={() => setMethod(code)} />
            ))}
          </Chips>
        </View>
      </Sheet>

      <Sheet
        visible={sheet?.type === "settle"}
        onClose={close}
        actions={
          <>
            <CButton variant="secondary" label={P.admin.cancel} onPress={close} />
            <CButton label={P.admin.settledOutside} onPress={() => done(() => pay(specialList.id, { kind: "outside", fromId: debt.fromId, toId: debt.toId }))} />
          </>
        }
      >
        <View style={styles.sheet}>
          <Title>{P.money.settleTitle(from, to, full)}</Title>
        </View>
      </Sheet>

      <Sheet
        visible={sheet?.type === "part"}
        onClose={close}
        actions={
          <CButton
            label={P.money.payNow(P.amount(keypad.cents, specialList.currency))}
            disabled={keypad.cents <= 0 || keypad.cents > debt.available}
            onPress={() => done(() => pay(specialList.id, { kind: "pay", toId: debt.toId, amount: keypad.cents }))}
          />
        }
      >
        <View style={styles.sheet}>
          <Title>{P.money.partTitle(full)}</Title>
          <CText size={skin.type.label} color={C.textSoft} style={styles.center}>
            {`${P.feed.you} → ${to}`}
          </CText>
          <BigAmount value={P.amount(keypad.cents, specialList.currency)} />
          <CText size={skin.type.label} color={C.textSoft} style={styles.center}>
            {P.money.stays(P.amount(Math.max(0, debt.available - keypad.cents), specialList.currency))}
          </CText>
          <Keypad onKey={keypad.press} />
        </View>
      </Sheet>

      <Sheet
        visible={sheet?.type === "cancel"}
        onClose={close}
        actions={
          <CButton
            label={P.money.sendReason}
            disabled={!reason && !text.trim()}
            onPress={() => done(() => pay(specialList.id, { kind: "cancel", toId: debt.toId, reason: reason ?? text.trim() }))}
          />
        }
      >
        <View style={styles.sheet}>
          <Title>{P.money.cancelTitle(full, to)}</Title>
          <Field label={P.money.reasonPlaceholder} value={text} onChangeText={(value) => (setText(value), setReason(null))} maxLength={catalog?.limits.reasonLength ?? 200} multiline />
          <Chips>
            {(catalog?.cancelReasons ?? ["evenOtherWay", "gift"]).map((code) => (
              <Chip key={code} label={P.money.reasons[code] ?? code} on={reason === code} onPress={() => (setReason(code), setText(""))} />
            ))}
          </Chips>
        </View>
      </Sheet>
    </>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    sheet: { flexGrow: 1, gap: s.spacing.stack, paddingBottom: s.spacing.stack },
    center: { textAlign: "center" },
    titleRow: { alignItems: "baseline", flexDirection: "row", justifyContent: "space-between" },
    pinned: {
      backgroundColor: C.card,
      borderTopLeftRadius: s.shape.radius + 10,
      borderTopRightRadius: s.shape.radius + 10,
      borderColor: C.line,
      borderWidth: s.shape.border,
      gap: s.spacing.small,
      paddingHorizontal: s.spacing.gutter,
      paddingTop: s.spacing.stack,
      paddingBottom: s.spacing.small,
    },
  });
