import { SpecialListSearch } from "@/skins/calm/screens/SpecialLists/Stories";
import { useLocalSearchParams } from "expo-router";

const SearchScreen = () => {
  const { id, filter } = useLocalSearchParams<{ id: string; filter?: string }>();
  return <SpecialListSearch specialListId={Number(id)} initial={filter} />;
};

export default SearchScreen;
