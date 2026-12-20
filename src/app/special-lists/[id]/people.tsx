import { PeopleScreen } from "@/skins/calm/screens/SpecialLists/AdminScreens";
import { useLocalSearchParams } from "expo-router";

const SpecialListPeople = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PeopleScreen specialListId={Number(id)} />;
};

export default SpecialListPeople;
