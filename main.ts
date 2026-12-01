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

// Gate 1c: CRC-32 of the IHDR chunk (IEEE 802.3, table-based, Node stdlib
// only). The CRC covers the chunk type "IHDR" (bytes 12-15) plus its 13
// data bytes (bytes 16-28); the stored CRC is bytes 29-32, big-endian.
// Checked BEFORE reading the dimensions, so a corrupted header can never
// pass as a valid square picture.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

if (data.subarray(12, 16).toString("ascii") !== "IHDR") {
  fail("robot.png is not a valid PNG: first chunk is not IHDR");
}
const ihdrCrcActual = crc32(data.subarray(12, 29));
const ihdrCrcStored = data.readUInt32BE(29);
if (ihdrCrcActual !== ihdrCrcStored) {
  fail(
    "IHDR CRC32 mismatch: stored 0x" +
      ihdrCrcStored.toString(16).padStart(8, "0") +
      ", computed 0x" +
      ihdrCrcActual.toString(16).padStart(8, "0") +
      " — robot.png header is corrupted"
  );
}
console.log(
  "IHDR CRC32 OK (0x" + ihdrCrcStored.toString(16).padStart(8, "0") + ")"
);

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
