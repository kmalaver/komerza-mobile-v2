import { useLocalSearchParams } from "expo-router";

import { PlaceholderScreen } from "@/components/placeholder-screen";

// TODO(collections): pay a loan (spec collections.md). Opened from the loan card and detail with `saleId`.
export default function PayLoanScreen() {
  const { saleId } = useLocalSearchParams<{ saleId: string }>();
  return <PlaceholderScreen title={`Pay ${saleId}`} />;
}
