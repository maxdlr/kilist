import { ItemStory } from "@/skins/calm/screens/Popups/Stories";
import { useLocalSearchParams } from "expo-router";

const ItemScreen = () => {
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  return <ItemStory popupId={Number(id)} itemId={Number(itemId)} />;
};

export default ItemScreen;
