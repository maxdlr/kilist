import { isNeededFoodsKey } from "@/hooks/screens/useShopList";
import useInventory, { InventoryProvider } from "@/providers/InventoryProvider";
import { useSkin } from "@/providers/SkinProvider";
import { caseFor } from "@/skins";
import type { FoodType, ListType } from "@/types/model";
import useSWR, { useSWRConfig } from "swr";
import FoodFormModal from "./FoodFormModal";

type Props = { food: FoodType | null; onClose: () => void };

const EditFoodPanel = ({ food, onClose }: Props) => {
  const { data: mainList } = useSWR<ListType>({ url: "lists/read?main=true" });
  const listIds = mainList?.id ? [Number(mainList.id)] : undefined;

  return (
    <InventoryProvider listIds={listIds}>
      <EditFoodForm food={food} onClose={onClose} />
    </InventoryProvider>
  );
};

const EditFoodForm = ({ food, onClose }: Props) => {
  const skin = useSkin();
  const { editFood } = useInventory();
  const { mutate } = useSWRConfig();
  const refreshPreview = () => mutate(isNeededFoodsKey);

  return (
    <FoodFormModal
      visible={food !== null}
      formKey={food?.id}
      creating={false}
      title={skin.copy.inventory.editTitle(food ? caseFor(skin, food.name) : "")}
      food={food}
      onSubmit={async (data) => {
        if (!food) return null;
        const failed = await editFood(food.id, data);
        if (!failed) refreshPreview();
        return failed;
      }}
      onQuietSave={async (changes) => {
        if (food && !(await editFood(food.id, changes))) refreshPreview();
      }}
      onClose={onClose}
    />
  );
};

export default EditFoodPanel;
