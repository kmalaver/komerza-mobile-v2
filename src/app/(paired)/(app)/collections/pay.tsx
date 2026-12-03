import { useLocalSearchParams } from "expo-router";

import { PayScreen } from "@/features/collections/pay-screen";

export default function PayLoanScreen() {
  const { saleId } = useLocalSearchParams<{ saleId: string }>();
  return <PayScreen saleId={saleId} />;
}
