import { SettingsScreen } from "@/skins/calm/screens/Popups/AdminScreens";
import { useLocalSearchParams } from "expo-router";

const PopupSettings = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SettingsScreen popupId={Number(id)} />;
};

export default PopupSettings;
