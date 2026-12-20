import { useInvitations } from "@/special-lists/hooks";
import { useSkin } from "@/providers/SkinProvider";
import { invitationCopy } from "@/skins/calm/screens/SpecialLists/_components/InvitationCards";
import { Card, Kicker, VButton, VText } from "@/skins/versus/components";
import { versusPalette as P } from "@/skins/versus/theme/palette";
import { View } from "react-native";

const SpecialListInvitations = () => {
  const skin = useSkin();
  const invitations = useInvitations();
  return invitations.map((specialList) => {
    const copy = invitationCopy(specialList);
    return (
      <Card key={specialList.id} style={{ gap: skin.spacing.small }}>
        <Kicker>{copy.kicker}</Kicker>
        <VText face="bold" size={skin.type.lead}>
          {copy.title}
        </VText>
        <VText size={skin.type.caption} color={P.muted}>
          {copy.detail}
        </VText>
        <View style={{ flexDirection: "row", gap: skin.spacing.small }}>
          <VButton flex={1} variant="secondary" label={copy.notNow.label} onPress={copy.notNow.onPress} />
          <VButton flex={1} label={copy.look.label} onPress={copy.look.onPress} />
        </View>
      </Card>
    );
  });
};

export default SpecialListInvitations;
