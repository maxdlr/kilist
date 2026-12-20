import BottomPanel from "@/components/elements/BottomPanel";
import { answerPayment, pay } from "@/popups/actions";
import { popupCatalog } from "@/popups/hooks";
import { liveItems, memberOf, money } from "@/popups/selectors";
import type { Popup, PopupDebt } from "@/popups/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CText } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import P from "../text";
import { reasonText } from "./eventText";
import { Actions, Avatar, BigAmount, Card, Chip, Chips, Field, Keypad, Label, Row, Stat, Title, typedOf, useKeypad } from "./ui";

export type MoneySheet = { type: "pay" | "part" | "cancel"; debt: PopupDebt & { available: number } };

const name = (popup: Popup, id: number) => (id === popup.meId ? P.feed.you : (memberOf(popup, id)?.name ?? P.list.hidden));

export const WhoPays = ({ popup }: { popup: Popup }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const { debts } = money(popup);
  if (debts.length === 0) return null;
  return (
    <Card>
      <Label>{P.money.whoPays}</Label>
      {debts.map((debt) => (
        <Row
          key={`${debt.fromId}-${debt.toId}`}
          label={`${name(popup, debt.fromId)} → ${name(popup, debt.toId)}`}
          detail={debt.open === 0 ? P.money.settled : debt.pending > 0 ? P.money.waiting : debt.open < debt.amount ? P.money.open(P.amount(debt.open, popup.currency)) : undefined}
          left={<Avatar name={memberOf(popup, debt.fromId)?.name} ink={debt.fromId === popup.meId} />}
          right={
            <CText weight="medium" size={skin.type.body} color={debt.open === 0 ? C.textSoft : C.text} style={debt.open === 0 && { textDecorationLine: "line-through" }}>
              {P.amount(debt.amount, popup.currency)}
            </CText>
          }
        />
      ))}
    </Card>
  );
};

