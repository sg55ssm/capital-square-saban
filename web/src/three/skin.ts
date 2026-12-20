import * as THREE from 'three';
import { BALCONY, BAND, BAYS, FLOOR_H, PALETTE, PENTHOUSE, type Volume } from './facade';

/**
 * Lớp vỏ chi tiết của tòa, đọc từ cận cảnh phối cảnh (07.jpg, 02.jpg, 06.jpg):
 *  - tường ốp gỗ VÁN DỌC rộng ~0,55 m, cửa sổ khung tối 2 × 3 ô; phần còn lại là cửa kính lùa suốt trần;
 *  - mỗi texture kèm bản đồ pháp tuyến (khe ván, gờ khung) và bản đồ nhám/kim loại (kính bóng phản chiếu trời,
 *    gỗ nhám) để kính bắt ánh sáng môi trường thật;
 *  - penthouse kính 2 tầng đố đồng mảnh, mái phẳng dốc một chiều có cánh uốn ở mép ngoài;
 *  - khối đế: lam kim loại màu champagne hình chạc (một thân ở dưới tách thành hai nhánh lên diềm mái).
 */
export const SKIN = {
  champagne: '#d9c8a6',
  champagneDark: '#b7a27c',
  concrete: '#8f8c86',
  soffit: '#a8703f',
};

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}
function rand(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}
function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}
const rgb = (r: number, g: number, b: number) => `rgb(${r | 0},${g | 0},${b | 0})`;
/** ORM: kênh G = độ nhám, kênh B = độ kim loại (three đọc roughnessMap.g và metalnessMap.b). */
const orm = (rough: number, metal: number) => rgb(255, rough * 255, metal * 255);
const GLASS = orm(0.07, 0.62);
const WOOD = orm(0.72, 0);
const FRAME = orm(0.42, 0.35);
const PAINT = orm(0.6, 0);

export interface FacadeSet {
  map: THREE.Texture;
  normal: THREE.Texture;
  orm: THREE.Texture;
  emissive: THREE.Texture;
}

/**
 * Một tầng căn hộ × 16 nhịp (52,8 m × 3,3 m).
 * `band` = vẽ luôn dải ban công + trụ + khe (cho tòa bối cảnh là khối hộp); tòa đang bán có hình khối thật.
 */
