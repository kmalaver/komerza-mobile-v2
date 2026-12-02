import { PlaceholderScreen } from "@/components/placeholder-screen";
import { useLock } from "@/features/lock/lock-store";
import { usePairing } from "@/features/pairing/pairing-store";
import { useT } from "@/shared/i18n";
import { Link } from "expo-router";
import { Button } from "react-native";

export default function MoreScreen() {
  const lock = useLock((s) => s.lock);
  const unpair = usePairing((s) => s.unpair);
  const { titles } = useT().nav;

  return (
    <PlaceholderScreen title="More">
      <Link href="/settings/profile">Profile</Link>
      <Link href="/settings/change-pin">Change PIN</Link>
      <Link href="/settings/preferences">{titles.preferences}</Link>
      <Link href="/cash/close">Close cash</Link>
      <Link href="/approvals">{titles.approvals}</Link>
      <Button title="Lock" onPress={lock} />
      <Button title="Unpair" onPress={unpair} />
    </PlaceholderScreen>
  );
}
