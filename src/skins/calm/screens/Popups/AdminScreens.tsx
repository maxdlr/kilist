import ActionPanel, { type ActionPanelRequest } from "@/components/elements/ActionPanel";
import BottomPanel from "@/components/elements/BottomPanel";
import { PlusIcon } from "@/components/icons";
import { adminItem, changeMember, closeStep, editDates, editSettings, invite, pay } from "@/popups/actions";
import { popupCatalog, usePopup } from "@/popups/hooks";
import { daysUntil, freeNames, isAdmin, memberOf, money, paidBy, unboughtClaims } from "@/popups/selectors";
import type { Popup, PopupMember } from "@/popups/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CSwitch, CText, Screen } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import { router } from "expo-router";
import { ReactNode, useState } from "react";
import { ScrollView, Share, StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { DayField } from "./CreatePopup";
import { reasonText } from "./_components/eventText";
import { Actions, Avatar, Card, Chip, Chips, Field, Header, Label, Row, Title } from "./_components/ui";
import P from "./text";

const PRESETS = ["friends", "family", "gift", "custom"];
const TOGGLES = ["canAdd", "split", "showPrices", "hideBringers", "remind"] as const;
const QR_SIZE = 220;

const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

const AdminFrame = ({ popup, title, dock, children }: { popup: Popup | null; title: string; dock?: ReactNode; children: (popup: Popup) => ReactNode }) => {
  const styles = useSkinStyles(createStyles);
  if (!popup || !isAdmin(popup)) return <Header title={P.admin.title} />;
  return (
    <View style={styles.flex}>
      <Header title={title} line={popup.title} />
      <Screen padded={false} dock={dock}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {children(popup)}
        </ScrollView>
      </Screen>
    </View>
  );
};

const memberLine = (popup: Popup, member: PopupMember) => {
  if (member.id === popup.meId) return P.admin.you;
  const when = (at: string | null) => (at ? P.shortDay(at.slice(0, 10)) : "");
  if (member.status === "joined") {
    const items = popup.items.filter((item) => item.holderId === member.id).length;
    return P.admin.joinedLine(when(member.joinedAt), items);
  }
  if (member.onKilist) return P.admin.notifiedLine(when(member.invitedAt));
  return member.email ? P.admin.emailedLine(when(member.invitedAt)) : P.admin.waitingQr;
};

export const PeopleScreen = ({ popupId }: { popupId: number }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const popup = usePopup(popupId);
  const catalog = popupCatalog();
  const [selected, setSelected] = useState<number | null>(null);
  const [editing, setEditing] = useState<"rename" | "email" | "add" | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const target = popup ? memberOf(popup, selected) : undefined;

  const close = () => {
    setSelected(null);
    setEditing(null);
  };
  const startEdit = (mode: "rename" | "email" | "add") => {
    setName(mode === "rename" ? (target?.name ?? "") : "");
    setEmail(mode === "email" ? (target?.email ?? "") : "");
    setEditing(mode);
  };

  return (
    <AdminFrame popup={popup} title={P.admin.people}>
      {(popup) => {
        const people = popup.members.filter((member) => member.status === "joined" || member.status === "invited");
        const returned = target ? popup.items.filter((item) => item.status === "claimed" && item.holderId === target.id).map((item) => item.name) : [];
        return (
          <>
            {people.map((member) => (
              <Row
                key={member.id}
                label={member.name}
                detail={memberLine(popup, member)}
                left={<Avatar name={member.name} ink={member.id === popup.meId} />}
                right={member.role === "admin" ? <CText size={skin.type.caption} color={C.textSoft}>{P.create.admin}</CText> : undefined}
                onPress={member.id === popup.meId ? undefined : () => setSelected(member.id)}
              />
            ))}
            {popup.status !== "archived" && (
              <Row
                label={P.create.addName}
                left={
                  <View style={[styles.plus, { borderColor: C.fieldLine }]}>
                    <PlusIcon size={16} color={C.text} strokeWidth={2} />
                  </View>
                }
                onPress={() => startEdit("add")}
              />
            )}

            <BottomPanel visible={!!target && editing === null} onClose={close} dismissible>
              {target && (
                <View style={styles.sheet}>
                  <Row label={target.name} detail={memberLine(popup, target)} left={<Avatar name={target.name} size={44} />} />
                  {target.status === "invited" ? (
                    <>
                      <Row label={P.admin.changeEmail} onPress={() => startEdit("email")} />
                      <Row label={P.admin.rename} onPress={() => startEdit("rename")} />
                      <Row label={P.admin.remove(target.name)} danger onPress={() => (changeMember(popup.id, target.id, "remove"), close())} />
                      <View style={styles.grow} />
                      {!!target.email && (
                        <Actions>
                          <CButton label={P.admin.resend} onPress={() => (changeMember(popup.id, target.id, "resend"), close())} />
                        </Actions>
                      )}
                    </>
                  ) : (
                    <>
                      <Row
                        label={P.admin.alsoAdmin}
                        right={<CSwitch label={P.admin.alsoAdmin} value={target.role === "admin"} onChange={(value) => changeMember(popup.id, target.id, value ? "admin" : "member")} />}
                      />
                      <Row label={P.admin.rename} onPress={() => startEdit("rename")} />
                      <View style={styles.grow} />
                      <Card>
                        <Label>{P.admin.removeAsk(target.name)}</Label>
                        {returned.length > 0 && <CText size={skin.type.label}>{P.admin.returnsItems(returned.join(", "))}</CText>}
                        {popup.settings.split && <CText size={skin.type.label}>{P.admin.keepsPaid(P.amount(paidBy(popup, target.id), popup.currency))}</CText>}
                      </Card>
                      <Actions>
                        <CButton variant="danger" label={P.admin.remove(target.name)} onPress={() => (changeMember(popup.id, target.id, "remove"), close())} />
                      </Actions>
                    </>
                  )}
                </View>
              )}
            </BottomPanel>

            <BottomPanel visible={editing !== null} onClose={close} dismissible>
              <View style={styles.sheet}>
                <Title>{editing === "add" ? P.create.addName : editing === "email" ? P.admin.changeEmail : P.admin.rename}</Title>
                {editing !== "email" && <Field label={P.create.name} value={name} onChangeText={setName} maxLength={catalog?.limits.nameLength ?? 40} autoFocus />}
                {editing !== "rename" && (
                  <Field label={P.create.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoFocus={editing === "email"} />
                )}
                <View style={styles.grow} />
                <Actions>
                  <CButton
                    label={editing === "add" ? P.create.add(name.trim()) : P.admin.save}
                    disabled={editing === "email" ? !email.trim() : !name.trim()}
                    onPress={() => {
                      if (editing === "add") invite(popup.id, name.trim(), email.trim() || null);
                      else if (editing === "rename" && target) changeMember(popup.id, target.id, "rename", { name: name.trim() });
                      else if (editing === "email" && target) changeMember(popup.id, target.id, "email", { email: email.trim() });
                      close();
                    }}
                  />
                </Actions>
              </View>
            </BottomPanel>
          </>
        );
      }}
    </AdminFrame>
  );
};

export const SettingsScreen = ({ popupId }: { popupId: number }) => {
  const popup = usePopup(popupId);
  const catalog = popupCatalog();
  const styles = useSkinStyles(createStyles);
  const [welcome, setWelcome] = useState<string | null>(null);
  return (
    <AdminFrame popup={popup} title={P.admin.settings}>
      {(popup) => (
        <>
          <Chips>
            {PRESETS.map((preset) => (
              <Chip
                key={preset}
                label={P.admin.presets[preset] ?? preset}
                on={popup.preset === preset}
                onPress={() => editSettings(popup.id, { preset, ...(preset !== "custom" && catalog?.presets[preset] && { settings: catalog.presets[preset] }) })}
              />
            ))}
          </Chips>
          {TOGGLES.filter((key) => popup.shared || key !== "split").map((key) => (
            <Row
              key={key}
              label={P.admin.toggles[key] ?? key}
              right={<CSwitch label={P.admin.toggles[key] ?? key} value={popup.settings[key]} onChange={(value) => editSettings(popup.id, { preset: "custom", settings: { ...popup.settings, [key]: value } })} />}
            />
          ))}
          {welcome === null ? (
            <Row label={P.admin.welcome} detail={popup.welcome ?? undefined} onPress={() => setWelcome(popup.welcome ?? "")} />
          ) : (
            <View style={styles.inline}>
              <Field label={P.admin.welcome} value={welcome} onChangeText={setWelcome} maxLength={catalog?.limits.welcomeLength ?? 200} autoFocus multiline />
              <Actions>
                <CButton variant="secondary" label={P.admin.cancel} onPress={() => setWelcome(null)} />
                <CButton label={P.admin.save} onPress={() => (editSettings(popup.id, { welcome: welcome.trim() || null }), setWelcome(null))} />
              </Actions>
            </View>
          )}
          <Label>{P.admin.currency}</Label>
          <Chips>
            {(catalog?.limits.currencies ?? ["EUR"]).map((currency) => (
              <Chip key={currency} label={currency} on={popup.currency === currency} onPress={() => editSettings(popup.id, { currency })} />
            ))}
          </Chips>
        </>
      )}
    </AdminFrame>
  );
};

export const DatesScreen = ({ popupId }: { popupId: number }) => {
  const popup = usePopup(popupId);
  const styles = useSkinStyles(createStyles);
  const [startsOn, setStartsOn] = useState(popup?.startsOn ?? "");
  const [endsOn, setEndsOn] = useState(popup?.endsOn ?? "");
  const [asking, setAsking] = useState<ActionPanelRequest | null>(null);
  const dock = popup && [
    <CButton
      key="end"
      variant="secondary"
      label={P.admin.endNow}
      onPress={() =>
        setAsking({
          title: P.admin.endAsk(popup.title),
          message: "",
          cancelLabel: P.admin.cancel,
          actions: [{ label: P.admin.endNow, onPress: () => (closeStep(popup.id, "end"), router.back()) }],
        })
      }
    />,
    <CButton key="save" label={P.admin.save} onPress={() => (editDates(popup.id, startsOn, endsOn), router.back())} />,
  ];
  return (
    <AdminFrame popup={popup} title={P.admin.dates} dock={dock}>
      {() => (
        <>
          <View style={styles.dates}>
            <DayField label={P.admin.starts} day={startsOn} onChange={(day) => (setStartsOn(day), day > endsOn && setEndsOn(day))} />
            <DayField label={P.admin.ends} day={endsOn} onChange={setEndsOn} min={startsOn} />
          </View>
          <Chips>
            <Chip label={P.admin.plusDay} on={false} onPress={() => setEndsOn(addDays(endsOn, 1))} />
            <Chip label={P.admin.plusWeek} on={false} onPress={() => setEndsOn(addDays(endsOn, 7))} />
          </Chips>
          <ActionPanel request={asking} onClose={() => setAsking(null)} />
        </>
      )}
    </AdminFrame>
  );
};

export const CloseScreen = ({ popupId }: { popupId: number }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const popup = usePopup(popupId);
  const [asking, setAsking] = useState<ActionPanelRequest | null>(null);
  const confirmDelete = (popup: Popup) =>
    setAsking({
      title: P.admin.deleteAsk(popup.title),
      message: "",
      cancelLabel: P.admin.cancel,
      actions: [{ label: P.admin.deleteIt(popup.title), onPress: () => (closeStep(popup.id, "delete"), router.replace("/popups")) }],
    });
  const dock =
    popup?.status === "counting" ? (
      <CButton label={P.admin.countAll} disabled={unboughtClaims(popup).length > 0} onPress={() => (closeStep(popup.id, "count"), router.back())} />
    ) : popup?.status === "open" ? (
      <CButton variant="secondary" label={P.admin.endNow} onPress={() => (closeStep(popup.id, "end"), router.back())} />
    ) : undefined;
  return (
    <AdminFrame popup={popup} title={P.admin.close} dock={dock}>
      {(popup) => {
        const name = (id: number) => (id === popup.meId ? P.feed.you : (memberOf(popup, id)?.name ?? P.list.hidden));
        const open = money(popup).debts.filter((debt) => debt.open > 0);
        const claims = unboughtClaims(popup);
        return (
          <>
            {popup.status === "counting" && (
              <>
                <Label>{P.admin.neverBought(claims.length)}</Label>
                {claims.map((item) => (
                  <Card key={item.id}>
                    <Row label={`${item.name} · ${memberOf(popup, item.holderId)?.name ?? ""}`} right={<CText color={C.textSoft}>{item.estimate ? P.estimate(item.estimate, popup.currency) : ""}</CText>} />
                    <Actions>
                      <CButton variant="secondary" label={P.admin.drop} onPress={() => adminItem(popup.id, item.id, "drop")} />
                      <CButton label={P.admin.count(P.amount(item.estimate ?? 0, popup.currency))} onPress={() => adminItem(popup.id, item.id, "count")} />
                    </Actions>
                  </Card>
                ))}
              </>
            )}
            {popup.status === "settling" && (
              <>
                <Label>{P.admin.stillOpen(Math.max(0, -daysUntil(popup.endsOn)))}</Label>
                {open.map((debt) => {
                  const request = popup.payments.find((payment) => payment.status === "claimed" && payment.kind === "cancel" && payment.fromId === debt.fromId && payment.toId === debt.toId);
                  const detail = request
                    ? `${P.amount(debt.open, popup.currency)} · ${P.admin.cancelledWith(reasonText(request.reason) ?? "")}`
                    : `${P.amount(debt.open, popup.currency)}${debt.open < debt.amount ? ` · ${P.admin.partPaid}` : ""}`;
                  return (
                    <Row
                      key={`${debt.fromId}-${debt.toId}`}
                      label={`${name(debt.fromId)} → ${name(debt.toId)}`}
                      detail={detail}
                      left={<Avatar name={memberOf(popup, debt.fromId)?.name} />}
                      right={
                        request ? (
                          <CButton small variant="secondary" label={P.admin.accept} onPress={() => pay(popup.id, { kind: "outside", fromId: debt.fromId, toId: debt.toId })} />
                        ) : (
                          <CButton small variant="secondary" label={P.admin.settledOutside} onPress={() => pay(popup.id, { kind: "outside", fromId: debt.fromId, toId: debt.toId })} />
                        )
                      }
                    />
                  );
                })}
                <Row label={P.admin.archiveNow} detail={P.admin.archiveLine} onPress={() => (closeStep(popup.id, "archive"), router.back())} />
              </>
            )}
            <Row label={P.admin.deleteIt(popup.title)} danger onPress={() => confirmDelete(popup)} />
            <CText size={skin.type.caption} color={C.textFaint}>
              {""}
            </CText>
            <ActionPanel request={asking} onClose={() => setAsking(null)} />
          </>
        );
      }}
    </AdminFrame>
  );
};

export const QrScreen = ({ popupId }: { popupId: number }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const popup = usePopup(popupId);
  const base = popupCatalog()?.webUrl;
  const link = popup?.code ? (base ? `${base}/${popup.code}` : popup.code) : null;
  const code = popup?.code ? `${popup.code.slice(0, 3)}-${popup.code.slice(3)}` : "";
  return (
    <AdminFrame
      popup={popup}
      title={P.admin.qr}
      dock={link ? <CButton label={P.admin.share} onPress={() => Share.share({ message: `${popup?.title}: ${link}` })} /> : undefined}
    >
      {(popup) => (
        <>
          {link && (
            <View style={[styles.qr, { backgroundColor: C.card }]}>
              <QRCode value={link} size={QR_SIZE} color={C.text} backgroundColor={C.card} />
            </View>
          )}
          <CText weight="medium" size={skin.type.headline} style={styles.center}>
            {code}
          </CText>
          {freeNames(popup).length > 0 && (
            <CText size={skin.type.label} color={C.textSoft} style={styles.center}>
              {P.admin.freeNames(freeNames(popup).map((member) => member.name))}
            </CText>
          )}
        </>
      )}
    </AdminFrame>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: C.ground },
    scroll: { gap: s.spacing.tight, paddingHorizontal: s.spacing.gutter, paddingBottom: s.spacing.section },
    sheet: { flexGrow: 1, gap: s.spacing.small, paddingBottom: s.spacing.stack },
    grow: { flex: 1 },
    plus: { alignItems: "center", borderRadius: 16, borderWidth: 1, height: 32, justifyContent: "center", width: 32 },
    inline: { gap: s.spacing.small, paddingVertical: s.spacing.small },
    dates: { flexDirection: "row", gap: s.spacing.inline, marginBottom: s.spacing.stack },
    qr: { alignSelf: "center", borderRadius: 16, marginVertical: s.spacing.section, padding: s.spacing.stack },
    center: { textAlign: "center" },
  });
