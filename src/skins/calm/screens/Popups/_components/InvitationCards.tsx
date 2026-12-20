import { answerInvite } from "@/popups/actions";
import { useInvitations } from "@/popups/hooks";
import { active, pile } from "@/popups/selectors";
import { useSkin } from "@/providers/SkinProvider";
import { CButton, CText } from "@/skins/calm/components";
import { useCalmColors } from "@/skins/calm/theme/useCalmColors";
import { router } from "expo-router";
import { View } from "react-native";
import P from "../text";
import { Actions, Card, Label } from "./ui";

const InvitationCards = () => {
  const skin = useSkin();
  const C = useCalmColors();
  const invitations = useInvitations();
  if (invitations.length === 0) return null;
  return (
    <View style={{ gap: skin.spacing.inline }}>
      {invitations.map((popup) => {
        const admin = popup.members.find((member) => member.role === "admin" && member.status === "joined");
        return (
          <Card key={popup.id}>
            <Label>{P.home.invitation}</Label>
            <CText size={skin.type.body}>{P.home.invitedTo(admin?.name ?? "", popup.title)}</CText>
            <CText size={skin.type.label} color={C.textSoft}>
              {[P.dates(popup.startsOn, popup.endsOn), P.people(active(popup).length), P.home.upForGrabs(pile(popup).length)].join(" · ")}
            </CText>
            <Actions>
              <CButton small variant="secondary" label={P.home.notNow} onPress={() => answerInvite(popup.id, false)} />
              <CButton small label={P.home.look} onPress={() => router.push(`/popups/${popup.id}`)} />
            </Actions>
          </Card>
        );
      })}
    </View>
  );
};

export default InvitationCards;
