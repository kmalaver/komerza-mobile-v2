import { useLocalSearchParams } from "expo-router";

import { EditMovementScreen } from "@/features/operations/edit-movement-screen";

export default function EditMovementRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Keyed so another movement starts a fresh form.
  return <EditMovementScreen key={id} id={id} />;
}
