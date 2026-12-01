// Local grader-style test for the Tiny Robot Coffee Buddy entry.
// Runs main.ts twice the way the grader does (CWD=/, fresh /output, then
// /output holding a stale file) and checks the two entry.png files are
// byte-identical and pass the bounty gates.
// Usage: node test-entry.mjs [repo-dir]

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const repoDir = path.resolve(process.argv[2] || ".");
const mainTs = path.join(repoDir, "main.ts");
const OUT_DIR = "/output";
const OUT = path.join(OUT_DIR, "entry.png");
const MAX_BYTES = 1048576;

function sha256(file) {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function pngDims(buf) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!buf.subarray(0, 8).equals(sig)) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function runOnce(label) {
  // Simulate the grader: run from CWD=/ with node on the repo's main.ts.
  const r = spawnSync("node", [mainTs], {
    cwd: "/",
    encoding: "utf8",
    timeout: 60000,
  });
  console.log(`--- ${label} ---`);
  console.log(`exit: ${r.status}`);
  if (r.stdout) console.log(`stdout: ${r.stdout.trim()}`);
  if (r.stderr) console.log(`stderr: ${r.stderr.trim()}`);
  if (r.status !== 0) {
    console.log(`RESULT: ${label} FAILED (exit ${r.status})`);
    process.exit(1);
  }
  const buf = fs.readFileSync(OUT);
  const dims = pngDims(buf);
  if (!dims) {
    console.log(`RESULT: ${label} FAILED (not a PNG)`);
    process.exit(1);
  }
  console.log(`entry.png: ${buf.length} bytes, ${dims.width}x${dims.height}, sha256 ${sha256(OUT)}`);
  if (buf.length > MAX_BYTES || dims.width > 1024 || dims.height > 1024) {
    console.log(`RESULT: ${label} FAILED (gate)`);
    process.exit(1);
  }
  return sha256(OUT);
}

// Grader run 1: /output empty.
fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });
const hash1 = runOnce("run 1 (empty /output)");

// Grader run 2: /output holds a stale file first.
fs.writeFileSync(OUT, Buffer.from("stale garbage from a previous run"));
const hash2 = runOnce("run 2 (stale /output/entry.png)");

console.log("--- verdict ---");
console.log(`run 1 sha256: ${hash1}`);
console.log(`run 2 sha256: ${hash2}`);
if (hash1 !== hash2) {
  console.log("RESULT: FAIL — entry.png differs between runs (not deterministic)");
  process.exit(1);
}
console.log("RESULT: PASS — exit 0 both runs, gates pass, byte-identical entry.png");
