import { Text, View, StyleSheet } from "react-native";

import { versionLabel } from "@/config/app-info";

export default function Index() {
  return (
    <View style={styles.container}>
      <Text>Edit src/app/index.tsx to edit this screen.</Text>
      <Text style={styles.version}>{versionLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
});
