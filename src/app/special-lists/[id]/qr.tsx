import { QrScreen } from "@/skins/calm/screens/SpecialLists/AdminScreens";
import { useLocalSearchParams } from "expo-router";

const SpecialListQr = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <QrScreen specialListId={Number(id)} />;
};

export default SpecialListQr;