export function towerTextures(band: boolean): FacadeSet {
  const PX = 128;
  const W = PX * BAYS;
  const H = 256;
  const [c, g] = canvas(W, H);
  const [n, gn] = canvas(W, H);
  const [o, go] = canvas(W, H);
  const [e, ge] = canvas(W, H);
  gn.fillStyle = rgb(128, 128, 255);
  gn.fillRect(0, 0, W, H);
  go.fillStyle = PAINT;
  go.fillRect(0, 0, W, H);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, W, H);
  const r = rand(band ? 29 : 11);
  const bandPx = Math.round((BAND / FLOOR_H) * H);
  const top = 8; // dầm trần
  const bot = H - bandPx; // mép trên dải ban công (phần dưới bị dải che)

  const edgeN = (x: number, y: number, h: number) => {
    // gờ dọc: bên trái nghiêng sang trái, bên phải nghiêng sang phải
    gn.fillStyle = rgb(70, 128, 220);
    gn.fillRect(x - 1, y, 1, h);
    gn.fillStyle = rgb(186, 128, 220);
    gn.fillRect(x, y, 1, h);
  };
  const wood = (x: number, w: number) => {
    const PL = 21; // một tấm ván ≈ 0,55 m
    for (let px = x; px < x + w; px += PL) {
      const k = 0.86 + r() * 0.26;
      g.fillStyle = rgb(150 * k, 100 * k, 62 * k);
      g.fillRect(px, 0, Math.min(PL, x + w - px), H);
      // vân gỗ mảnh
      for (let i = 0; i < 4; i++) {
        g.fillStyle = `rgba(60,34,16,${0.05 + r() * 0.08})`;
        g.fillRect(px + 2 + r() * (PL - 4), 0, 1, H);
      }
      g.fillStyle = '#4a2c17';
      g.fillRect(px, 0, 1.5, H);
      edgeN(px, 0, H);
    }
    go.fillStyle = WOOD;
    go.fillRect(x, 0, w, H);
  };
  const pane = (x: number, y: number, w: number, h: number, lit: boolean, k: number) => {
    const grad = g.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, '#93a6b6');
    grad.addColorStop(0.55, '#5d7183');
    grad.addColorStop(1, '#3d4b59');
    g.fillStyle = grad;
    g.fillRect(x, y, w, h);
    go.fillStyle = GLASS;
    go.fillRect(x, y, w, h);
    if (lit) {
      const eg = ge.createLinearGradient(0, y, 0, y + h);
      eg.addColorStop(0, `rgba(255,214,150,${k})`);
      eg.addColorStop(1, `rgba(255,176,104,${k * 0.75})`);
      ge.fillStyle = eg;
      ge.fillRect(x, y, w, h);
    }
  };
  const bar = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = PALETTE.frame;
    g.fillRect(x, y, w, h);
    go.fillStyle = FRAME;
    go.fillRect(x, y, w, h);
    ge.fillStyle = '#000';
    ge.fillRect(x, y, w, h);
    if (h > w) edgeN(x, y, h);
  };

  for (let b = 0; b < BAYS; b++) {
    const x = b * PX;
    const m = b % 8;
    if (m < 2) {
      // tường ốp gỗ; nhịp thứ hai có cửa sổ khung tối 2 × 3 ô
      wood(x, PX);
      if (m === 1) {
        const wx = x + 60;
        const ww = 54;
        const wy = top + 14;
        const wh = bot - wy - 4;
        bar(wx - 4, wy - 4, ww + 8, wh + 8);
        const lit = r() < 0.5;
        const k = 0.6 + r() * 0.4;
        for (let i = 0; i < 2; i++)
          for (let j = 0; j < 3; j++) pane(wx + i * (ww / 2) + 1.5, wy + j * (wh / 3) + 1.5, ww / 2 - 3, wh / 3 - 3, lit, k);
      }
      continue;
    }
    // cửa kính lùa suốt trần: 3 cánh, khung tối mảnh
    const lit = r() < 0.58;
    const k = 0.5 + r() * 0.5;
    pane(x, top, PX, bot - top, lit, k);
    // rèm / tường trong nhà: vài mảng sáng mờ sau kính
    if (r() < 0.45) {
      const cw = 14 + r() * 26;
      const cx = x + 6 + r() * (PX - cw - 12);
      g.fillStyle = 'rgba(226,218,204,0.42)';
      g.fillRect(cx, top + 4, cw, bot - top - 4);
      for (let i = 2; i < cw; i += 5) {
        g.fillStyle = 'rgba(120,112,100,0.22)';
        g.fillRect(cx + i, top + 4, 1, bot - top - 4);
      }
    }
    for (const fx of [0, PX / 3, (PX * 2) / 3]) bar(x + fx - 1.5, top, 3.5, bot - top);
    bar(x, top, PX, 4);
    if (m === 5) wood(x + PX - 26, 26); // trụ gỗ hẹp giữa hai căn
  }
  // dầm trần + bóng đổ của ban công tầng trên
  g.fillStyle = '#d9d4c8';
  g.fillRect(0, 0, W, top);
  const sh = g.createLinearGradient(0, top, 0, top + 70);
  sh.addColorStop(0, 'rgba(8,12,18,0.55)');
  sh.addColorStop(1, 'rgba(8,12,18,0)');
  g.fillStyle = sh;
  g.fillRect(0, top, W, 70);

  if (band) {
    // dải ban công trắng dày ở chân tầng + LED
    g.fillStyle = PALETTE.white;
    g.fillRect(0, bot, W, bandPx);
    g.fillStyle = PALETTE.whiteShade;
    g.fillRect(0, bot, W, 3);
    go.fillStyle = PAINT;
    go.fillRect(0, bot, W, bandPx);
    ge.fillStyle = '#000';
    ge.fillRect(0, bot, W, bandPx);
    ge.fillStyle = 'rgba(255,233,196,1)';
    ge.fillRect(0, bot + bandPx * 0.55, W, 6);
    // trụ trắng đôi kẹp khe bê tông, mỗi 8 nhịp
    for (let b = 0; b <= BAYS; b += 8) {
      const x = b * PX;
      g.fillStyle = SKIN.concrete;
      g.fillRect(x - 54, 0, 108, H);
      g.fillStyle = PALETTE.white;
      g.fillRect(x - 76, 0, 30, H);
      g.fillRect(x + 46, 0, 30, H);
      go.fillStyle = PAINT;
      go.fillRect(x - 76, 0, 152, H);
      ge.fillStyle = '#000';
      ge.fillRect(x - 76, 0, 152, H);
      ge.fillStyle = 'rgba(255,233,196,0.9)';
      ge.fillRect(x - 77, 0, 2, H);
      ge.fillRect(x + 75, 0, 2, H);
    }
  }
  return { map: tex(c), normal: tex(n, false), orm: tex(o, false), emissive: tex(e) };
}

