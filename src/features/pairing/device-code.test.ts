import { Platform } from "react-native";

import { deviceStorage } from "@/shared/device-storage";

import { getDeviceCode, toDisplayCode } from "./device-code";

const mockDigest = jest.fn(async (_algorithm: string, data: string) => `abcdef0123456789ffff-${data.length}`);

jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  digestStringAsync: (algorithm: string, data: string) => mockDigest(algorithm, data),
  randomUUID: () => "random-uuid",
}));
jest.mock("expo-application", () => ({ getAndroidId: () => "android-id" }));
jest.mock("expo-device", () => ({
  manufacturer: "Acme",
  modelId: "M1",
  osBuildId: "B1",
  deviceName: "Phone",
}));

afterEach(() => {
  deviceStorage.clearAll();
  mockDigest.mockClear();
});

describe("getDeviceCode", () => {
  it("hashes the device ids like v1 and keeps 16 uppercase characters", async () => {
    Platform.OS = "android";
    await expect(getDeviceCode()).resolves.toBe("ABCDEF0123456789");
    expect(mockDigest).toHaveBeenCalledWith("SHA-256", "Acme-M1-B1-Phone-android-id");
  });

  it("reuses the stored code", async () => {
    deviceStorage.set("device_code", "SAVEDCODE1234567");
    await expect(getDeviceCode()).resolves.toBe("SAVEDCODE1234567");
    expect(mockDigest).not.toHaveBeenCalled();
  });

  it("uses a stored random id on iOS", async () => {
    Platform.OS = "ios";
    await getDeviceCode();
    expect(mockDigest).toHaveBeenCalledWith("SHA-256", "Acme-M1-B1-Phone-random-uuid");
    expect(deviceStorage.getString("device_unique_id")).toBe("random-uuid");
  });
});

it("shows the first 8 characters", () => {
  expect(toDisplayCode("ABCDEF0123456789")).toBe("ABCDEF01");
});
