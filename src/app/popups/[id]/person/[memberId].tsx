import { PersonStory } from "@/skins/calm/screens/Popups/Stories";
import { useLocalSearchParams } from "expo-router";

const PersonScreen = () => {
  const { id, memberId } = useLocalSearchParams<{ id: string; memberId: string }>();
  return <PersonStory popupId={Number(id)} memberId={Number(memberId)} />;
};

export default PersonScreen;
