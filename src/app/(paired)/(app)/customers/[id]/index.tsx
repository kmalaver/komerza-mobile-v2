import { useLocalSearchParams } from "expo-router";

import { CustomerDetailScreen } from "@/features/customers/customer-detail-screen";

export default function CustomerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CustomerDetailScreen key={id} id={id} />;
}
