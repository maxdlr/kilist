import { DatesScreen } from "@/skins/calm/screens/Popups/AdminScreens";
import { useLocalSearchParams } from "expo-router";

const PopupDates = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DatesScreen popupId={Number(id)} />;
};

export default PopupDates;
