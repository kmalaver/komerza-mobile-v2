import { PlaceholderScreen } from "@/components/placeholder-screen";
import { useLocalSearchParams } from "expo-router";

export default function EditCustomerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlaceholderScreen title={`Edit customer ${id}`} />;
}
