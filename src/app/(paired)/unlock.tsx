import { PlaceholderScreen } from "@/components/placeholder-screen";
import { useLock } from "@/features/lock/lock-store";
import { usePairing } from "@/features/pairing/pairing-store";
import { UnlockForm } from "@/features/lock/unlock-form";
import { router } from "expo-router";
import { Button } from "react-native";

/** Local login, shown on every launch. Returning from background uses LockOverlay. */
export default function UnlockScreen() {
  const unlock = useLock((s) => s.unlock);
  const unpair = usePairing((s) => s.unpair);
  const takePendingHref = useLock((s) => s.takePendingHref);

  const onSuccess = () => {
    unlock();
    router.replace(takePendingHref() ?? "/");
  };

  return (
    <PlaceholderScreen title="Unlock">
      <UnlockForm onSuccess={onSuccess} />
      <Button title="Unpair" onPress={unpair} />
    </PlaceholderScreen>
  );
}
