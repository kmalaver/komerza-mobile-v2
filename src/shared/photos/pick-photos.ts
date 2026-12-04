import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Linking } from "react-native";

import { withLockSuspended } from "@/features/lock/lock-store";

export type PhotoSource = "library" | "camera";

/** Longest side after compression: readable receipts, small uploads. */
const MAX_SIDE = 1200;
const WEBP_QUALITY = 0.5;

/** Upload type of every photo `pickPhotos` returns. */
export const PHOTO_UPLOAD = { mime: "image/webp", ext: "webp" } as const;

export type PickResult =
  | { status: "picked"; uris: string[]; /** Photos that couldn't be read or compressed. */ failed: number }
  | { status: "canceled" }
  | { status: "denied" };

/**
 * Lets the user pick up to `limit` photos or take one, and compresses them to
 * WebP. The picker and the camera leave the app, so the lock is suspended.
 * A photo that fails is skipped and counted; the rest are kept.
 */
export async function pickPhotos(source: PhotoSource, limit: number): Promise<PickResult> {
  const result = await withLockSuspended(async () => {
    // No extra lossy pass, EXIF or base64: we compress once, below.
    const options = { mediaTypes: ["images"], quality: 1, exif: false, base64: false } satisfies ImagePicker.ImagePickerOptions;
    if (source === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) return "denied" as const;
      return ImagePicker.launchCameraAsync(options);
    }
    // The system photo picker needs no permission for images.
    return ImagePicker.launchImageLibraryAsync({
      ...options,
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
      orderedSelection: true,
    });
  });
  if (result === "denied") return { status: "denied" };
  if (result.canceled) return { status: "canceled" };

  const uris: string[] = [];
  let failed = 0;
  // One at a time, never Promise.all: several decoded photos at once can run out of memory.
  for (const asset of result.assets.slice(0, limit)) {
    try {
      uris.push(await compress(asset.uri));
    } catch (error) {
      console.error(error);
      failed++;
    }
  }
  return { status: "picked", uris, failed };
}

async function compress(uri: string): Promise<string> {
  // Downsampled while decoding, so the full-resolution bitmap is never in memory.
  // The same limit on both sides bounds the longest one (as displayed, after EXIF
  // rotation); the aspect ratio is kept and smaller photos aren't enlarged.
  const context = ImageManipulator.manipulate(uri, { maxWidth: MAX_SIDE, maxHeight: MAX_SIDE });
  try {
    const image = await context.renderAsync();
    try {
      const saved = await image.saveAsync({ format: SaveFormat.WEBP, compress: WEBP_QUALITY, base64: false });
      return saved.uri;
    } finally {
      // Native bitmaps would otherwise wait for garbage collection.
      image.release();
    }
  } finally {
    context.release();
  }
}

/** The app's settings, to allow the camera after a denial. They leave the app, so the lock is suspended. */
export function openAppSettings(): Promise<void> {
  return withLockSuspended(() => Linking.openSettings());
}
