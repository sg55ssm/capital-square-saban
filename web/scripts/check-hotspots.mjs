import sharp from 'sharp'
const m = await import('../src/data/project.ts')
for (const t of m.TOWERS.filter((t) => t.floors[0].plan)) {
  const { w, h, box } = t.frame
  const polys = t.floors[0].units.map((u) => `<polygon points="${u.poly.map((p) => p.join(',')).join(' ')}" fill="rgba(255,0,0,.12)" stroke="red" stroke-width="5"/><text x="${u.label[0]}" y="${u.label[1]}" font-size="44" fill="blue" text-anchor="middle">${u.no}</text>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${polys}<rect x="${box[0]}" y="${box[1]}" width="${box[2] - box[0]}" height="${box[3] - box[1]}" fill="none" stroke="lime" stroke-width="4"/></svg>`
  await sharp(`public/assets/plans/${t.floors[0].plan}.webp`).resize(w, h, { fit: 'fill' }).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 80 }).toFile(`../source/_pdf/ov-${t.id}.jpg`)
}
