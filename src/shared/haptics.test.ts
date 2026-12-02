// eslint-disable-next-line no-restricted-imports
import * as Haptics from "expo-haptics";

import { deviceStorage } from "./device-storage";
import { haptics, setHapticsEnabled } from "./haptics";

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

afterEach(() => {
  setHapticsEnabled(true);
  jest.clearAllMocks();
});

describe("haptics", () => {
  it("plays each kind while enabled (the default)", () => {
    haptics.selection();
    haptics.success();
    haptics.warning();
    haptics.error();

    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(jest.mocked(Haptics.notificationAsync).mock.calls).toEqual([["success"], ["warning"], ["error"]]);
  });

  it("stays silent once the user turns them off, and remembers it", () => {
    setHapticsEnabled(false);
    haptics.selection();
    haptics.error();

    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    expect(deviceStorage.getBoolean("haptics")).toBe(false);
  });
});
