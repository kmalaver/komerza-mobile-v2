import { Directory, File, Paths } from "expo-file-system";

/**
 * Where queued files wait until they're uploaded. Under `document` (not
 * `cache`) so the OS never purges them before they reach the server.
 */
function uploadsDir(): Directory {
  return new Directory(Paths.document, "uploads");
}

/** Copies `sourceUri` into the uploads folder as `name`; returns the new file. */
export async function copyIntoUploads(sourceUri: string, name: string): Promise<File> {
  const dir = uploadsDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const target = new File(dir, name);
  await new File(sourceUri).copy(target);
  return target;
}

/**
 * A queued file by its `upload_queue.local_path`. That holds the name only:
 * on iOS the app's folder moves with each update. Older rows hold the full
 * URI; their name finds the file the same way.
 */
export function uploadFile(localPath: string): File {
  return new File(uploadsDir(), localPath.split("/").pop() ?? localPath);
}

export function deleteLocalFile(localPath: string) {
  const file = uploadFile(localPath);
  if (file.exists) file.delete();
}

/** On unpair: every pending file goes with the rest of the local data. */
export function deleteAllUploads() {
  const dir = uploadsDir();
  if (dir.exists) dir.delete();
}
