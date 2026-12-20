import { DatesScreen } from "@/skins/calm/screens/SpecialLists/AdminScreens";
import { useLocalSearchParams } from "expo-router";

const SpecialListDates = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DatesScreen specialListId={Number(id)} />;
};

export default SpecialListDates;
