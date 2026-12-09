import BackBar from "@/components/elements/BackBar";
import PremiumShowcase from "@/components/features/Premium/PremiumShowcase";
import useStatusBarStyle from "@/hooks/useStatusBarStyle";
import { useSkin } from "@/providers/SkinProvider";
import { SkinScene } from "@/skins/screens";

const PremiumScreen = () => {
  const skin = useSkin();
  useStatusBarStyle(skin.statusBarOnGround);

  return (
    <BackBar>
      <SkinScene>
        <PremiumShowcase />
      </SkinScene>
    </BackBar>
  );
};

export default PremiumScreen;
