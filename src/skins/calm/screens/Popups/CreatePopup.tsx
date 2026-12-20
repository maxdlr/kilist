import BottomPanel from "@/components/elements/BottomPanel";
import { NavArrowLeftIcon, NavArrowRightIcon, PlusIcon } from "@/components/icons";
import { getLang } from "@/i18n";
import { createPopup } from "@/popups/actions";
import { localDay } from "@/popups/feed";
import { popupCatalog } from "@/popups/hooks";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CText, Screen } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Avatar, Chip, Chips, Field, Header, IconPress, Label, Row, Title } from "./_components/ui";
import P from "./text";

const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

const TEMPLATE_IDS = ["trip", "party", "christmas", "wedding", "moving", "blank"];
const DEFAULT_SETTINGS = { canAdd: true, split: true, showPrices: true, hideBringers: false, remind: true };

const DayField = ({ label, day, onChange, min }: { label: string; day: string; onChange: (day: string) => void; min?: string }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  return (
    <View style={styles.dayField}>
      <Label>{label}</Label>
      <View style={styles.dayRow}>
        <IconPress label={P.create.earlier} onPress={() => (!min || addDays(day, -1) >= min) && onChange(addDays(day, -1))}>
          <NavArrowLeftIcon size={20} color={C.text} strokeWidth={1.8} />
        </IconPress>
        <CText weight="medium" size={skin.type.body} style={styles.dayText}>
          {P.shortDay(day)}
        </CText>
        <IconPress label={P.create.laterDay} onPress={() => onChange(addDays(day, 1))}>
          <NavArrowRightIcon size={20} color={C.text} strokeWidth={1.8} />
        </IconPress>
      </View>
    </View>
  );
};

export { DayField };

type Guest = { name: string; email: string | null };

