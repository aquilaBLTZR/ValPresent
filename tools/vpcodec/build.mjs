// VPCodec's converter (2.0.14) is a Rust program, native/vpcodec. This builds it and puts it in vendor/vpcodec
// (git-ignored) with the licences of the crates it is built from; electron-builder copies that folder into the app's
// resources (build.extraResources in package.json), and the source folder's vPresenter runs it from there.
//   node tools/vpcodec/build.mjs
// Needs Rust (https://rustup.rs). The release workflow runs it before electron-builder.
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const crate = path.join(root, "native", "vpcodec");
const manifest = path.join(crate, "Cargo.toml");
const dir = path.join(root, "vendor", "vpcodec");

// cargo on the PATH, else where rustup puts it
const home = path.join(os.homedir(), ".cargo", "bin");
const cargo = spawnSync("cargo", ["--version"], { encoding: "utf8" }).status === 0 ? "cargo" : path.join(home, "cargo.exe");
const env = { ...process.env, PATH: home + path.delimiter + (process.env.PATH || "") };

function run(args, opts = {}) {
  const r = spawnSync(cargo, args, { env, encoding: "utf8", maxBuffer: 64 << 20, ...opts });
  if (r.error) throw new Error(`cargo could not start (${r.error.message}): install Rust from https://rustup.rs`);
  if (r.status !== 0) throw new Error(`cargo ${args[0]} failed (exit ${r.status})\n${r.stderr || ""}`);
  return r.stdout;
}

console.log("Building native/vpcodec …");
run(["build", "--release", "--locked", "--manifest-path", manifest], { stdio: ["ignore", "inherit", "inherit"] });
const exe = path.join(crate, "target", "release", "vpcodec.exe");
if (!existsSync(exe)) throw new Error("no vpcodec.exe after the build");
await mkdir(dir, { recursive: true });
await copyFile(exe, path.join(dir, "vpcodec.exe"));

// The licences of every crate in the build (all MIT, Apache-2.0 or Zlib), next to the program they are part of.
const meta = JSON.parse(run(["metadata", "--format-version", "1", "--locked", "--manifest-path", manifest, "--filter-platform", "x86_64-pc-windows-msvc"]));
const used = new Set(meta.resolve.nodes.map(n => n.id));
const parts = [];
for (const p of meta.packages.filter(p => used.has(p.id) && p.name !== "vpcodec").sort((a, b) => a.name.localeCompare(b.name))) {
  const where = path.dirname(p.manifest_path);
  const files = (await readdir(where)).filter(f => /^(licen[cs]e|copying|notice)/i.test(f)).sort();
  const texts = [];
  for (const f of files) texts.push(`--- ${f} ---\n` + (await readFile(path.join(where, f), "utf8")).trim());
  parts.push(`${p.name} ${p.version} (${p.license || "see below"})${p.repository ? "\n" + p.repository : ""}\n\n${texts.join("\n\n") || "(no licence file in the crate; its licence is " + (p.license || "unknown") + ")"}`);
}
await writeFile(path.join(dir, "THIRD-PARTY-LICENSES.txt"),
  "vPresenter's VPCodec converter (vpcodec.exe) is built from these Rust crates.\n\n" + parts.join("\n\n" + "=".repeat(78) + "\n\n") + "\n");

const v = spawnSync(path.join(dir, "vpcodec.exe"), ["--version"], { encoding: "utf8" });
console.log(`${(v.stdout || "").trim() || "vpcodec"} -> ${path.relative(root, path.join(dir, "vpcodec.exe"))} (${parts.length} crates' licences)`);
