// Cắt mặt bằng tầng từ PDF đã raster (source/_pdf/*hi) và mặt bằng tổng thể → public/assets/plans
import sharp from 'sharp'
import fs from 'node:fs'
const OUT = 'public/assets/plans'
fs.mkdirSync(OUT, { recursive: true })
const P = '../source/_pdf/'
const k = 2.5 // 5000 / 2000
const crop = async (src, [x, y, w, h], name, width = 2400) => {
  const r = { left: Math.round(x), top: Math.round(y), width: Math.round(w), height: Math.round(h) }
  const img = sharp(src, { limitInputPixels: false }).extract(r)
  await img.clone().resize({ width }).webp({ quality: 84 }).toFile(`${OUT}/${name}.webp`)
  await img.clone().resize({ width: 2000 }).jpeg({ quality: 85 }).toFile(`${P}${name}-2000.jpg`)
  console.log(name, r.width, r.height, '→ khung 2000 ×', Math.round((2000 * r.height) / r.width))
}
// S3: trang vuông 2000 (khung gốc); 2 mặt bằng lệch nhau 986.5 px theo chiều dọc
await crop(P + 's3hi/p01.jpg', [222 * k, 1040 * k, 1704 * k, 870 * k], 's3-typical')
await crop(P + 's3hi/p01.jpg', [222 * k, 53.5 * k, 1704 * k, 870 * k], 's3-12a')
await crop(P + 's4hi/p01.jpg', [85 * k, 175 * k, 1850 * k, 790 * k], 's4-typical')
await crop(P + 's4hi/p02.jpg', [85 * k, 175 * k, 1850 * k, 790 * k], 's4-12a')
const master = '../mặt bằng tiện ích tổng thể.final_TPMT.png'
await crop(master, [1356, 2025, 888, 556], 'c3-typical', 1776)
// nền sa bàn 3D + ảnh tổng thể đầy đủ
await sharp(master, { limitInputPixels: false }).extract({ left: 0, top: 0, width: 7000, height: 5516 }).resize({ width: 4096 }).webp({ quality: 82 }).toFile(`${OUT}/ground.webp`)
await sharp(master, { limitInputPixels: false }).resize({ width: 4000 }).webp({ quality: 82 }).toFile(`${OUT}/master.webp`)
console.log('done')
