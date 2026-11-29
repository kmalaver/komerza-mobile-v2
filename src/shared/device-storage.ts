import { createMMKV } from "react-native-mmkv";

/**
 * Small device preferences (language, …), read synchronously: MMKV is
 * memory-mapped, so a read at module scope is ready before the first render.
 *
 * Device-only: not synced and not cleared on unpair. Not for secrets (the
 * pairing token goes to secure storage) nor for app data (the synced DB).
 */
export const deviceStorage = createMMKV({ id: "device-preferences" });
