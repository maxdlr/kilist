import PopupFeed from "@/skins/calm/screens/Popups/PopupFeed";
import { useLocalSearchParams } from "expo-router";

const PopupScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PopupFeed id={Number(id)} />;
};

export default PopupScreen;
