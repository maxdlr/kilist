import SpecialListFeed from "@/skins/calm/screens/SpecialLists/SpecialListFeed";
import { useLocalSearchParams } from "expo-router";

const SpecialListScreen = () => {
  const { id, joined } = useLocalSearchParams<{ id: string; joined?: string }>();
  return <SpecialListFeed id={Number(id)} joined={joined === "1"} />;
};

export default SpecialListScreen;
