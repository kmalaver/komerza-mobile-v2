import { PlaceholderScreen } from "@/components/placeholder-screen";
import { useLock } from "@/features/lock/lock-store";
import { usePairing } from "@/features/pairing/pairing-store";
import { Link } from "expo-router";
import { Button } from "react-native";

export default function MoreScreen() {
  const lock = useLock((s) => s.lock);
  const unpair = usePairing((s) => s.unpair);

  return (
    <PlaceholderScreen title="More">
      <Link href="/settings/profile">Profile</Link>
      <Link href="/settings/change-pin">Change PIN</Link>
      <Link href="/settings/language">Language</Link>
      <Link href="/cash/close">Close cash</Link>
      <Button title="Lock" onPress={lock} />
      <Button title="Unpair" onPress={unpair} />
    </PlaceholderScreen>
  );
}
