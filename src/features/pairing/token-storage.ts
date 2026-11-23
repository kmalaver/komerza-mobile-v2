/**
 * Where the pairing token lives between app launches.
 *
 * TODO: back this with `expo-secure-store` (the token is a credential, so not
 * AsyncStorage). Until then it is in memory, so every launch starts unpaired.
 */
let memoryToken: string | null = null;

export const tokenStorage = {
  async get(): Promise<string | null> {
    return memoryToken;
  },
  async set(token: string): Promise<void> {
    memoryToken = token;
  },
  async clear(): Promise<void> {
    memoryToken = null;
  },
};