/** Kính penthouse 2 tầng: đố đứng màu đồng mảnh mỗi 1,6 m (UV của ExtrudeGeometry tính theo mét). */
export function penthouseTextures() {
  const [c, g] = canvas(128, 512);
  const [e, ge] = canvas(128, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#a3b3c0');
  grad.addColorStop(0.6, '#67798a');
  grad.addColorStop(1, '#465564');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 512);
  g.fillStyle = '#7a5a3c';
  g.fillRect(0, 0, 6, 512);
  g.fillStyle = '#3a2c20';
  g.fillRect(6, 0, 2, 512);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, 128, 512);
  ge.fillStyle = 'rgba(255,206,140,0.7)';
  ge.fillRect(8, 0, 120, 512);
  const map = tex(c);
  const emissive = tex(e);
  for (const t of [map, emissive]) t.repeat.set(1 / 1.6, 1 / PENTHOUSE);
  return { map, emissive };
}

/**
 * Khối đế, một nhịp 3 m (tâm nhịp = thân chạc; lam nổi khối thật đặt ở ranh nhịp):
 * diềm mái → hai nhánh lam chạy xuống → chụm lại thành một thân → cửa hàng tầng trệt.
 */
export const ARCADE_BAY = 3;
export function podiumTextures(): FacadeSet {
  const W = 256;
  const H = 1024;
  const [c, g] = canvas(W, H);
  const [n, gn] = canvas(W, H);
  const [o, go] = canvas(W, H);
  const [e, ge] = canvas(W, H);
  gn.fillStyle = rgb(128, 128, 255);
  gn.fillRect(0, 0, W, H);
  // kính: tối ở trên (văn phòng/dịch vụ), ấm sáng dần xuống cửa hàng
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#3c4651');
  grad.addColorStop(0.55, '#4c5560');
  grad.addColorStop(0.8, '#6e6a62');
  grad.addColorStop(1, '#8c7c64');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  go.fillStyle = GLASS;
  go.fillRect(0, 0, W, H);
  const eg = ge.createLinearGradient(0, 0, 0, H);
  eg.addColorStop(0, 'rgba(255,205,140,0.25)');
  eg.addColorStop(0.55, 'rgba(255,200,132,0.7)');
  eg.addColorStop(1, 'rgba(255,196,128,1)');
  ge.fillStyle = eg;
  ge.fillRect(0, 0, W, H);

  const CORN = 58; // diềm mái
  const SPLIT = 540; // chỗ hai nhánh chụm lại
  const STEM = 770; // chân thân chạc = trần tầng trệt
  // sàn các tầng + mái hiên tầng trệt (sau lam)
  for (const y of [300, 540]) {
    g.fillStyle = '#5b5348';
    g.fillRect(0, y, W, 9);
    ge.fillStyle = 'rgba(0,0,0,0.7)';
    ge.fillRect(0, y, W, 9);
  }
  // chạc: thân ở tâm nhịp, hai nhánh cách nhau 40% nhịp
  const cx = W / 2;
  const off = W * 0.2;
  const fork = (ctx: CanvasRenderingContext2D) => {
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(cx + s * off, CORN);
      ctx.lineTo(cx + s * off, SPLIT - 90);
      ctx.bezierCurveTo(cx + s * off, SPLIT - 20, cx, SPLIT - 40, cx, SPLIT + 30);
    }
    ctx.moveTo(cx, SPLIT + 20);
    ctx.lineTo(cx, STEM);
  };
  fork(g);
  g.lineWidth = 24;
  g.strokeStyle = SKIN.champagne;
  g.stroke();
  fork(go);
  go.lineWidth = 24;
  go.strokeStyle = orm(0.38, 0.55);
  go.stroke();
  fork(ge);
  ge.lineWidth = 24;
  ge.strokeStyle = '#000';
  ge.stroke();
  // cạnh sáng/tối của lam để có khối
  g.save();
  g.translate(-9, 0);
  fork(g);
  g.lineWidth = 5;
  g.strokeStyle = '#f4ead2';
  g.stroke();
  g.translate(19, 0);
  fork(g);
  g.strokeStyle = SKIN.champagneDark;
  g.stroke();
  g.restore();
  // dầm trần tầng trệt + biển hiệu + cửa hàng
  g.fillStyle = SKIN.champagne;
  g.fillRect(0, STEM, W, 20);
  go.fillStyle = orm(0.4, 0.5);
  go.fillRect(0, STEM, W, 20);
  g.fillStyle = '#2b2622';
  g.fillRect(0, STEM + 20, W, 26);
  ge.fillStyle = '#000';
  ge.fillRect(0, STEM, W, 46);
  ge.fillStyle = 'rgba(255,236,200,0.85)';
  ge.fillRect(70, STEM + 28, 116, 9);
  g.fillStyle = '#3a3128';
  g.fillRect(cx - 2, STEM + 46, 4, H - STEM - 46);
  // diềm mái
  g.fillStyle = '#e6dcc6';
  g.fillRect(0, 0, W, CORN);
  g.fillStyle = SKIN.champagneDark;
  g.fillRect(0, CORN - 5, W, 5);
  go.fillStyle = PAINT;
  go.fillRect(0, 0, W, CORN);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, W, CORN);
  return { map: tex(c), normal: tex(n, false), orm: tex(o, false), emissive: tex(e) };
}

