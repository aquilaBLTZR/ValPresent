// Broadcast Link (2.0.9) runs Cloudflare's tunnel program, cloudflared, next to vPresenter. This puts the pinned version
// in vendor/cloudflared (git-ignored), checked against its SHA-256, with its licence. The release workflow runs it before
// electron-builder, which copies the folder into the app's resources (build.extraResources in package.json).
//   node tools/cloudflared/get.mjs
// To move to a newer cloudflared, change VERSION and SHA256 (the release page lists the checksum of every file).
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "2026.12.2";
const SHA256 = "6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264";
const BASE = `https://github.com/cloudflare/cloudflared/releases/download/${VERSION}/`;
const LICENSE = `https://raw.githubusercontent.com/cloudflare/cloudflared/${VERSION}/LICENSE`;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const dir = path.join(root, "vendor", "cloudflared");
const exe = path.join(dir, "cloudflared.exe");
const sha = buf => createHash("sha256").update(buf).digest("hex");

async function have() {
  try { return sha(await readFile(exe)) === SHA256; } catch { return false; }
}

async function get(url) {
  const r = await fetch(url, { redirect: "follow" });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

await mkdir(dir, { recursive: true });
if (await have()) {
  console.log(`cloudflared ${VERSION} is already in vendor/cloudflared`);
} else {
  const bin = await get(BASE + "cloudflared-windows-amd64.exe");
  const got = sha(bin);
  if (got !== SHA256) throw new Error(`cloudflared ${VERSION}: SHA-256 ${got}, expected ${SHA256}`);
  await writeFile(exe + ".part", bin);
  await rename(exe + ".part", exe);
  console.log(`cloudflared ${VERSION}: ${bin.length} bytes, checksum OK`);
}
await writeFile(path.join(dir, "LICENSE.txt"), await get(LICENSE));
await writeFile(path.join(dir, "VERSION.txt"), VERSION + "\n");
