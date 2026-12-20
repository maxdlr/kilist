import { SettingsScreen } from "@/skins/calm/screens/SpecialLists/AdminScreens";
import { useLocalSearchParams } from "expo-router";

const SpecialListSettings = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SettingsScreen specialListId={Number(id)} />;
};

export default SpecialListSettings;
