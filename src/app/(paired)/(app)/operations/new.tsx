import { useLocalSearchParams } from "expo-router";

import { MovementForm } from "@/features/operations/movement-form";
import { toMovementCategory } from "@/features/operations/operations.logic";

export default function NewMovementScreen() {
  const { category } = useLocalSearchParams<{ category?: string }>();
  return <MovementForm mode="create" category={toMovementCategory(category)} />;
}
