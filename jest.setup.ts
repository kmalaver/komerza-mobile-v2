/** Global mocks for native modules jest-expo doesn't cover. */

// MMKV's own in-memory mock; the package entry would load Nitro's native module first.
jest.mock("react-native-mmkv", () => ({
  createMMKV: require("react-native-mmkv/lib/createMMKV/createMockMMKV").createMockMMKV,
}));
jest.mock("react-native-keyboard-controller", () =>
  require("react-native-keyboard-controller/jest"),
);
// The library's own mock: fixed insets, so components can read them without a provider.
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);

// Always online unless a test says otherwise (see query-client.ts).
jest.mock("expo-network", () => ({
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
  getNetworkStateAsync: jest.fn(async () => ({ isConnected: true, isInternetReachable: true })),
}));

// identity verification: the Didit native SDK.
jest.mock("@didit-protocol/sdk-react-native", () => ({
  startVerification: jest.fn(async () => ({ type: "cancelled" })),
}));
