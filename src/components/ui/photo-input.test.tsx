import { act, render, screen, userEvent } from "@testing-library/react-native";
import { createRef } from "react";

import { getT } from "@/shared/i18n";
import type { Photo } from "@/shared/photos/photo";

import { openAppSettings, pickPhotos } from "@/shared/photos/pick-photos";

import type { FieldHandle } from "./field-trigger";
import { PhotoInput } from "./photo-input";

// Native picker and native sheet: neither runs in Jest.
jest.mock("@/shared/photos/pick-photos", () => ({ pickPhotos: jest.fn(), openAppSettings: jest.fn(async () => {}) }));
jest.mock("./sheet", () => {
  const { View } = jest.requireActual("react-native");
  return {
    dismissKeyboard: async () => {},
    Sheet: ({ isPresented, children }: { isPresented: boolean; children: React.ReactNode }) =>
      isPresented ? <View>{children}</View> : null,
  };
});

const text = getT().common.photos;
const photos: Photo[] = [{ id: "f1", uri: "https://media/a.jpg" }, { uri: "file:///b.jpg" }];

describe("PhotoInput", () => {
  it("shows the photos and removes one", async () => {
    const onValueChange = jest.fn();
    const user = userEvent.setup();
    await render(<PhotoInput value={photos} onValueChange={onValueChange} max={5} />);

    expect(screen.getByRole("button", { name: text.view(1) })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: text.remove(1) }));
    expect(onValueChange).toHaveBeenCalledWith([photos[1]]);
  });

  it("turns the button off at the limit", async () => {
    await render(<PhotoInput value={photos} onValueChange={jest.fn()} max={2} />);

    expect(screen.getByRole("button", { name: text.attach })).toBeDisabled();
    expect(screen.getByText(text.limit(2))).toBeOnTheScreen();
  });

  it("opens the library/camera choice from the button and from focus()", async () => {
    const ref = createRef<FieldHandle>();
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    await render(<PhotoInput ref={ref} value={[]} onValueChange={jest.fn()} max={5} onOpenChange={onOpenChange} />);
    expect(screen.queryByRole("button", { name: text.library })).not.toBeOnTheScreen();

    await act(() => ref.current?.focus());
    expect(screen.getByRole("button", { name: text.library })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: text.camera })).toBeOnTheScreen();
    expect(onOpenChange).toHaveBeenCalledWith(true);

    await user.press(screen.getByRole("button", { name: text.attach }));
    expect(screen.getByRole("button", { name: text.library })).toBeOnTheScreen();
  });

  it("adds the photos that worked and says how many failed", async () => {
    jest.mocked(pickPhotos).mockResolvedValue({ status: "picked", uris: ["file:///c.webp"], failed: 2 });
    const onValueChange = jest.fn();
    const user = userEvent.setup();
    await render(<PhotoInput value={[]} onValueChange={onValueChange} max={5} />);

    await user.press(screen.getByRole("button", { name: text.attach }));
    await user.press(screen.getByRole("button", { name: text.library }));

    // Past the iOS sheet-close wait (Jest runs as iOS).
    expect(await screen.findByText(text.failed(2))).toBeOnTheScreen();
    expect(onValueChange).toHaveBeenCalledWith([{ uri: "file:///c.webp" }]);
  });

  it("offers the phone's settings when the camera is denied", async () => {
    jest.mocked(pickPhotos).mockResolvedValue({ status: "denied" });
    const user = userEvent.setup();
    await render(<PhotoInput value={[]} onValueChange={jest.fn()} max={5} />);

    await user.press(screen.getByRole("button", { name: text.attach }));
    await user.press(screen.getByRole("button", { name: text.camera }));

    expect(await screen.findByText(text.cameraDenied)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: text.openSettings }));
    expect(openAppSettings).toHaveBeenCalled();
  });
});
