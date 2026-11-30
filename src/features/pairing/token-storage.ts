import * as SecureStore from "expo-secure-store";

/**
 * Where the device token (`deviceId.authToken`, what `/powersync/token` and
 * `X-Device-Token` expect) lives between launches. It's a credential, so the
 * OS keystore, not MMKV/AsyncStorage.
 */
const KEY = "device_token";

export const tokenStorage = {
  get: (): Promise<string | null> => SecureStore.getItemAsync(KEY),
  set: (token: string): Promise<void> => SecureStore.setItemAsync(KEY, token),
  clear: (): Promise<void> => SecureStore.deleteItemAsync(KEY),
};
