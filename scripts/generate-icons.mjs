import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

// Cubic geometry shared with source.svg, in a 100x100 coordinate space.
const curves = [
  [[34,68],[13,39],[28,15],[52,15]], [[52,15],[78,15],[85,39],[67,56]],
  [[67,56],[57,66],[66,81],[48,85]], [[48,85],[40,88],[34,81],[34,75]],
  [[39,45],[35,27],[62,25],[63,43]], [[63,43],[64,53],[48,50],[47,63]],
];
const points = curves.flatMap(curve => Array.from({ length: 201 }, (_, i) => {
  const t = i / 200, u = 1 - t;
  return [0,1].map(axis => u**3*curve[0][axis] + 3*u*u*t*curve[1][axis] + 3*u*t*t*curve[2][axis] + t**3*curve[3][axis]);
}));
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type); const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length, 0); name.copy(result, 4); data.copy(result, 8);
  result.writeUInt32BE(crc32(Buffer.concat([name, data])), data.length + 8); return result;
}
function png(size) {
  const rows = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = (x + .5) * 100 / size, py = (y + .5) * 100 / size;
    let distance = Infinity;
    for (const [cx,cy] of points) distance = Math.min(distance, Math.hypot(px-cx, py-cy));
    const coverage = Math.max(0, Math.min(1, (2.25-distance) * size / 100 + .5));
    const offset = y * (size * 4 + 1) + 1 + x * 4;
    const background = [40,43,55], gold = [212,176,100];
    for (let axis = 0; axis < 3; axis++) rows[offset+axis] = Math.round(background[axis] + coverage * (gold[axis]-background[axis]));
    rows[offset+3] = 255;
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size,0); ihdr.writeUInt32BE(size,4); ihdr[8]=8; ihdr[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ihdr),chunk("IDAT",deflateSync(rows,{level:9})),chunk("IEND",Buffer.alloc(0))]);
}
const directory = new URL("../public/icons/", import.meta.url);
mkdirSync(directory, { recursive: true });
for (const size of [192,512]) writeFileSync(new URL(`icon-${size}.png`, directory), png(size));
