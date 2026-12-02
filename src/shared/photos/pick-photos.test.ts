import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

import { pickPhotos } from "./pick-photos";

jest.mock("@/features/lock/lock-store", () => ({ withLockSuspended: (fn: () => unknown) => fn() }));
jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
}));
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { WEBP: "webp" },
  ImageManipulator: { manipulate: jest.fn() },
}));

const launchLibrary = jest.mocked(ImagePicker.launchImageLibraryAsync);
const manipulate = jest.mocked(ImageManipulator.manipulate);

/** A fake native pipeline: `failOn` makes that photo's save throw. */
function fakeManipulator(failOn?: string) {
  const released: string[] = [];
  const saves: unknown[] = [];
  manipulate.mockImplementation(((uri: string) => ({
    renderAsync: async () => ({
      saveAsync: async (options: unknown) => {
        saves.push(options);
        if (uri === failOn) throw new Error("decode failed");
        return { uri: `${uri}.webp`, width: 1200, height: 900 };
      },
      release: () => released.push(`image:${uri}`),
    }),
    release: () => released.push(`context:${uri}`),
  })) as never);
  return { released, saves };
}

function picked(...uris: string[]) {
  launchLibrary.mockResolvedValue({ canceled: false, assets: uris.map((uri) => ({ uri, width: 4000, height: 3000 })) });
}

afterEach(() => jest.clearAllMocks());

describe("pickPhotos", () => {
  it("downsamples while decoding, bounding the longest side to 1200, and saves WebP", async () => {
    const { saves } = fakeManipulator();
    picked("file:///a.jpg");

    expect(await pickPhotos("library", 5)).toEqual({ status: "picked", uris: ["file:///a.jpg.webp"], failed: 0 });
    expect(manipulate).toHaveBeenCalledWith("file:///a.jpg", { maxWidth: 1200, maxHeight: 1200 });
    expect(saves).toEqual([{ format: SaveFormat.WEBP, compress: 0.82, base64: false }]);
  });

  it("skips a photo that fails, keeps the rest and releases every native object", async () => {
    const { released } = fakeManipulator("file:///b.jpg");
    picked("file:///a.jpg", "file:///b.jpg", "file:///c.jpg");
    jest.spyOn(console, "error").mockImplementation(() => {});

    expect(await pickPhotos("library", 5)).toEqual({
      status: "picked",
      uris: ["file:///a.jpg.webp", "file:///c.jpg.webp"],
      failed: 1,
    });
    expect(released).toEqual(expect.arrayContaining(["image:file:///b.jpg", "context:file:///b.jpg"]));
    expect(released).toHaveLength(6);
  });

  it("asks the library for at most the remaining photos, in tap order", async () => {
    launchLibrary.mockResolvedValue({ canceled: true, assets: null });

    expect(await pickPhotos("library", 2)).toEqual({ status: "canceled" });
    expect(launchLibrary).toHaveBeenCalledWith(
      expect.objectContaining({ selectionLimit: 2, allowsMultipleSelection: true, orderedSelection: true, exif: false }),
    );
  });

  it("reports a denied camera permission", async () => {
    jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue({ granted: false } as never);

    expect(await pickPhotos("camera", 5)).toEqual({ status: "denied" });
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  });
});
