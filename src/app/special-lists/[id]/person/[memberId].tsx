import { PersonStory } from "@/skins/calm/screens/SpecialLists/Stories";
import { useLocalSearchParams } from "expo-router";

const PersonScreen = () => {
  const { id, memberId } = useLocalSearchParams<{ id: string; memberId: string }>();
  return <PersonStory specialListId={Number(id)} memberId={Number(memberId)} />;
};

export default PersonScreen;
