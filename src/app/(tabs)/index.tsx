import { KeyboardAvoided } from "@/components/elements/BackBar";
import ShopList from "@/skins/calm/screens/Shop";
import { StyleSheet } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

const ShopScreen = () => (
  <KeyboardAvoidingView style={styles.flex} behavior="padding" automaticOffset>
    <KeyboardAvoided.Provider value>
      <ShopList />
    </KeyboardAvoided.Provider>
  </KeyboardAvoidingView>
);

const styles = StyleSheet.create({ flex: { flex: 1 } });

export default ShopScreen;
