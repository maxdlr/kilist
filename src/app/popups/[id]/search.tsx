import { PopupSearch } from "@/skins/calm/screens/Popups/Stories";
import { useLocalSearchParams } from "expo-router";

const SearchScreen = () => {
  const { id, filter } = useLocalSearchParams<{ id: string; filter?: string }>();
  return <PopupSearch popupId={Number(id)} initial={filter} />;
};

export default SearchScreen;
