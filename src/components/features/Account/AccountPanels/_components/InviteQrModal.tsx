import BottomPanel from "@/components/elements/BottomPanel";
import { ThemedText } from "@/components/elements/ThemedText";
import Title from "@/components/elements/Title";
import { usePanelSkin, useSkinStyles } from "@/providers/SkinProvider";
import { StyleSheet } from "react-native";
import QrCode from "@/components/elements/QrCode";

const InviteQrModal = ({
  visible,
  joinCode,
  onClose,
}: {
  visible: boolean;
  joinCode: string;
  onClose: () => void;
}) => {
  const skin = usePanelSkin();
  const styles = useSkinStyles(createStyles);

  return (
    <BottomPanel visible={visible} onClose={onClose} dismissible>
      <Title size={skin.type.headline} lines={2} color={skin.panel.title}>
        {skin.copy.account.qrTitle}
      </Title>
      <QrCode value={joinCode} size={skin.size.qr} />
      <ThemedText
        mono
        size={skin.type.headline}
        color={skin.panel.ink}
        style={styles.code}
      >
        {joinCode}
      </ThemedText>
    </BottomPanel>
  );
};

const createStyles = () =>
  StyleSheet.create({
    code: {
      textAlign: "center",
    },
  });

export default InviteQrModal;
