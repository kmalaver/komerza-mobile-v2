/** Global mocks for native modules jest-expo doesn't cover. */

// MMKV's own in-memory mock; the package entry would load Nitro's native module first.
jest.mock("react-native-mmkv", () => ({
  createMMKV: require("react-native-mmkv/lib/createMMKV/createMockMMKV").createMockMMKV,
}));
jest.mock("react-native-keyboard-controller", () =>
  require("react-native-keyboard-controller/jest"),
);

// Always online unless a test says otherwise (see query-client.ts).
jest.mock("expo-network", () => ({
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
  getNetworkStateAsync: jest.fn(async () => ({ isConnected: true, isInternetReachable: true })),
}));
