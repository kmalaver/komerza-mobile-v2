import { PlaceholderScreen } from "@/components/placeholder-screen";
import { usePairing } from "@/features/pairing/pairing-store";
import { Button } from "react-native";

/** Device pairing. TODO: register the device and poll pair status. */
export default function SyncScreen() {
  const pair = usePairing((s) => s.pair);

  return (
    <PlaceholderScreen title="Sync device">
      <Button title="Mock pair" onPress={() => pair("mock-token")} />
    </PlaceholderScreen>
  );
}
