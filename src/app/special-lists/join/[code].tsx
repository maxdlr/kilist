import { JoinSpecialList } from "@/skins/calm/screens/SpecialLists/JoinSpecialList";
import { useLocalSearchParams } from "expo-router";

const JoinScreen = () => {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <JoinSpecialList code={String(code ?? "")} />;
};

export default JoinScreen;
