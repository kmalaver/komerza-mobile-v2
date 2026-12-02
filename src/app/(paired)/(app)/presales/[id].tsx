import { useLocalSearchParams } from "expo-router";

import { PresaleDetailScreen } from "@/features/sales/presale-detail-screen";

export default function PresaleRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PresaleDetailScreen id={id} />;
}
