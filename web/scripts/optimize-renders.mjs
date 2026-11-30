// Chuyển ảnh trong ../source sang WebP nhiều cỡ + manifest src/data/renders.json
// Chạy trong web/: node scripts/optimize-renders.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

sharp.cache(false);
sharp.concurrency(2);

const ROOT = path.resolve('../source');
const OUT = path.resolve('public/assets/renders');
const MANIFEST = path.resolve('src/data/renders.json');
const SIZES = [640, 1920];
fs.mkdirSync(OUT, { recursive: true });

const slug = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const DIRS = {
  phoicanh: { cat: 'exterior', group: 'Phối cảnh dự án' },
  tienich: { cat: 'amenity', group: 'Tiện ích & cảnh quan' },
  'noithat/1PN': { cat: 'interior', group: 'Nội thất căn 1 phòng ngủ' },
  'noithat/2PN': { cat: 'interior', group: 'Nội thất căn 2 phòng ngủ' },
  'noithat/3PN': { cat: 'interior', group: 'Nội thất căn 3 phòng ngủ' },
  hudson: { cat: 'interior', group: 'Căn hộ Hudson Place' },
  panorama: { cat: 'progress', group: 'Flycam tiến độ 06.2026' },
};
const SKIP = /^(Final_Map|Final_TienIch|DIFF 2026)/i;

const prev = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : [];
const out = [];
const seen = new Set();
for (const [dir, meta] of Object.entries(DIRS)) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) continue;
  const files = fs.readdirSync(abs).filter((f) => /\.(jpe?g|png)$/i.test(f) && !SKIP.test(f))
    .sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  for (const f of files) {
    const base = f.normalize('NFC').replace(/\.(jpe?g|png)$/i, '');
    const id = slug(`${dir}-${base}`).slice(0, 60);
    if (seen.has(id)) continue;
    seen.add(id);
    const old = prev.find((r) => r.id === id);
    if (old && SIZES.every((w) => fs.existsSync(path.join(OUT, `${id}-${w}.webp`)))) { out.push(old); continue; }
    try {
      const src = path.join(abs, f);
      const m = await sharp(src, { limitInputPixels: false }).metadata();
      for (const w of SIZES)
        await sharp(src, { limitInputPixels: false }).rotate().resize({ width: w, withoutEnlargement: true })
          .webp({ quality: w <= 640 ? 70 : 80, effort: 4 }).toFile(path.join(OUT, `${id}-${w}.webp`));
      const tiny = await sharp(src, { limitInputPixels: false }).resize({ width: 24 }).webp({ quality: 40 }).toBuffer();
      out.push({ id, ...meta, title: base, w: m.width, h: m.height, blur: `data:image/webp;base64,${tiny.toString('base64')}` });
      console.log('ok', id);
    } catch (e) { console.log('SKIP', f, e.message); }
  }
}
fs.writeFileSync(MANIFEST, JSON.stringify(out, null, 1));
console.log(out.length, 'ảnh →', MANIFEST);
