import { useLocalSearchParams } from "expo-router";

import { EditReferenceScreen } from "@/features/customers/reference-form-screen";

export default function EditReferenceRoute() {
  const { referenceId } = useLocalSearchParams<{ referenceId: string }>();
  return <EditReferenceScreen key={referenceId} referenceId={referenceId} />;
}
