import { PeopleScreen } from "@/skins/calm/screens/Popups/AdminScreens";
import { useLocalSearchParams } from "expo-router";

const PopupPeople = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PeopleScreen popupId={Number(id)} />;
};

export default PopupPeople;