/* ------------------------------------------------------------ đỉnh tòa */
function archLine(v: Volume) {
  const w = v.x1 - v.x0;
  const rise = Math.min(3.2, 1.2 + w * 0.08);
  const at = (t: number, k: number) => new THREE.Vector2(v.x0 + w * t, PENTHOUSE + rise * k);
  return new THREE.SplineCurve([at(0, 0), at(0.22, 0.66), at(0.5, 1), at(0.78, 0.66), at(1, 0)]).getPoints(24);
}

/**
 * Khối kính penthouse + khung trắng của một khối đứng.
 *  - khối biên (L/R): mái phẳng dốc một chiều, cao dần ra phía ngoài rồi vươn thành mái đua;
 *    trụ ngoài uốn cong ra như cánh buồm để đỡ mép mái (xem 07.jpg, tòa bên trái);
 *  - khối giữa (M): mái vòm thoải.
 * Hình được dựng theo trục x, đùn theo chiều sâu z.
 */
export function crownGeometry(v: Volume, d: number) {
  const T = 0.5; // bề dày mái
  const LEG = 0.8;
  const fd = d + BALCONY * 2 + 1.8;
  const mirror = v.kind === 'R';
  // dựng cho khối 'L' (mép ngoài ở x0) rồi lật gương nếu cần
  const x0 = mirror ? -v.x1 : v.x0;
  const x1 = mirror ? -v.x0 : v.x1;
  const frameS = new THREE.Shape();
  const glassS = new THREE.Shape();
  if (v.kind === 'M') {
    const line = archLine(v);
    frameS.moveTo(v.x0 - 0.4, 0);
    frameS.lineTo(v.x0 - 0.4, line[0].y + 0.3);
    for (const p of line) frameS.lineTo(p.x, p.y + T);
    frameS.lineTo(v.x1 + 0.4, line[line.length - 1].y + 0.3);
    frameS.lineTo(v.x1 + 0.4, 0);
    frameS.lineTo(v.x1 + 0.4 - LEG, 0);
    for (let i = line.length - 1; i >= 0; i--) frameS.lineTo(THREE.MathUtils.clamp(line[i].x, v.x0 - 0.4 + LEG, v.x1 + 0.4 - LEG), line[i].y);
    frameS.lineTo(v.x0 - 0.4 + LEG, 0);
    glassS.moveTo(v.x0 + 0.4, 0);
    for (const p of line) glassS.lineTo(THREE.MathUtils.clamp(p.x, v.x0 + 0.4, v.x1 - 0.4), p.y);
    glassS.lineTo(v.x1 - 0.4, 0);
  } else {
    const w = x1 - x0;
    const rise = Math.min(3.4, 1.4 + w * 0.09);
    const under = (x: number) => PENTHOUSE + (rise * (x1 - x)) / w; // mặt dưới mái
    const tipX = x0 - 2.2; // mái đua mép ngoài
    frameS.moveTo(x0 - 0.4, 0);
    frameS.lineTo(x0 - 0.4, PENTHOUSE * 0.35);
    frameS.quadraticCurveTo(x0 - 0.5, under(x0) - 0.6, tipX, under(tipX)); // cánh uốn
    frameS.lineTo(tipX, under(tipX) + T);
    frameS.lineTo(x1 + 0.6, under(x1 + 0.6) + T);
    frameS.lineTo(x1 + 0.6, under(x1 + 0.6));
    frameS.lineTo(x1 + 0.4, under(x1 + 0.4));
    frameS.lineTo(x1 + 0.4, 0);
    frameS.lineTo(x1 + 0.4 - LEG, 0);
    frameS.lineTo(x1 + 0.4 - LEG, under(x1 + 0.4 - LEG));
    frameS.lineTo(x0 - 0.4 + LEG, under(x0 - 0.4 + LEG));
    frameS.lineTo(x0 - 0.4 + LEG, 0);
    glassS.moveTo(x0 + 0.4, 0);
    glassS.lineTo(x0 + 0.4, under(x0 + 0.4));
    glassS.lineTo(x1 - 0.4, under(x1 - 0.4));
    glassS.lineTo(x1 - 0.4, 0);
  }
  frameS.closePath();
  glassS.closePath();
  const frame = new THREE.ExtrudeGeometry(frameS, { depth: fd, bevelEnabled: false, curveSegments: 16 });
  frame.translate(0, 0, -fd / 2);
  const glass = new THREE.ExtrudeGeometry(glassS, { depth: d + 0.5, bevelEnabled: false });
  glass.translate(0, 0, -(d + 0.5) / 2);
  if (mirror) {
    // lật gương theo x: đổi chiều tam giác để mặt ngoài vẫn hướng ra
    for (const geo of [frame, glass]) {
      geo.scale(-1, 1, 1);
      const idx = geo.getIndex();
      const pos = geo.getAttribute('position');
      const nrm = geo.getAttribute('normal');
      const uv = geo.getAttribute('uv');
      if (!idx) {
        for (let i = 0; i < pos.count; i += 3) {
          for (const a of [pos, nrm, uv]) {
            if (!a) continue;
            for (let k = 0; k < a.itemSize; k++) {
              const t = a.getComponent(i + 1, k);
              a.setComponent(i + 1, k, a.getComponent(i + 2, k));
              a.setComponent(i + 2, k, t);
            }
          }
        }
      }
      geo.computeVertexNormals();
    }
  }
  return { glass, frame };
}
