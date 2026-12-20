import { JoinPopup } from "@/skins/calm/screens/Popups/JoinPopup";
import { useLocalSearchParams } from "expo-router";

const JoinScreen = () => {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <JoinPopup code={String(code ?? "")} />;
};

export default JoinScreen;
