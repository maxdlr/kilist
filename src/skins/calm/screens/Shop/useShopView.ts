import type { ShopList } from "@/hooks/screens/useShopList";
import { FoodType } from "@/types/model";
import { useRef, useState } from "react";

const useShopView = (list: ShopList) => {
  const [renaming, setRenaming] = useState<{ id: number; draft: string } | null>(null);
  const editing = useRef<{ id: number; draft: string } | null>(null);
  const [details, setDetails] = useState<FoodType | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const editRename = (next: { id: number; draft: string } | null) => {
    editing.current = next;
    setRenaming(next);
  };

  return {
    renaming,
    startRename: (food: FoodType) => {
      list.clearSelection();
      editRename({ id: food.id, draft: food.name });
    },
    setDraft: (draft: string) => {
      if (editing.current) editRename({ ...editing.current, draft });
    },
    commitRename: () => {
      const current = editing.current;
      editRename(null);
      if (current) list.rename(current.id, current.draft);
    },
    cancelRename: () => editRename(null),
    details,
    openDetails: (food: FoodType) => {
      list.clearSelection();
      setDetails(food);
    },
    closeDetails: () => setDetails(null),
    confirmDelete,
    askDelete: () => setConfirmDelete(true),
    closeDelete: () => setConfirmDelete(false),
  };
};

export default useShopView;
