import KilButton from "@/components/elements/KilButton";
import { ThemedText } from "@/components/elements/ThemedText";
import Title from "@/components/elements/Title";
import type { SpecialList } from "@/special-lists/types";
import { useSkin } from "@/providers/SkinProvider";
import { invitationCopy } from "@/skins/calm/screens/SpecialLists/_components/InvitationCards";
import { View } from "react-native";

const SpecialListInvitation = ({ specialList }: { specialList: SpecialList }) => {
  const skin = useSkin();
  const copy = invitationCopy(specialList);
  return (
    <View style={{ gap: skin.spacing.tight }}>
      <Title size={skin.type.display.sm} lines={2} color={skin.colors.accent}>
        {copy.title}
      </Title>
      <ThemedText size={skin.type.label} color={skin.colors.onGround}>
        {copy.detail}
      </ThemedText>
      <View style={{ flexDirection: "row", gap: skin.spacing.small, paddingTop: skin.spacing.tight }}>
        <KilButton small flex={1} variant="secondary" label={copy.notNow.label} onTouch={copy.notNow.onPress} />
        <KilButton small flex={1} variant="primary" label={copy.look.label} onTouch={copy.look.onPress} />
      </View>
    </View>
  );
};

export default SpecialListInvitation;
