import useShopList from "@/hooks/screens/useShopList";
import { CalmLoading } from "../States";
import ShopListView from "./_components/ShopListView";

const CalmShop = () => {
  const list = useShopList();
  return list.isLoading ? <CalmLoading /> : <ShopListView list={list} />;
};

export default CalmShop;
