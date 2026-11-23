import { PlaceholderScreen } from "@/components/placeholder-screen";
import { versionLabel } from "@/config/app-info";
import { Text } from "react-native";

export default function HomeScreen() {
  return (
    <PlaceholderScreen title="Home">
      <Text>{versionLabel}</Text>
    </PlaceholderScreen>
  );
}
