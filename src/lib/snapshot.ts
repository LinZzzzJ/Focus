import { constants } from "node:fs";
import { open } from "node:fs/promises";

export async function snapshot(path: string) {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > 4000000) throw Error("Invalid snapshot");
    return await file.readFile();
  } finally {
    await file.close();
  }
}
