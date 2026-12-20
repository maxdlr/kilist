import ActionPanel, { type ActionPanelRequest } from "@/components/elements/ActionPanel";
import QrCode from "@/components/elements/QrCode";
import { CheckIcon, PlusIcon, XmarkIcon } from "@/components/icons";
import { adminItem, changeMember, closeStep, editDates, editSettings, invite, pay } from "@/special-lists/actions";
import { specialListCatalog, useSpecialList } from "@/special-lists/hooks";
import { daysUntil, freeNames, isAdmin, memberOf, money, paidBy, unboughtClaims } from "@/special-lists/selectors";
import type { SpecialList, SpecialListMember } from "@/special-lists/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CSwitch, CText, Screen } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import { router } from "expo-router";
import { ReactNode, useState } from "react";
import { ScrollView, Share, StyleSheet, View } from "react-native";
import { DayField } from "./CreateSpecialList";
import { reasonText } from "./_components/eventText";
import { Actions, Avatar, Card, Chip, Chips, Field, Header, Label, Row, Sheet, Title } from "./_components/ui";
import P from "./text";

const PRESETS = ["friends", "family", "gift", "custom"];
const TOGGLES = ["canAdd", "split", "showPrices", "hideBringers", "remind"] as const;
const QR_SIZE = 220;

const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

const AdminFrame = ({
  specialList,
  title,
  dock,
  sheets,
  children,
}: {
  specialList: SpecialList | null;
  title: string;
  dock?: ReactNode;
  sheets?: (specialList: SpecialList) => ReactNode;
  children: (specialList: SpecialList) => ReactNode;
}) => {
  const styles = useSkinStyles(createStyles);
  if (!specialList || !isAdmin(specialList)) return <Header title={P.admin.title} />;
  return (
    <View style={styles.flex}>
      <Header title={title} line={specialList.title} />
      <Screen padded={false} dock={dock}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {children(specialList)}
        </ScrollView>
      </Screen>
      {sheets?.(specialList)}
    </View>
  );
};

const memberLine = (specialList: SpecialList, member: SpecialListMember) => {
  if (member.id === specialList.meId) return P.admin.you;
  const when = (at: string | null) => (at ? P.shortDay(at.slice(0, 10)) : "");
  if (member.status === "joined") {
    const items = specialList.items.filter((item) => item.holderId === member.id).length;
    return P.admin.joinedLine(when(member.joinedAt), items);
  }
  if (member.onKilist) return P.admin.notifiedLine(when(member.invitedAt));
  return member.email ? P.admin.emailedLine(when(member.invitedAt)) : P.admin.waitingQr;
};

