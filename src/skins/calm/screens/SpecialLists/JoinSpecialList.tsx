import QrCodeScanner from "@/components/elements/QrCodeScanner";
import { syncNow } from "@/offline/engine";
import useAuth from "@/providers/AuthProvider";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import axios from "@/services/axios";
import { CButton, CText, Screen } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Avatar, Field, Header, Label, Row, Title } from "./_components/ui";
import P from "./text";

type Preview = {
  id: number;
  title: string;
  startsOn: string;
  endsOn: string;
  admin: string | null;
  people: number;
  freeNames: { id: number; name: string }[];
  memberId: number | null;
};

const CODE_LENGTH = 6;

export const codeFrom = (scanned: string) => {
  const tail = scanned.trim().split(/[/?#]/).filter(Boolean).pop() ?? "";
  return tail.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
};

const NETWORK = { network: true } as object;

export const JoinCode = () => {
  const styles = useSkinStyles(createStyles);
  const [scanning, setScanning] = useState(true);
  const [code, setCode] = useState("");
  const go = (value: string) => router.replace(`/special-lists/join/${codeFrom(value)}`);
  return (
    <View style={styles.flex}>
      <Header title={P.home.join} />
      <Screen
        padded={false}
        dock={
          scanning ? (
            <CButton variant="secondary" label={P.join.typeCode} onPress={() => setScanning(false)} />
          ) : (
            [
              <CButton key="scan" variant="secondary" label={P.join.scan} onPress={() => setScanning(true)} />,
              <CButton key="go" label={P.join.join} disabled={codeFrom(code).length !== CODE_LENGTH} onPress={() => go(code)} />,
            ]
          )
        }
      >
        <View style={styles.body}>
          {scanning ? (
            <QrCodeScanner onScanned={(data) => go(data)} />
          ) : (
            <Field label={P.join.code} value={code} onChangeText={(value) => setCode(value.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={7} autoFocus />
          )}
        </View>
      </Screen>
    </View>
  );
};

export const JoinSpecialList = ({ code }: { code: string }) => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [picked, setPicked] = useState<number | "new" | null>(null);
  const { user } = useAuth();
  const [name, setName] = useState(user?.username ?? "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    axios
      .get<Preview>(`special-lists/code/${code}`, NETWORK)
      .then(({ data }) => {
        if (!active) return;
        if (data.memberId) {
          router.replace(`/special-lists/${data.id}`);
          return;
        }
        setPreview(data);
        setPicked(data.freeNames[0]?.id ?? "new");
      })
      .catch((error) => active && setFailed(error?.response?.status === 404 ? P.join.notFound : P.join.offline));
    return () => {
      active = false;
    };
  }, [code]);

  const join = async () => {
    if (!preview || picked === null) return;
    setBusy(true);
    try {
      const body = picked === "new" ? { name: name.trim() } : { memberId: picked };
      await axios.post(`special-lists/code/${code}/join`, body, NETWORK);
      await syncNow();
      router.replace(`/special-lists/${preview.id}?joined=1`);
    } catch (error: any) {
      setFailed(error?.response?.data?.message ?? P.join.offline);
      setBusy(false);
    }
  };

  const pickedName = picked === "new" ? name.trim() : preview?.freeNames.find((entry) => entry.id === picked)?.name;

  return (
    <View style={styles.flex}>
      <Header title={preview?.title ?? P.home.join} line={preview ? [preview.admin ? P.join.by(preview.admin) : null, P.dates(preview.startsOn, preview.endsOn)].filter(Boolean).join(" · ") : undefined} />
      <Screen
        padded={false}
        dock={preview ? <CButton label={pickedName ? P.join.iAm(pickedName) : P.join.join} disabled={busy || !pickedName} onPress={join} /> : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {failed && (
            <CText size={skin.type.body} color={C.textSoft}>
              {failed}
            </CText>
          )}
          {preview && (
            <>
              <Title>{P.join.which}</Title>
              <Label>{P.people(preview.people)}</Label>
              {preview.freeNames.map((entry) => (
                <Row key={entry.id} label={entry.name} left={<Avatar name={entry.name} ink={picked === entry.id} />} onPress={() => setPicked(entry.id)} chevron={false} />
              ))}
              <Row label={P.join.someone} left={<Avatar name="+" ink={picked === "new"} />} onPress={() => setPicked("new")} chevron={false} />
              {picked === "new" && <Field label={P.join.yourName} value={name} onChangeText={setName} maxLength={40} autoFocus />}
            </>
          )}
        </ScrollView>
      </Screen>
    </View>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: C.ground },
    body: { flex: 1, gap: s.spacing.stack, paddingHorizontal: s.spacing.gutter },
    scroll: { gap: s.spacing.small, paddingHorizontal: s.spacing.gutter, paddingBottom: s.spacing.section },
  });
