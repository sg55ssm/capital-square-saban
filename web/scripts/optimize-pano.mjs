// Ảnh 360° (equirectangular 2:1) → WebP 3 cấp để tải dần. Usage (trong web/): node scripts/optimize-pano.mjs [file] [id]
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

sharp.cache(false);
const src = path.resolve(process.argv[2] ?? '../360.jpg');
const id = process.argv[3] ?? 'site-aerial';
const OUT = path.resolve('public/assets/pano');
fs.mkdirSync(OUT, { recursive: true });
for (const w of [2048, 4096, 8192]) {
  const info = await sharp(src, { limitInputPixels: false })
    .resize({ width: w, height: w / 2, fit: 'fill' })
    .webp({ quality: w === 2048 ? 72 : 82, effort: 5 })
    .toFile(path.join(OUT, `${id}-${w}.webp`));
  console.log(id, w, Math.round(info.size / 1024) + ' KB');
}
