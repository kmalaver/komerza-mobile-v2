import { Button } from "react-native";

/**
 * Local password check, shared by the unlock screen (cold start) and the lock
 * overlay (back from background).
 *
 * TODO: password field validated against the synced device record.
 */
export function UnlockForm({ onSuccess }: { onSuccess: () => void }) {
  return <Button title="Mock unlock" onPress={onSuccess} />;
}
