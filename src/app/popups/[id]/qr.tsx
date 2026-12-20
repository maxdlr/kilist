import { QrScreen } from "@/skins/calm/screens/Popups/AdminScreens";
import { useLocalSearchParams } from "expo-router";

const PopupQr = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <QrScreen popupId={Number(id)} />;
};

export default PopupQr;
