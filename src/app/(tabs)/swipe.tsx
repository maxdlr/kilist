import { SwipeFoodsProvider } from "@/providers/SwipeFoodsProvider";
import Play from "@/skins/calm/screens/Play";

const SwipeScreen = () => {
  return (
    <SwipeFoodsProvider>
      <Play />
    </SwipeFoodsProvider>
  );
};

export default SwipeScreen;
