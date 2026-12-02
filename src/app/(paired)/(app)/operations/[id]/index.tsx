import { useLocalSearchParams } from "expo-router";

import { MovementDetailScreen } from "@/features/operations/movement-detail-screen";

export default function MovementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MovementDetailScreen id={id} />;
}