export const ArchivedSummary = ({ popup }: { popup: Popup }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const items = liveItems(popup);
  const total = items.filter((item) => item.status === "bought").reduce((sum, item) => sum + (item.price ?? 0), 0);
  const counts = new Map<string, number>();
  for (const event of popup.events) {
    if (event.kind !== "bought" && event.kind !== "item.bought") continue;
    const key = (event.data?.name ?? "").toLowerCase();
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const [top, times] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  return (
    <Card>
      <Title>{P.money.summaryTitle(popup.title)}</Title>
      <View style={{ flexDirection: "row", gap: skin.spacing.inline }}>
        <Stat value={String(items.length)} label={P.money.summaryItems} />
        <Stat value={P.amount(total, popup.currency)} label={P.money.summarySpent} />
        <Stat value={String(popup.events.length)} label={P.money.summaryEvents} />
      </View>
      {times > 1 && (
        <CText size={skin.type.label} color={C.textSoft}>
          {P.money.mostBought(top, times)}
        </CText>
      )}
    </Card>
  );
};

export const OwePanel = ({ popup, onSheet }: { popup: Popup; onSheet: (sheet: MoneySheet) => void }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const { mine, share, paid } = money(popup);
  const debt = mine[0];
  if (!debt) return null;
  return (
    <View style={styles.pinned}>
      <CText size={skin.type.label} color={C.textSoft}>
        {P.money.shareLine(P.amount(share, popup.currency), P.amount(paid.get(popup.meId) ?? 0, popup.currency))}
      </CText>
      <View style={styles.titleRow}>
        <CText weight="medium" size={skin.type.lead}>
          {P.money.youOwe(name(popup, debt.toId))}
        </CText>
        <CText weight="medium" size={skin.type.lead}>
          {P.amount(debt.available, popup.currency)}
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

export const NeedsYouPanel = ({ popup }: { popup: Popup }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const { needsMe } = money(popup);
  const payment = needsMe[0];
  if (!payment) return null;
  const who = name(popup, payment.fromId);
  const amount = P.amount(payment.amount, popup.currency);
  const cancel = payment.kind === "cancel";
  return (
    <View style={styles.pinned}>
      <Label>{P.money.needsYou(1, needsMe.length)}</Label>
      <CText weight="medium" size={skin.type.lead}>
        {cancel ? P.money.acceptReason(who, amount) : P.money.didArrive(who, amount)}
      </CText>
      <CText size={skin.type.label} color={C.textSoft}>
        {cancel ? `“${reasonText(payment.reason) ?? ""}”` : [payment.method ? P.money.methods[payment.method] : null, P.time(payment.at)].filter(Boolean).join(" · ")}
      </CText>
      <Actions>
        <CButton variant="secondary" label={cancel ? P.money.refuse : P.money.notYet} onPress={() => answerPayment(popup.id, payment.id, false)} />
        <CButton label={cancel ? P.money.accept : P.money.received} onPress={() => answerPayment(popup.id, payment.id, true)} />
      </Actions>
    </View>
  );
};

export const MoneySheets = ({ popup, sheet, close }: { popup: Popup; sheet: MoneySheet | null; close: () => void }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const catalog = popupCatalog();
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
  const to = name(popup, debt.toId);
  const full = P.amount(debt.available, popup.currency);
  const done = (action: () => void) => {
    action();
    close();
  };

  return (
    <>
      <BottomPanel visible={sheet?.type === "pay"} onClose={close} dismissible>
        <View style={styles.sheet}>
          <Title>{P.money.paidTitle(to, full)}</Title>
          <Label>{P.money.how}</Label>
          <Chips>
            {(catalog?.payMethods ?? ["transfer", "cash", "app", "other"]).map((code) => (
              <Chip key={code} label={P.money.methods[code] ?? code} on={method === code} onPress={() => setMethod(code)} />
            ))}
          </Chips>
          <View style={styles.grow} />
          <Actions>
            <CButton label={P.money.yesPaid(full)} onPress={() => done(() => pay(popup.id, { kind: "pay", toId: debt.toId, amount: debt.available, method }))} />
          </Actions>
        </View>
      </BottomPanel>

      <BottomPanel visible={sheet?.type === "part"} onClose={close} dismissible>
        <View style={styles.sheet}>
          <Title>{P.money.partTitle(full)}</Title>
          <CText size={skin.type.label} color={C.textSoft} style={styles.center}>
            {`${P.feed.you} → ${to}`}
          </CText>
          <BigAmount value={P.amount(keypad.cents, popup.currency)} />
          <CText size={skin.type.label} color={C.textSoft} style={styles.center}>
            {P.money.stays(P.amount(Math.max(0, debt.available - keypad.cents), popup.currency))}
          </CText>
          <Keypad onKey={keypad.press} />
          <Actions>
            <CButton
              label={P.money.payNow(P.amount(keypad.cents, popup.currency))}
              disabled={keypad.cents <= 0 || keypad.cents > debt.available}
              onPress={() => done(() => pay(popup.id, { kind: "pay", toId: debt.toId, amount: keypad.cents }))}
            />
          </Actions>
        </View>
      </BottomPanel>

      <BottomPanel visible={sheet?.type === "cancel"} onClose={close} dismissible>
        <View style={styles.sheet}>
          <Title>{P.money.cancelTitle(full, to)}</Title>
          <Field label={P.money.reasonPlaceholder} value={text} onChangeText={(value) => (setText(value), setReason(null))} maxLength={catalog?.limits.reasonLength ?? 200} multiline />
          <Chips>
            {(catalog?.cancelReasons ?? ["evenOtherWay", "gift"]).map((code) => (
              <Chip key={code} label={P.money.reasons[code] ?? code} on={reason === code} onPress={() => (setReason(code), setText(""))} />
            ))}
          </Chips>
          <View style={styles.grow} />
          <Actions>
            <CButton
              label={P.money.sendReason}
              disabled={!reason && !text.trim()}
              onPress={() => done(() => pay(popup.id, { kind: "cancel", toId: debt.toId, reason: reason ?? text.trim() }))}
            />
          </Actions>
        </View>
      </BottomPanel>
    </>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    sheet: { flexGrow: 1, gap: s.spacing.stack, paddingBottom: s.spacing.stack },
    grow: { flex: 1 },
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
