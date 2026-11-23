import { useCash } from "@/features/cash/cash-store";
import { LockOverlay } from "@/features/lock/lock-overlay";
import { useLock } from "@/features/lock/lock-store";
import { SyncProvider } from "@/features/sync/sync-provider";
import { Stack } from "expo-router";

export default function PairedLayout() {
  const isUnlocked = useLock((s) => s.isUnlocked);
  const isCashOpen = useCash((s) => s.isOpen);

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
