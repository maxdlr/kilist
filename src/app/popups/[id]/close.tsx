import { CloseScreen } from "@/skins/calm/screens/Popups/AdminScreens";
import { useLocalSearchParams } from "expo-router";

const PopupClose = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CloseScreen popupId={Number(id)} />;
};

export default PopupClose;
