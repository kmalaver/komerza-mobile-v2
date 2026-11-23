import { PlaceholderScreen } from "@/components/placeholder-screen";
import { useCash } from "@/features/cash/cash-store";
import { useLock } from "@/features/lock/lock-store";
import { Button } from "react-native";

/** Unlocked, but the cash register is closed. TODO: open cash / explain why not. */
export default function CashClosedScreen() {
  const openCash = useCash((s) => s.open);
  const lock = useLock((s) => s.lock);

  return (
    <PlaceholderScreen title="Cash closed">
      <Button title="Mock open cash" onPress={openCash} />
      <Button title="Lock" onPress={lock} />
    </PlaceholderScreen>
  );
}
