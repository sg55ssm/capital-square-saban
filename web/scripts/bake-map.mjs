// Ghép ảnh bản đồ OpenStreetMap quanh dự án thành một ảnh nền tĩnh + toạ độ đặt ảnh trong mô hình.
//   → public/assets/plans/map.webp, src/data/map.json
// Chạy trong web/: node --experimental-strip-types scripts/bake-map.mjs
// Bản đồ © OpenStreetMap contributors (ODbL) — giao diện phải ghi nguồn. Chỉ tải ~80 ô một lần lúc build.
import sharp from 'sharp';
import fs from 'node:fs';

const { AMENITY, siteToWorld } = await import('../src/data/project.ts');
const UA = 'site-model-basemap-bake/1.0 (one-off static bake)';
const Z = 18;
const HALF = 560; // m quanh tâm khu đất

// 1. Mốc khớp: nhà thờ An Hải (way 693383334). Tâm hình bao của nó ↔ tâm nhà thờ trong mô hình.
// Toạ độ tâm hình bao nhà thờ trên OpenStreetMap, đo ngày 30/11/2026 qua Overpass
// (đỉnh đầu tiên 16.0694149, 108.2296778 nằm cách tâm 13,7 m về Tây và 24,2 m về Bắc).
const lat0 = 16.069196;
const lon0 = 108.2298058;
const [cx, cz] = siteToWorld(...AMENITY.church.center);
const MX = 111320 * Math.cos((lat0 * Math.PI) / 180);
const MY = 110574;
// mô hình: x = Đông, z = Nam (mặt bằng tổng thể gần như trùng hướng Bắc thật: đường Trần Hưng Đạo lệch < 1°)
const toWorld = (lat, lon) => [cx + (lon - lon0) * MX, cz - (lat - lat0) * MY];
const toLL = (x, z) => [lat0 - (z - cz) / MY, lon0 + (x - cx) / MX];

// 2. Dải ô bản đồ phủ vùng ±HALF quanh gốc mô hình
const n = 2 ** Z;
const tx = (lon) => ((lon + 180) / 360) * n;
const ty = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
const lonOf = (x) => (x / n) * 360 - 180;
const latOf = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
const [latN, lonW] = toLL(-HALF, -HALF);
const [latS, lonE] = toLL(HALF, HALF);
const x0 = Math.floor(tx(lonW)), x1 = Math.floor(tx(lonE)), y0 = Math.floor(ty(latN)), y1 = Math.floor(ty(latS));
const cols = x1 - x0 + 1, rows = y1 - y0 + 1;
console.log('ô bản đồ', cols, '×', rows, '=', cols * rows);

const comps = [];
for (let y = y0; y <= y1; y++)
  for (let x = x0; x <= x1; x++) {
    const r = await fetch(`https://tile.openstreetmap.org/${Z}/${x}/${y}.png`, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error(`ô ${x}/${y}: ${r.status}`);
    comps.push({ input: Buffer.from(await r.arrayBuffer()), left: (x - x0) * 256, top: (y - y0) * 256 });
    await new Promise((s) => setTimeout(s, 120)); // tải chậm rãi, đúng quy định sử dụng ô bản đồ
  }
const info = await sharp({ create: { width: cols * 256, height: rows * 256, channels: 3, background: '#f2efe9' } })
  .composite(comps).webp({ quality: 88 }).toFile('public/assets/plans/map.webp');
const [wx0, wz0] = toWorld(latOf(y0), lonOf(x0));
const [wx1, wz1] = toWorld(latOf(y1 + 1), lonOf(x1 + 1));
const out = { x0: +wx0.toFixed(2), z0: +wz0.toFixed(2), x1: +wx1.toFixed(2), z1: +wz1.toFixed(2), zoom: Z, anchor: { lat: lat0, lon: lon0 } };
fs.writeFileSync('src/data/map.json', JSON.stringify(out, null, 1));
console.log(info.width, '×', info.height, Math.round(info.size / 1024) + ' KB', out, 'm/px', ((wx1 - wx0) / info.width).toFixed(3));
