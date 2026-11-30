// Tìm tán cây trên ảnh nền (public/assets/plans/ground.webp) → src/data/trees.json
// Mỗi cây: [x, z, y, bán kính, trongKhuĐất(1/0)] theo hệ toạ độ mô hình (m).
// Chạy trong web/: node --experimental-strip-types scripts/detect-trees.mjs
import sharp from 'sharp';
import fs from 'node:fs';

const P = await import('../src/data/project.ts');
const { GROUND, SITE_POLY, PODIUMS, PODIUM_HEIGHT, AMENITY, TOWERS, CONTEXT, siteToWorld } = P;
const toW = (poly) => poly.map(([x, y]) => siteToWorld(x, y));
const inPoly = (pts, x, z) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const site = toW(SITE_POLY);
const podiums = PODIUMS.map((p) => toW(p.poly));
const mall = toW(AMENITY.mall.poly);
// chân các tòa (hình chữ nhật xoay) — không trồng cây xuyên qua tòa
const towers = [
  ...TOWERS.map((t) => ({ c: siteToWorld(...t.site), size: t.size, rot: 0 })),
  ...CONTEXT.map((t) => ({ c: siteToWorld(...t.site), size: t.size, rot: t.rot })),
];
const inTower = (x, z) =>
  towers.some(({ c, size, rot }) => {
    const dx = x - c[0];
    const dz = z - c[1];
    const lx = dx * Math.cos(rot) - dz * Math.sin(rot);
    const lz = dx * Math.sin(rot) + dz * Math.cos(rot);
    return Math.abs(lx) < size[0] / 2 + 3.5 && Math.abs(lz) < size[1] / 2 + 3.5;
  });
const [cx, cz] = siteToWorld(...AMENITY.church.center);

const { data, info } = await sharp('public/assets/plans/ground.webp').removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const [gx0, gz0] = siteToWorld(GROUND.x0, GROUND.y0);
const [gx1, gz1] = siteToWorld(GROUND.x1, GROUND.y1);
const pxPerM = W / (gx1 - gx0);
const CELL = 5.2; // m
const cp = Math.round(CELL * pxPerM);
const rnd = (i) => Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1;
const out = [];
let n = 0;
for (let y = 0; y + cp <= H; y += cp)
  for (let x = 0; x + cp <= W; x += cp) {
    let cnt = 0, sum = 0, sum2 = 0, sx = 0, sy = 0;
    for (let j = 0; j < cp; j += 2)
      for (let i = 0; i < cp; i += 2) {
        const k = ((y + j) * W + x + i) * 3;
        const r = data[k], g = data[k + 1], b = data[k + 2];
        // tán cây: xanh lá đậm (cỏ sáng và phẳng hơn → loại bằng độ lệch chuẩn bên dưới)
        if (g > r + 14 && g > b + 22 && g < 190 && g > 45) {
          const l = 0.3 * r + 0.6 * g + 0.1 * b;
          cnt++; sum += l; sum2 += l * l; sx += i; sy += j;
        }
      }
    const tot = (cp / 2) * (cp / 2);
    const frac = cnt / tot;
    if (frac < 0.3) continue;
    const mean = sum / cnt;
    const sd = Math.sqrt(Math.max(0, sum2 / cnt - mean * mean));
    if (sd < 13) continue; // bãi cỏ / mái xanh phẳng
    const px = x + sx / cnt;
    const py = y + sy / cnt;
    const wx = gx0 + px / pxPerM;
    const wz = gz0 + py / pxPerM;
    if (inTower(wx, wz) || inPoly(mall, wx, wz)) continue;
    if (Math.abs(wx - cx) < 15 && Math.abs(wz - cz) < 27) continue; // mái nhà thờ
    const onPodium = podiums.some((p) => inPoly(p, wx, wz));
    const inside = inPoly(site, wx, wz) ? 1 : 0;
    const s = (onPodium ? 1.1 : 1.7) + frac * 1.2 + rnd(n) * 0.6;
    out.push([+wx.toFixed(1), +wz.toFixed(1), onPodium ? PODIUM_HEIGHT + 0.7 : 0, +s.toFixed(2), inside]);
    n++;
  }
fs.writeFileSync('src/data/trees.json', JSON.stringify(out));
console.log(out.length, 'cây;', out.filter((t) => t[4]).length, 'trong khu đất;', out.filter((t) => t[2] > 0).length, 'trên khối đế');
