// Tiny Robot Coffee Buddy Art Jam — make.fun bounty entry.
// Copies the bundled AI-generated robot picture (robot.png) to /output/entry.png
// and verifies it against the bounty gates before exiting.
// Node stdlib only (fs, path). No network, no secrets, no eval.

const fs = require("fs");
const path = require("path");

const MAX_BYTES = 1048576; // 1 MiB
const MAX_DIM = 1024;

const src = path.join(__dirname, "robot.png");
const outDir = "/output";
const out = path.join(outDir, "entry.png");

function fail(message) {
  console.error("FAIL: " + message);
  process.exit(1);
}

// Read the bundled asset.
let data;
try {
  data = fs.readFileSync(src);
} catch (err) {
  fail("cannot read robot.png next to main.ts: " + err.message);
}

// Gate 1: must be a PNG (8-byte signature).
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (data.length < 33 || !data.subarray(0, 8).equals(PNG_SIG)) {
  fail("robot.png is not a valid PNG");
}

// Gate 1b: the file must end with a complete IEND chunk (12 trailing bytes:
// length 0, "IEND", CRC). A truncated PNG would otherwise slip through.
const IEND = Buffer.from([
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);
if (!data.subarray(data.length - 12).equals(IEND)) {
  fail("robot.png is truncated: missing IEND chunk");
}
console.log("source robot.png OK (" + data.length + " bytes)");

// Gate 2: dimensions from the IHDR chunk (bytes 16-23, big-endian).
// The bounty wants one square picture, so width must equal height.
const width = data.readUInt32BE(16);
const height = data.readUInt32BE(20);
if (width !== height) {
  fail("entry must be square, got " + width + "x" + height);
}
if (width === 0 || height === 0 || width > MAX_DIM || height > MAX_DIM) {
  fail("dimensions " + width + "x" + height + " exceed " + MAX_DIM + "x" + MAX_DIM);
}

// Gate 3: file size.
if (data.length > MAX_BYTES) {
  fail("size " + data.length + " bytes exceeds " + MAX_BYTES);
}

// Write the entry and confirm the bytes on disk match.
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(out, data);
const written = fs.readFileSync(out);
if (!written.equals(data)) {
  fail("entry.png on disk does not match robot.png");
}

console.log(
  "OK: wrote " + out + " (" + width + "x" + height + ", " + data.length + " bytes)"
);
