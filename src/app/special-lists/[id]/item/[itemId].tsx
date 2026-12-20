import { ItemStory } from "@/skins/calm/screens/SpecialLists/Stories";
import { useLocalSearchParams } from "expo-router";

const ItemScreen = () => {
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  return <ItemStory specialListId={Number(id)} itemId={Number(itemId)} />;
};

export default ItemScreen;
