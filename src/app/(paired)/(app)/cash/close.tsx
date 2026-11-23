import { PlaceholderScreen } from "@/components/placeholder-screen";
import { useCash } from "@/features/cash/cash-store";
import { Button } from "react-native";

/** Closing the cash flips the guard in (paired)/_layout and leaves the app. */
export default function CloseCashScreen() {
  const closeCash = useCash((s) => s.close);

  return (
    <PlaceholderScreen title="Close cash">
      <Button title="Mock close cash" onPress={closeCash} />
    </PlaceholderScreen>
  );
}
