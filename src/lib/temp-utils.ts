import os from "os"
import path from "path"

export function getTempServeDir(): string {
  let username = "default"
  try {
    username = os.userInfo().username || "default"
  } catch {}
  // Replace spaces or special characters in username to keep path clean
  const cleanUsername = username.replace(/[^a-zA-Z0-9_-]/g, "")
  return path.join(os.tmpdir(), `shopee-pub-serve-${cleanUsername}`)
}
