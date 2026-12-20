import { answerInvite } from "@/special-lists/actions";
import { useInvitations } from "@/special-lists/hooks";
import { active, pile } from "@/special-lists/selectors";
import type { SpecialList } from "@/special-lists/types";
import { useSkin } from "@/providers/SkinProvider";
import { CButton, CText } from "@/skins/calm/components";
import { useCalmColors } from "@/skins/calm/theme/useCalmColors";
import { router } from "expo-router";
import { View } from "react-native";
import P from "../text";
import { Actions, Card, Label } from "./ui";

// Every skin's home shows pending invitations; the wording and actions live here, each skin draws the card.
export const invitationCopy = (specialList: SpecialList) => {
  const admin = specialList.members.find((member) => member.role === "admin" && member.status === "joined");
  return {
    kicker: P.home.invitation,
    title: P.home.invitedTo(admin?.name ?? "", specialList.title),
    detail: [P.dates(specialList.startsOn, specialList.endsOn), P.people(active(specialList).length), P.home.upForGrabs(pile(specialList).length)].join(" · "),
    notNow: { label: P.home.notNow, onPress: () => answerInvite(specialList.id, false) },
    look: { label: P.home.look, onPress: () => router.push(`/special-lists/${specialList.id}`) },
  };
};

const InvitationCards = () => {
  const skin = useSkin();
  const C = useCalmColors();
  const invitations = useInvitations();
  if (invitations.length === 0) return null;
  return (
    <View style={{ gap: skin.spacing.inline }}>
      {invitations.map((specialList) => {
        const copy = invitationCopy(specialList);
        return (
          <Card key={specialList.id}>
            <Label>{copy.kicker}</Label>
            <CText size={skin.type.body}>{copy.title}</CText>
            <CText size={skin.type.label} color={C.textSoft}>
              {copy.detail}
            </CText>
            <Actions>
              <CButton small variant="secondary" label={copy.notNow.label} onPress={copy.notNow.onPress} />
              <CButton small label={copy.look.label} onPress={copy.look.onPress} />
            </Actions>
          </Card>
        );
      })}
    </View>
  );
};

export default InvitationCards;
