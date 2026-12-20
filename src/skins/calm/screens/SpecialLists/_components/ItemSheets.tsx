import { actOnItem, addItem, adminItem, type AddMode } from "@/special-lists/actions";
import { specialListCatalog } from "@/special-lists/hooks";
import { isAdmin, memberOf, personCards, pile, spent } from "@/special-lists/selectors";
import type { SpecialList, SpecialListItem } from "@/special-lists/types";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CButton, CSwitch, CText } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import P from "../text";
import { Avatar, BigAmount, Card, Chip, Chips, Field, Keypad, Label, Moving, Row, Sheet, Title, typedOf, useKeypad } from "./ui";

export type ItemSheet =
  | { type: "list" }
  | { type: "add" }
  | { type: "item"; itemId: number }
  | { type: "buy"; itemId: number }
  | { type: "correct"; itemId: number }
  | { type: "giveBack"; itemId: number }
  | { type: "note"; itemId: number }
  | { type: "admin"; itemId: number }
  | { type: "remove"; itemId: number }
  | { type: "holder"; itemId: number };

const Dot = ({ filled }: { filled: boolean }) => {
  const C = useCalmColors();
  return <View style={{ width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: C.text, backgroundColor: filled ? C.text : "transparent" }} />;
};

const priceOf = (specialList: SpecialList, item: SpecialListItem) => {
  if (!specialList.settings.showPrices && !isAdmin(specialList)) return "";
  if (item.status === "bought") return P.amount(item.price ?? 0, specialList.currency);
  return item.estimate ? P.estimate(item.estimate, specialList.currency) : "";
};

const ItemLine = ({ specialList, item, onPress }: { specialList: SpecialList; item: SpecialListItem; onPress: () => void }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const tag = item.status === "claimed" ? ` · ${P.list.toBuy}` : item.status === "home" ? ` · ${P.list.fromHome}` : "";
  return (
    <Row
      label={`${item.name}${tag}`}
      onPress={onPress}
      chevron={false}
      left={item.status === "pile" ? undefined : <Dot filled={item.status === "bought" || item.status === "home"} />}
      right={
        <CText size={skin.type.label} color={C.textSoft} style={styles.price}>
          {priceOf(specialList, item)}
        </CText>
      }
    />
  );
};

