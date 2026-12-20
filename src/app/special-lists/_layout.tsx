import RequireAuth from "@/components/guards/RequireAuth";
import useAuth from "@/providers/AuthProvider";
import { SkinOverride } from "@/providers/SkinProvider";
import { useSlideStackOptions } from "@/services/screenSlide";
import { CButton, Screen } from "@/skins/calm/components";
import { Header, Title } from "@/skins/calm/screens/SpecialLists/_components/ui";
import P from "@/skins/calm/screens/SpecialLists/text";
import { router } from "expo-router";
import { Stack } from "expo-router/js-stack";
import { View } from "react-native";

const NeedsAccount = () => (
  <View style={{ flex: 1 }}>
    <Header title={P.home.title} onBack={() => router.replace("/")} />
    <Screen
      dock={[
        <CButton key="login" variant="secondary" label={P.guest.login} onPress={() => router.push("/login")} />,
        <CButton key="create" label={P.guest.create} onPress={() => router.push("/login?mode=signup")} />,
      ]}
    >
      <Title>{P.guest.title}</Title>
    </Screen>
  </View>
);

const SpecialListsLayout = () => {
  const slideOptions = useSlideStackOptions();
  const { isGuest } = useAuth();
  return (
    <RequireAuth>
      <SkinOverride id="calm">
        {isGuest ? <NeedsAccount /> : <Stack screenOptions={{ headerShown: false, ...slideOptions }} />}
      </SkinOverride>
    </RequireAuth>
  );
};

export default SpecialListsLayout;
