import { useCurrentCash } from "@/features/cash/cash.queries";
import { LockOverlay } from "@/features/lock/lock-overlay";
import { useLock } from "@/features/lock/lock-store";
import { SyncProvider } from "@/features/sync/sync-provider";
import { Stack } from "expo-router";

export default function PairedLayout() {
  const isUnlocked = useLock((s) => s.isUnlocked);
  // The tabs' gate. All v2 streams share one sync priority, so the open cash
  // row only lands together with its cash data and the portfolio: if it's on
  // the device, they have synced at least once, and work goes on offline or on
  // a slow network.
  const { data: cash, isPending: isCashPending } = useCurrentCash();
  const isCashOpen = cash != null;

  // Unlocked but the first local read hasn't returned: don't guess (a wrong
  // "closed" would flash /cash-closed and reset navigation). Only possible on
  // the layout's first mount; refetches keep the previous value. SyncProvider
  // stays mounted either way, so the sync connection isn't restarted.
  if (isUnlocked && isCashPending) {
    return <SyncProvider>{null}</SyncProvider>;
  }

  return (
    <SyncProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!isUnlocked} redirectTo="/">
          <Stack.Screen name="unlock" />
        </Stack.Protected>
        <Stack.Protected guard={isUnlocked} redirectTo="/unlock">
          <Stack.Protected guard={!isCashOpen} redirectTo="/">
            <Stack.Screen name="cash-closed" />
          </Stack.Protected>
          <Stack.Protected guard={isCashOpen} redirectTo="/cash-closed">
            <Stack.Screen name="(app)" />
          </Stack.Protected>
        </Stack.Protected>
      </Stack>
      <LockOverlay />
    </SyncProvider>
  );
}
