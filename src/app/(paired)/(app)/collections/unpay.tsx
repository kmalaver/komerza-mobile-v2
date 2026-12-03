import { useLocalSearchParams } from "expo-router";

import { UnpayScreen } from "@/features/collections/unpay-screen";

export default function UnpayLoanScreen() {
  const { saleId } = useLocalSearchParams<{ saleId: string }>();
  return <UnpayScreen saleId={saleId} />;
}
