import { useLocalSearchParams } from "expo-router";

import { AddReferenceScreen } from "@/features/customers/reference-form-screen";

export default function NewReferenceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AddReferenceScreen key={id} customerId={id} />;
}
