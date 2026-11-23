import { PlaceholderScreen } from "@/components/placeholder-screen";
import { useLocalSearchParams } from "expo-router";

export default function PresaleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlaceholderScreen title={`Presale ${id}`} />;
}
