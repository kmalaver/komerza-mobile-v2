import { useLocalSearchParams } from "expo-router";

import { EditSaleScreen } from "@/features/sales/sale-form-screens";

export default function EditSaleRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditSaleScreen key={id} id={id} />;
}
