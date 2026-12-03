import { useLocalSearchParams } from "expo-router";

import { EditCustomerScreen } from "@/features/customers/edit-customer-screen";

export default function EditCustomerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditCustomerScreen key={id} id={id} />;
}