export const PeopleScreen = ({ specialListId }: { specialListId: number }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const specialList = useSpecialList(specialListId);
  const catalog = specialListCatalog();
  const [selected, setSelected] = useState<number | null>(null);
  const [removing, setRemoving] = useState(false);
  const [editing, setEditing] = useState<"rename" | "email" | "add" | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const target = specialList ? memberOf(specialList, selected) : undefined;

  const close = () => {
    setSelected(null);
    setEditing(null);
    setRemoving(false);
  };
  const startEdit = (mode: "rename" | "email" | "add") => {
    setName(mode === "rename" ? (target?.name ?? "") : "");
    setEmail(mode === "email" ? (target?.email ?? "") : "");
    setEditing(mode);
  };

  return (
    <AdminFrame
      specialList={specialList}
      title={P.admin.people}
      sheets={(specialList) => {
        const returned = target ? specialList.items.filter((item) => item.status === "claimed" && item.holderId === target.id).map((item) => item.name) : [];
        return (
          <>
            <Sheet
              visible={!!target && editing === null && !removing}
              onClose={close}
              actions={target?.status === "invited" && !!target.email && <CButton label={P.admin.resend} onPress={() => (changeMember(specialList.id, target.id, "resend"), close())} />}
            >
              {target && (
                <View style={styles.sheet}>
                  <Row label={target.name} detail={memberLine(specialList, target)} left={<Avatar name={target.name} size={44} />} />
                  {target.status === "invited" ? (
                    <Row label={target.email ? P.admin.changeEmail : P.admin.addEmail} onPress={() => startEdit("email")} />
                  ) : (
                    <Row
                      label={P.admin.alsoAdmin}
                      right={<CSwitch label={P.admin.alsoAdmin} value={target.role === "admin"} onChange={(value) => changeMember(specialList.id, target.id, value ? "admin" : "member")} />}
                    />
                  )}
                  <Row label={P.admin.rename} onPress={() => startEdit("rename")} />
                  <Row label={P.admin.remove(target.name)} danger onPress={() => setRemoving(true)} />
                </View>
              )}
            </Sheet>

            <Sheet
              visible={!!target && removing}
              onClose={close}
              actions={
                target && (
                  <>
                    <CButton variant="secondary" label={P.admin.cancel} onPress={close} />
                    <CButton variant="danger" label={P.admin.remove(target.name)} onPress={() => (changeMember(specialList.id, target.id, "remove"), close())} />
                  </>
                )
              }
            >
              {target && (
                <View style={styles.sheet}>
                  <Title>{P.admin.removeAsk(target.name)}</Title>
                  {returned.length > 0 && <CText size={skin.type.label}>{P.admin.returnsItems(returned.join(", "))}</CText>}
                  {target.status === "joined" && specialList.settings.split && (
                    <CText size={skin.type.label}>{P.admin.keepsPaid(P.amount(paidBy(specialList, target.id), specialList.currency))}</CText>
                  )}
                </View>
              )}
            </Sheet>

            <Sheet
              visible={editing !== null}
              onClose={close}
              actions={
                <CButton
                  label={editing === "add" ? P.create.add(name.trim()) : P.admin.save}
                  disabled={editing === "email" ? !email.trim() : !name.trim()}
                  onPress={() => {
                    if (editing === "add") invite(specialList.id, name.trim(), email.trim() || null);
                    else if (editing === "rename" && target) changeMember(specialList.id, target.id, "rename", { name: name.trim() });
                    else if (editing === "email" && target) changeMember(specialList.id, target.id, "email", { email: email.trim() });
                    close();
                  }}
                />
              }
            >
              <View style={styles.sheet}>
                <Title>{editing === "add" ? P.create.addName : editing === "email" ? (target?.email ? P.admin.changeEmail : P.admin.addEmail) : P.admin.rename}</Title>
                {editing !== "email" && <Field label={P.create.name} value={name} onChangeText={setName} maxLength={catalog?.limits.nameLength ?? 40} autoFocus />}
                {editing !== "rename" && (
                  <Field label={P.create.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoFocus={editing === "email"} />
                )}
              </View>
            </Sheet>
          </>
        );
      }}
    >
      {(specialList) => {
        const people = specialList.members.filter((member) => member.status === "joined" || member.status === "invited");
        return (
          <>
            {people.map((member) => (
              <Row
                key={member.id}
                label={member.name}
                detail={memberLine(specialList, member)}
                left={<Avatar name={member.name} ink={member.id === specialList.meId} />}
                right={member.role === "admin" ? <CText size={skin.type.caption} color={C.textSoft}>{P.create.admin}</CText> : undefined}
                onPress={member.id === specialList.meId ? undefined : () => setSelected(member.id)}
              />
            ))}
            {specialList.status !== "archived" && (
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
          </>
        );
      }}
    </AdminFrame>
  );
};

export const SettingsScreen = ({ specialListId }: { specialListId: number }) => {
  const specialList = useSpecialList(specialListId);
  const catalog = specialListCatalog();
  const styles = useSkinStyles(createStyles);
  const [welcome, setWelcome] = useState<string | null>(null);
  return (
    <AdminFrame
      specialList={specialList}
      title={P.admin.settings}
      sheets={(specialList) => (
        <Sheet
          visible={welcome !== null}
          onClose={() => setWelcome(null)}
          actions={
            <>
              <CButton
                variant="secondary"
                accessibilityLabel={P.admin.clear}
                icon={(color) => <XmarkIcon size={22} color={color} strokeWidth={1.8} />}
                onPress={() => setWelcome("")}
              />
              <CButton
                accessibilityLabel={P.admin.save}
                icon={(color) => <CheckIcon size={22} color={color} strokeWidth={2} />}
                onPress={() => (editSettings(specialList.id, { welcome: welcome?.trim() || null }), setWelcome(null))}
              />
            </>
          }
        >
          <View style={styles.sheet}>
            <Field label={P.admin.welcome} value={welcome ?? ""} onChangeText={setWelcome} maxLength={catalog?.limits.welcomeLength ?? 200} autoFocus multiline />
          </View>
        </Sheet>
      )}
    >
      {(specialList) => (
        <>
          <Chips>
            {PRESETS.map((preset) => (
              <Chip
                key={preset}
                label={P.admin.presets[preset] ?? preset}
                on={specialList.preset === preset}
                onPress={() => editSettings(specialList.id, { preset, ...(preset !== "custom" && catalog?.presets[preset] && { settings: catalog.presets[preset] }) })}
              />
            ))}
          </Chips>
          {TOGGLES.filter((key) => specialList.shared || key !== "split").map((key) => (
            <Row
              key={key}
              label={P.admin.toggles[key] ?? key}
              right={<CSwitch label={P.admin.toggles[key] ?? key} value={specialList.settings[key]} onChange={(value) => editSettings(specialList.id, { preset: "custom", settings: { ...specialList.settings, [key]: value } })} />}
            />
          ))}
          <Row label={P.admin.welcome} detail={specialList.welcome ?? undefined} onPress={() => setWelcome(specialList.welcome ?? "")} />
          <Label>{P.admin.currency}</Label>
          <Chips>
            {(catalog?.limits.currencies ?? ["EUR"]).map((currency) => (
              <Chip key={currency} label={currency} on={specialList.currency === currency} onPress={() => editSettings(specialList.id, { currency })} />
            ))}
          </Chips>
        </>
      )}
    </AdminFrame>
  );
};

export const DatesScreen = ({ specialListId }: { specialListId: number }) => {
  const specialList = useSpecialList(specialListId);
  const styles = useSkinStyles(createStyles);
  const [startsOn, setStartsOn] = useState(specialList?.startsOn ?? "");
  const [endsOn, setEndsOn] = useState(specialList?.endsOn ?? "");
  const [asking, setAsking] = useState<ActionPanelRequest | null>(null);
  const dock = specialList && [
    <CButton
      key="end"
      variant="secondary"
      label={P.admin.endNow}
      onPress={() =>
        setAsking({
          title: P.admin.endAsk(specialList.title),
          cancelLabel: P.admin.cancel,
          actions: [{ label: P.admin.endNow, onPress: () => (closeStep(specialList.id, "end"), router.back()) }],
        })
      }
    />,
    <CButton key="save" label={P.admin.save} onPress={() => (editDates(specialList.id, startsOn, endsOn), router.back())} />,
  ];
  return (
    <AdminFrame specialList={specialList} title={P.admin.dates} dock={dock} sheets={() => <ActionPanel request={asking} onClose={() => setAsking(null)} />}>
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
        </>
      )}
    </AdminFrame>
  );
};

export const CloseScreen = ({ specialListId }: { specialListId: number }) => {
  const C = useCalmColors();
  const specialList = useSpecialList(specialListId);
  const [asking, setAsking] = useState<ActionPanelRequest | null>(null);
  const confirmDelete = (specialList: SpecialList) =>
    setAsking({
      title: P.admin.deleteAsk(specialList.title),
      cancelLabel: P.admin.cancel,
      actions: [{ label: P.admin.deleteIt(specialList.title), onPress: () => (closeStep(specialList.id, "delete"), router.replace("/special-lists")) }],
    });
  const dock =
    specialList?.status === "counting" ? (
      <CButton label={P.admin.countAll} disabled={unboughtClaims(specialList).length > 0} onPress={() => (closeStep(specialList.id, "count"), router.back())} />
    ) : specialList?.status === "open" ? (
      <CButton
        variant="secondary"
        label={P.admin.endNow}
        onPress={() =>
          setAsking({
            title: P.admin.endAsk(specialList.title),
            cancelLabel: P.admin.cancel,
            actions: [{ label: P.admin.endNow, onPress: () => (closeStep(specialList.id, "end"), router.back()) }],
          })
        }
      />
    ) : undefined;
  return (
    <AdminFrame specialList={specialList} title={P.admin.close} dock={dock} sheets={() => <ActionPanel request={asking} onClose={() => setAsking(null)} />}>
      {(specialList) => {
        const name = (id: number) => (id === specialList.meId ? P.feed.you : (memberOf(specialList, id)?.name ?? P.list.hidden));
        const open = money(specialList).debts.filter((debt) => debt.open > 0);
        const claims = unboughtClaims(specialList);
        return (
          <>
            {specialList.status === "counting" && (
              <>
                <Label>{P.admin.neverBought(claims.length)}</Label>
                {claims.map((item) => (
                  <Card key={item.id}>
                    <Row label={`${item.name} · ${memberOf(specialList, item.holderId)?.name ?? ""}`} right={<CText color={C.textSoft}>{item.estimate ? P.estimate(item.estimate, specialList.currency) : ""}</CText>} />
                    <Actions>
                      <CButton variant="secondary" label={P.admin.drop} onPress={() => adminItem(specialList.id, item.id, "drop")} />
                      <CButton label={P.admin.count(P.amount(item.estimate ?? 0, specialList.currency))} onPress={() => adminItem(specialList.id, item.id, "count")} />
                    </Actions>
                  </Card>
                ))}
              </>
            )}
            {specialList.status === "settling" && (
              <>
                <Label>{P.admin.stillOpen(Math.max(0, -daysUntil(specialList.endsOn)))}</Label>
                {open.map((debt) => {
                  const request = specialList.payments.find((payment) => payment.status === "claimed" && payment.kind === "cancel" && payment.fromId === debt.fromId && payment.toId === debt.toId);
                  const detail = request
                    ? `${P.amount(debt.open, specialList.currency)} · ${P.admin.cancelledWith(reasonText(request.reason) ?? "")}`
                    : `${P.amount(debt.open, specialList.currency)}${debt.open < debt.amount ? ` · ${P.admin.partPaid}` : ""}`;
                  return (
                    <Row
                      key={`${debt.fromId}-${debt.toId}`}
                      label={`${name(debt.fromId)} → ${name(debt.toId)}`}
                      detail={detail}
                      left={<Avatar name={memberOf(specialList, debt.fromId)?.name} />}
                      right={
                        request ? (
                          <CButton small variant="secondary" label={P.admin.accept} onPress={() => pay(specialList.id, { kind: "outside", fromId: debt.fromId, toId: debt.toId })} />
                        ) : (
                          <CButton small variant="secondary" label={P.admin.settledOutside} onPress={() => pay(specialList.id, { kind: "outside", fromId: debt.fromId, toId: debt.toId })} />
                        )
                      }
                    />
                  );
                })}
                <Row label={P.admin.archiveNow} onPress={() => (closeStep(specialList.id, "archive"), router.back())} />
              </>
            )}
            <Row label={P.admin.deleteIt(specialList.title)} danger onPress={() => confirmDelete(specialList)} />
          </>
        );
      }}
    </AdminFrame>
  );
};

export const QrScreen = ({ specialListId }: { specialListId: number }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const specialList = useSpecialList(specialListId);
  const base = specialListCatalog()?.webUrl;
  const link = specialList?.code ? (base ? `${base}/${specialList.code}` : specialList.code) : null;
  const code = specialList?.code ? `${specialList.code.slice(0, 3)}-${specialList.code.slice(3)}` : "";
  return (
    <AdminFrame
      specialList={specialList}
      title={P.admin.qr}
      dock={link ? <CButton label={P.admin.share} onPress={() => Share.share({ message: `${specialList?.title}: ${link}` })} /> : undefined}
    >
      {(specialList) => (
        <>
          {link && (
            <View style={styles.qr}>
              <QrCode value={link} size={QR_SIZE} />
            </View>
          )}
          <CText weight="medium" size={skin.type.headline} style={styles.center}>
            {code}
          </CText>
          {freeNames(specialList).length > 0 && (
            <CText size={skin.type.label} color={C.textSoft} style={styles.center}>
              {P.admin.freeNames(freeNames(specialList).map((member) => member.name))}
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
    plus: { alignItems: "center", borderRadius: 16, borderWidth: 1, height: 32, justifyContent: "center", width: 32 },
    dates: { flexDirection: "row", gap: s.spacing.inline, marginBottom: s.spacing.stack },
    qr: { marginVertical: s.spacing.section },
    center: { textAlign: "center" },
  });