export const ItemSheets = ({ specialList, sheet, open, close }: { specialList: SpecialList; sheet: ItemSheet | null; open: (sheet: ItemSheet) => void; close: () => void }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const catalog = specialListCatalog();
  const admin = isAdmin(specialList);
  const item = sheet && "itemId" in sheet ? specialList.items.find((entry) => entry.id === sheet.itemId) : undefined;
  const holder = memberOf(specialList, item?.holderId);
  const adder = memberOf(specialList, item?.addedById);
  const mine = item?.holderId === specialList.meId;
  const who = (id: number | null | undefined) => (id === specialList.meId ? P.feed.youInline : (memberOf(specialList, id)?.name ?? P.list.hidden));
  const modes: AddMode[] = specialList.shared ? ["pile", "bring", "bought", "home"] : ["pile", "bought"];
  const keypad = useKeypad(null);
  const [shared, setShared] = useState(true);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [estimate, setEstimate] = useState("");
  const [mode, setMode] = useState<AddMode>("pile");
  const [reason, setReason] = useState<string | null>(null);
  const [other, setOther] = useState("");

  const [opened, setOpened] = useState<ItemSheet | null>(null);
  if (sheet !== opened) {
    setOpened(sheet);
    if (sheet) reset(sheet);
  }

  function reset(sheet: ItemSheet) {
    if (sheet.type === "buy") keypad.set(typedOf(item?.estimate));
    if (sheet.type === "correct") keypad.set(typedOf(item?.price));
    if (sheet.type === "add") {
      setName("");
      setNote("");
      setEstimate("");
      setMode("pile");
      keypad.set("");
    }
    if (sheet.type === "note") setNote(item?.note ?? "");
    if (sheet.type === "giveBack") {
      setReason(null);
      setOther("");
    }
    setShared(specialList.settings.split);
  }

  const run = (action: () => void) => {
    action();
    close();
  };

  const estimateCents = estimate ? Math.round(Number(estimate.replace(",", ".")) * 100) || null : null;
  const canAdd = specialList.settings.canAdd || admin;
  const showPrices = specialList.settings.showPrices || admin;

  return (
    <>
      <Sheet visible={sheet?.type === "list"} onClose={close}>
        <ScrollView contentContainerStyle={styles.sheet}>
          <View style={styles.titleRow}>
            <Title>{P.list.title}</Title>
            {showPrices && (
              <CText size={skin.type.label} color={C.textSoft}>
                {P.list.spent(P.amount(spent(specialList), specialList.currency))}
              </CText>
            )}
          </View>
          <Label>{specialList.shared ? P.list.pile(pile(specialList).length) : P.list.pileSolo(pile(specialList).length)}</Label>
          <Card>
            {pile(specialList).length === 0 && <CText color={C.textSoft}>{P.list.empty}</CText>}
            {pile(specialList).map((entry) => (
              <Moving key={entry.id}><ItemLine specialList={specialList} item={entry} onPress={() => open({ type: "item", itemId: entry.id })} /></Moving>
            ))}
          </Card>
          {specialList.shared &&
            personCards(specialList)
            .filter((card) => card.bought.length + card.toBuy.length + card.home.length > 0 || card.member.id === specialList.meId)
            .map((card) => (
              <Card key={card.member.id}>
                <Row
                  label={card.member.id === specialList.meId ? P.feed.you : card.member.name}
                  detail={showPrices ? P.list.paid(P.amount(card.paid, specialList.currency)) : undefined}
                  left={<Avatar name={card.member.name} ink={card.member.id === specialList.meId} />}
                  onPress={() => (close(), router.push(`/special-lists/${specialList.id}/person/${card.member.id}`))}
                />
                {[...card.bought, ...card.home, ...card.toBuy].map((entry) => (
                  <Moving key={entry.id}><ItemLine specialList={specialList} item={entry} onPress={() => open({ type: "item", itemId: entry.id })} /></Moving>
                ))}
              </Card>
            ))}
        </ScrollView>
      </Sheet>

      <Sheet
        visible={sheet?.type === "add"}
        onClose={close}
        actions={
          <CButton
            label={P.add.add(name.trim())}
            disabled={!name.trim() || !canAdd || (mode === "bought" && keypad.cents <= 0)}
            onPress={() =>
              run(() =>
                addItem(specialList.id, {
                  name: name.trim(),
                  note: note.trim() || null,
                  estimate: estimateCents,
                  mode,
                  ...(mode === "bought" && { price: keypad.cents, shared }),
                }),
              )
            }
          />
        }
      >
        <ScrollView contentContainerStyle={styles.sheet} keyboardShouldPersistTaps="handled">
          <Title>{P.add.title}</Title>
          <Field label={P.add.name} value={name} onChangeText={setName} maxLength={catalog?.limits.itemNameLength ?? 60} autoFocus />
          <Field label={P.add.note} value={note} onChangeText={setNote} maxLength={catalog?.limits.noteLength ?? 200} />
          {mode !== "bought" && mode !== "home" && showPrices && (
            <Field label={P.add.estimate} value={estimate} onChangeText={setEstimate} keyboardType="decimal-pad" />
          )}
          <Chips>
            {modes.map((entry) => (
              <Chip key={entry} label={(specialList.shared ? P.add.modes[entry] : P.add.soloModes[entry]) ?? entry} on={mode === entry} onPress={() => setMode(entry)} />
            ))}
          </Chips>
          {mode === "bought" && (
            <>
              <BigAmount value={P.amount(keypad.cents, specialList.currency)} />
              <Keypad onKey={keypad.press} />
            </>
          )}
        </ScrollView>
      </Sheet>

      <Sheet
        visible={sheet?.type === "item" && !!item}
        onClose={close}
        actions={
          item &&
          specialList.status === "open" && (
            <>
              {item.status === "pile" && specialList.shared && (
                <>
                  <CButton variant="secondary" label={P.item.alreadyBought} onPress={() => open({ type: "buy", itemId: item.id })} />
                  <CButton label={P.item.take} onPress={() => run(() => actOnItem(specialList.id, item.id, "take"))} />
                </>
              )}
              {item.status === "pile" && !specialList.shared && <CButton label={P.item.bought} onPress={() => open({ type: "buy", itemId: item.id })} />}
              {item.status === "claimed" && (mine || admin) && (
                <>
                  <CButton variant="secondary" label={P.item.giveBack} onPress={() => open({ type: "giveBack", itemId: item.id })} />
                  <CButton label={P.item.bought} onPress={() => open({ type: "buy", itemId: item.id })} />
                </>
              )}
              {item.status === "claimed" && !mine && !admin && (
                <CButton label={P.item.takeFrom(holder?.name ?? P.list.hidden)} onPress={() => run(() => actOnItem(specialList.id, item.id, "takeFrom"))} />
              )}
            </>
          )
        }
      >
        {item && (
          <View style={styles.sheet}>
            <View style={styles.titleRow}>
              <Title>{item.name}</Title>
              <CText size={skin.type.label} color={C.textSoft}>
                {priceOf(specialList, item)}
              </CText>
            </View>
            <CText size={skin.type.label} color={C.textSoft}>
              {item.status === "pile"
                ? specialList.shared
                  ? P.item.addedBy(who(item.addedById), P.time(item.createdAt ?? new Date().toISOString()))
                  : P.item.toBuy
                : item.status === "claimed"
                  ? mine
                    ? P.item.takenByYou
                    : P.item.takenBy(who(item.holderId))
                  : item.status === "bought"
                    ? P.item.boughtBy(who(item.holderId))
                    : mine
                      ? P.item.fromHomeByYou
                      : P.item.fromHomeBy(who(item.holderId))}
            </CText>
            {!!item.note && (
              <Card>
                <Label>{adder ? P.item.noteFrom(adder.name) : P.item.note}</Label>
                <CText>{item.note}</CText>
              </Card>
            )}
            <Row label={P.item.everything(item.name)} onPress={() => (close(), router.push(`/special-lists/${specialList.id}/item/${item.id}`))} />
            <Row label={P.item.editNote} onPress={() => open({ type: "note", itemId: item.id })} />
            {admin && <Row label={P.admin.corrections} onPress={() => open({ type: "admin", itemId: item.id })} />}
          </View>
        )}
      </Sheet>

      <Sheet
        visible={(sheet?.type === "buy" || sheet?.type === "correct") && !!item}
        onClose={close}
        actions={
          item &&
          (sheet?.type === "correct" ? (
            <CButton label={P.buy.correctTo(P.amount(keypad.cents, specialList.currency))} onPress={() => run(() => adminItem(specialList.id, item.id, "price", { price: keypad.cents }))} />
          ) : (
            <CButton label={P.buy.done(P.amount(keypad.cents, specialList.currency))} onPress={() => run(() => actOnItem(specialList.id, item.id, "buy", { price: keypad.cents, shared }))} />
          ))
        }
      >
        {item && (
          <View style={styles.sheet}>
            <Title>{sheet?.type === "correct" ? P.buy.correctTitle(item.name) : P.buy.title(item.name)}</Title>
            <BigAmount
              value={P.amount(keypad.cents, specialList.currency)}
              struck={sheet?.type === "correct" ? P.amount(item.price ?? 0, specialList.currency) : item.estimate ? P.buy.est(P.amount(item.estimate, specialList.currency)) : undefined}
            />
            {sheet?.type === "buy" && specialList.settings.split && (
              <Chips>
                <Chip label={P.buy.split} on={shared} onPress={() => setShared(true)} />
                <Chip label={P.buy.mine} on={!shared} onPress={() => setShared(false)} />
              </Chips>
            )}
            <Keypad onKey={keypad.press} />
          </View>
        )}
      </Sheet>

      <Sheet
        visible={sheet?.type === "giveBack" && !!item}
        onClose={close}
        actions={
          item && (
            <>
              <CButton variant="secondary" label={P.giveBack.keep} onPress={close} />
              <CButton
                label={P.giveBack.give}
                onPress={() => run(() => actOnItem(specialList.id, item.id, "giveBack", { reason: reason === "other" ? other.trim() || null : reason }))}
              />
            </>
          )
        }
      >
        {item && (
          <View style={styles.sheet}>
            <Title>{P.giveBack.title(item.name)}</Title>
            <Chips>
              {(catalog?.giveBackReasons ?? ["noCar", "notFound", "tooExpensive"]).map((code) => (
                <Chip key={code} label={P.giveBack.reasons[code] ?? code} on={reason === code} onPress={() => setReason(code)} />
              ))}
              <Chip label={P.giveBack.other} on={reason === "other"} onPress={() => setReason("other")} />
            </Chips>
            {reason === "other" && <Field label={P.giveBack.other} value={other} onChangeText={setOther} maxLength={catalog?.limits.reasonLength ?? 200} autoFocus />}
          </View>
        )}
      </Sheet>

      <Sheet
        visible={sheet?.type === "note" && !!item}
        onClose={close}
        actions={item && <CButton label={P.item.saveNote} onPress={() => run(() => actOnItem(specialList.id, item.id, "note", { note: note.trim() || null }))} />}
      >
        {item && (
          <View style={styles.sheet}>
            <Title>{item.name}</Title>
            <Field label={P.item.note} value={note} onChangeText={setNote} maxLength={catalog?.limits.noteLength ?? 200} autoFocus multiline />
          </View>
        )}
      </Sheet>

      <Sheet visible={sheet?.type === "admin" && !!item} onClose={close}>
        {item && (
          <View style={styles.sheet}>
            <View style={styles.titleRow}>
              <Title>{item.name}</Title>
              <CText size={skin.type.label} color={C.textSoft}>
                {P.admin.corrections}
              </CText>
            </View>
            {item.status === "bought" && <Row label={P.item.correct} onPress={() => open({ type: "correct", itemId: item.id })} />}
            {item.status !== "pile" && <Row label={P.item.changeHolder} onPress={() => open({ type: "holder", itemId: item.id })} />}
            {item.status === "bought" && specialList.settings.split && (
              <Row label={P.item.makeShared} right={<CSwitch label={P.item.makeShared} value={item.shared} onChange={(value) => adminItem(specialList.id, item.id, "shared", { shared: value })} />} />
            )}
            <Row label={P.item.remove} danger onPress={() => open({ type: "remove", itemId: item.id })} />
          </View>
        )}
      </Sheet>

      <Sheet
        visible={sheet?.type === "remove" && !!item}
        onClose={close}
        actions={
          item && (
            <>
              <CButton variant="secondary" label={P.admin.cancel} onPress={close} />
              <CButton variant="danger" label={P.item.remove} onPress={() => run(() => adminItem(specialList.id, item.id, "remove"))} />
            </>
          )
        }
      >
        {item && (
          <View style={styles.sheet}>
            <Title>{P.item.removeAsk(item.name)}</Title>
          </View>
        )}
      </Sheet>

      <Sheet visible={sheet?.type === "holder" && !!item} onClose={close}>
        {item && (
          <View style={styles.sheet}>
            <Title>{P.item.changeHolder}</Title>
            {specialList.members
              .filter((member) => member.status === "joined")
              .map((member) => (
                <Row
                  key={member.id}
                  label={member.name}
                  left={<Avatar name={member.name} ink={member.id === item.holderId} />}
                  onPress={() => run(() => adminItem(specialList.id, item.id, "holder", { memberId: member.id }))}
                  chevron={false}
                />
              ))}
          </View>
        )}
      </Sheet>
    </>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    sheet: { flexGrow: 1, gap: s.spacing.stack, paddingBottom: s.spacing.stack },
    titleRow: { alignItems: "baseline", flexDirection: "row", gap: s.spacing.inline, justifyContent: "space-between" },
    price: { color: C.textSoft },
  });