const CreatePopup = () => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const catalog = popupCatalog();
  const today = localDay(new Date());
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState("");
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState(addDays(today, 7));
  const [template, setTemplate] = useState("trip");
  const [shared, setShared] = useState(true);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const chosen = catalog?.templates.find((entry) => entry.id === template);
  const suggestions = (chosen?.items ?? []).map((item) => ({ name: item.name[getLang()] ?? item.name.en ?? "", estimate: item.estimate || null }));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const limits = catalog?.limits;

  const back = () => (step === 1 ? router.back() : setStep(step === 4 && !shared ? 2 : step - 1));

  const submit = () => {
    const preset = shared ? (chosen?.preset ?? "friends") : "family";
    const id = createPopup({
      title: title.trim(),
      startsOn,
      endsOn,
      shared,
      template,
      preset,
      settings: { ...(catalog?.presets[preset] ?? DEFAULT_SETTINGS), split: shared && (catalog?.presets[preset]?.split ?? true) },
      members: shared ? guests : [],
      items: suggestions.filter((item) => picked.has(item.name)),
    });
    router.replace(`/popups/${id}`);
  };

  const addGuest = () => {
    if (!name.trim()) return;
    setGuests([...guests, { name: name.trim(), email: email.trim() || null }]);
    setName("");
    setEmail("");
    setAdding(false);
  };

  const pickedItems = suggestions.filter((item) => picked.has(item.name));
  const estimate = pickedItems.reduce((sum, item) => sum + (item.estimate ?? 0), 0);

  const dock =
    step === 1 ? (
      <CButton label={P.create.next} disabled={!title.trim()} onPress={() => setStep(2)} />
    ) : step === 2 ? (
      <CButton label={shared ? P.create.nextWho : P.create.next} onPress={() => setStep(shared ? 3 : 4)} />
    ) : step === 3 ? (
      [<CButton key="later" variant="secondary" label={P.create.later} onPress={() => (setGuests([]), setStep(4))} />, <CButton key="next" label={P.create.next} onPress={() => setStep(4)} />]
    ) : (
      <CButton label={P.create.createIt(title.trim())} onPress={submit} />
    );

  return (
    <View style={styles.flex}>
      <Header title={title.trim() || P.home.newPopup} onBack={back} />
      <Screen padded={false} dock={dock}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {step === 1 && (
            <>
              <Title>{P.create.occasion}</Title>
              <Field label={P.create.name} value={title} onChangeText={setTitle} placeholder={P.create.namePlaceholder} maxLength={limits?.titleLength ?? 60} autoFocus />
              <View style={styles.dates}>
                <DayField label={P.create.starts} day={startsOn} onChange={(day) => (setStartsOn(day), day > endsOn && setEndsOn(day))} min={today} />
                <DayField label={P.create.ends} day={endsOn} onChange={setEndsOn} min={startsOn} />
              </View>
              <Label>{P.create.startFrom}</Label>
              <Chips>
                {TEMPLATE_IDS.map((id) => (
                  <Chip key={id} label={P.create.templates[id] ?? id} on={template === id} onPress={() => (setTemplate(id), setPicked(new Set()))} />
                ))}
              </Chips>
            </>
          )}

          {step === 2 && (
            <>
              <Title>{P.create.whoFor}</Title>
              <Chips>
                <Chip label={P.create.withOthers} on={shared} onPress={() => setShared(true)} />
                <Chip label={P.create.justMe} on={!shared} onPress={() => setShared(false)} />
              </Chips>
            </>
          )}

          {step === 3 && (
            <>
              <Title>{P.create.whoComing}</Title>
              <Row label={P.create.me} detail={P.create.admin} left={<Avatar name={P.create.me} ink />} />
              {guests.map((guest, index) => (
                <Row
                  key={`${guest.name}-${index}`}
                  label={guest.name}
                  detail={guest.email ? P.create.viaEmail : P.create.nameOnly}
                  left={<Avatar name={guest.name} />}
                />
              ))}
              <Row
                label={P.create.addName}
                left={
                  <View style={[styles.plus, { borderColor: C.fieldLine }]}>
                    <PlusIcon size={16} color={C.text} strokeWidth={2} />
                  </View>
                }
                onPress={() => setAdding(true)}
              />
            </>
          )}

          {step === 4 && (
            <>
              <Title>{P.create.firstItems}</Title>
              <Chips>
                {suggestions.map((item) => (
                  <Chip
                    key={item.name}
                    label={item.name}
                    on={picked.has(item.name)}
                    onPress={() => {
                      const next = new Set(picked);
                      if (next.has(item.name)) next.delete(item.name);
                      else next.add(item.name);
                      setPicked(next);
                    }}
                  />
                ))}
              </Chips>
              {pickedItems.length > 0 && (
                <CText size={skin.type.label} color={C.textSoft}>
                  {[P.create.picked(pickedItems.length), estimate ? P.estimate(estimate) : null].filter(Boolean).join(" · ")}
                </CText>
              )}
            </>
          )}
        </ScrollView>
      </Screen>
      <BottomPanel visible={adding} onClose={() => setAdding(false)} dismissible>
        <View style={styles.panel}>
          <Title>{P.create.addName}</Title>
          <Field label={P.create.name} value={name} onChangeText={setName} maxLength={limits?.nameLength ?? 40} autoFocus />
          <Field label={P.create.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
          <View style={styles.flex} />
          <View style={styles.center}>
            <CButton label={P.create.add(name.trim())} disabled={!name.trim()} onPress={addGuest} />
          </View>
        </View>
      </BottomPanel>
    </View>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: C.ground },
    scroll: { gap: s.spacing.stack, paddingHorizontal: s.spacing.gutter, paddingBottom: s.spacing.section },
    dates: { flexDirection: "row", gap: s.spacing.inline },
    dayField: { flex: 1, gap: s.spacing.tight },
    dayRow: {
      alignItems: "center",
      backgroundColor: C.card,
      borderColor: C.fieldLine,
      borderRadius: s.shape.radius - 2,
      borderWidth: s.shape.fieldBorder,
      flexDirection: "row",
      height: s.size.button.md,
    },
    dayText: { flex: 1, textAlign: "center" },
    plus: { alignItems: "center", borderRadius: 16, borderWidth: 1, height: 32, justifyContent: "center", width: 32 },
    panel: { flex: 1, gap: s.spacing.stack },
    center: { alignItems: "center" },
  });

export default CreatePopup;
