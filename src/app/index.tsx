import { versionLabel } from "@/config/app-info";
import { themed } from "@/shared/theme";
import { StyleSheet, Text, View } from "react-native";

export default function Index() {
  return (
    <View style={styles.container}>
      <Text>Edit src/app/index.tsx to edit this screen.</Text>
      <Text style={styles.version}>{versionLabel}</Text>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    version: {
      position: "absolute",
      bottom: 32,
      fontSize: 12,
      opacity: 0.5,
    },
  }),
);
