import { useLocalSearchParams } from "expo-router";

import { SaleDetailScreen } from "@/features/sales/sale-detail-screen";

export default function SaleRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SaleDetailScreen id={id} />;
}
