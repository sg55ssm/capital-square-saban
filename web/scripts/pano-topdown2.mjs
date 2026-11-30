// Chiếu ảnh 360° xuống mặt đất với tâm lệch và kích thước tuỳ chọn (để đo chính xác).
// node scripts/pano-topdown2.mjs <360.jpg> <out.jpg> <cx> <cy> <halfRange> [N=2000]   (đơn vị: độ cao chụp h)
import sharp from 'sharp';
const [src, out, cxA, cyA, rA, nA] = process.argv.slice(2);
const cx = +cxA, cy = +cyA, range = +rA, N = +(nA ?? 2000);
const { data, info } = await sharp(src, { limitInputPixels: false }).raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, C = info.channels;
const o = Buffer.alloc(N * N * 3);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const a = cx + (i / (N - 1) * 2 - 1) * range, b = cy + (j / (N - 1) * 2 - 1) * range;
  const lat = Math.atan2(-1, Math.hypot(a, b));
  let u = Math.atan2(b, a) / (2 * Math.PI) + 0.5; u = ((u % 1) + 1) % 1;
  const v = 0.5 - lat / Math.PI;
  // nội suy song tuyến tính
  const fx = u * W - 0.5, fy = v * H - 0.5;
  const x0 = Math.floor(fx), y0 = Math.max(0, Math.floor(fy)), tx = fx - x0, ty = fy - Math.floor(fy);
  const y1 = Math.min(H - 1, y0 + 1), xa = ((x0 % W) + W) % W, xb = (xa + 1) % W, q = (j * N + i) * 3;
  for (let c = 0; c < 3; c++) {
    const p = (data[(y0 * W + xa) * C + c] * (1 - tx) + data[(y0 * W + xb) * C + c] * tx) * (1 - ty) + (data[(y1 * W + xa) * C + c] * (1 - tx) + data[(y1 * W + xb) * C + c] * tx) * ty;
    o[q + c] = p;
  }
}
await sharp(o, { raw: { width: N, height: N, channels: 3 } }).jpeg({ quality: 88 }).toFile(out);
console.log('ok', 'px/h =', (N - 1) / (2 * range));
