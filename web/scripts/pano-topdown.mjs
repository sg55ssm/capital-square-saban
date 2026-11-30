// Chiếu ảnh 360° xuống mặt đất (nhìn từ trên xuống) để đo độ cao chụp / vị trí lô đất.
// Usage (trong web/): node scripts/pano-topdown.mjs ../360.jpg out.jpg 1.2   (1.2 = nửa cạnh, theo đơn vị độ cao chụp)
// Re-project the equirect 360 photo onto the ground plane (top-down) to measure the plot.
import { createRequire } from 'node:module';
const sharp = createRequire(import.meta.url)('sharp');
const [src, out, rangeArg] = process.argv.slice(2);
const range = Number(rangeArg ?? 3); // half-size in units of camera height
const { data, info } = await sharp(src, { limitInputPixels: false }).raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, C = info.channels;
const N = 1200;
const o = Buffer.alloc(N * N * 3);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  // image right = +a, image down = +b, in units of height; direction (a, -1, b) in "photo" frame
  const a = (i / (N - 1) * 2 - 1) * range, b = (j / (N - 1) * 2 - 1) * range;
  // photo frame: u angle phi = atan2(b, a) measured like equirect: dir=(cos phi cos lat, sin lat, sin phi cos lat)
  const r = Math.hypot(a, b);
  const lat = Math.atan2(-1, r);
  const phi = Math.atan2(b, a);
  let u = phi / (2 * Math.PI) + 0.5; u = ((u % 1) + 1) % 1;
  const v = 0.5 - lat / Math.PI;
  const x = Math.min(W - 1, Math.floor(u * W)), y = Math.min(H - 1, Math.floor(v * H));
  const k = (y * W + x) * C, q = (j * N + i) * 3;
  o[q] = data[k]; o[q + 1] = data[k + 1]; o[q + 2] = data[k + 2];
}
await sharp(o, { raw: { width: N, height: N, channels: 3 } }).jpeg({ quality: 80 }).toFile(out);
console.log('ok');
