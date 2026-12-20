import { StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

// Many scanners only read dark modules on a light ground, so codes ignore the skin and dark mode.
const MODULE = "#000000";
const GROUND = "#FFFFFF";
const QUIET_ZONE = 16;

const QrCode = ({ value, size }: { value: string; size: number }) => (
  <View style={styles.tile}>
    <QRCode value={value} size={size} color={MODULE} backgroundColor={GROUND} />
  </View>
);

const styles = StyleSheet.create({
  tile: { alignSelf: "center", backgroundColor: GROUND, borderRadius: 16, padding: QUIET_ZONE },
});

export default QrCode;
