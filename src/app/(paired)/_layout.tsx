import { useCurrentCash } from "@/features/cash/cash.queries";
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
  // Unlocked without an open cash stays on /unlock, which shows the
  // cash-closed dialog (also when the cash closes mid-shift).
  const canEnter = isUnlocked && cash != null;

  // Unlocked but the first local read hasn't returned: don't guess (a wrong
  // "closed" would flash /unlock and reset navigation). Only possible on the
  // layout's first mount; refetches keep the previous value. SyncProvider
  // stays mounted either way, so the sync connection isn't restarted.
  if (isUnlocked && isCashPending) {
    return <SyncProvider>{null}</SyncProvider>;
  }

  return (
    <SyncProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!canEnter} redirectTo="/">
          <Stack.Screen name="unlock" />
        </Stack.Protected>
        <Stack.Protected guard={canEnter} redirectTo="/unlock">
          <Stack.Screen name="(app)" />
        </Stack.Protected>
      </Stack>
    </SyncProvider>
  );
}
