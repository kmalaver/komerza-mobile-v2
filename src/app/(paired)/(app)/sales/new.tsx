import { useLocalSearchParams } from "expo-router";

import { NewSaleScreen } from "@/features/sales/sale-form-screens";

export default function NewSaleRoute() {
  const { customerId } = useLocalSearchParams<{ customerId: string }>();
  // A new client remounts the form, so its defaults are read again.
  return <NewSaleScreen key={customerId} customerId={customerId ?? ""} />;
}
