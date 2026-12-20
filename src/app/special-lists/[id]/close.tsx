import { CloseScreen } from "@/skins/calm/screens/SpecialLists/AdminScreens";
import { useLocalSearchParams } from "expo-router";

const SpecialListClose = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CloseScreen specialListId={Number(id)} />;
};

export default SpecialListClose;
