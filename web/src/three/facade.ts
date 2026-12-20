import * as THREE from 'three';

/**
 * Ngôn ngữ kiến trúc đọc từ phối cảnh Capital Square (07.jpg, CAM3, CS23):
 *  - Mỗi tòa gồm 2–3 KHỐI ĐỨNG, ngăn nhau bằng khe lõm tối; mỗi khối nằm trong một KHUNG TRẮNG liền mạch
 *    (hai trụ đứng chạy suốt chiều cao rồi uốn thành mái cong ở đỉnh, chỗ hai khối gặp nhau tạo hình chữ V).
 *  - Trong khung: dải ban công trắng bo tròn ở góc, viền LED; tường sau ban công ốp gỗ nâu dạng lam dọc
 *    xen với kính suốt trần khung tối.
 *  - Hai tầng trên cùng là khối kính (penthouse) nằm dưới mái cong.
 *  - Khối đế 4 tầng: lam đứng trắng dày đặc, nửa dưới các lam chụm lại thành vòm nhọn trên kính 2 tầng.
 */
export const PALETTE = {
  white: '#ebe7de',
  whiteShade: '#cfc9bd',
  wood: '#7d5234',
  woodLight: '#93643f',
  woodDark: '#5e3c24',
  frame: '#262b33',
  bronze: '#a98352',
  glassTop: '#8b9aa6',
  glassMid: '#46535f',
  glassLow: '#2a333d',
  led: '#ffe9c4',
  warm: '#ffc27a',
  roofGreen: '#55803f',
  slot: '#1d232c',
};

export const BAY = 3.3; // m, một nhịp mặt đứng
export const BAYS = 16; // số nhịp trong một ô texture
export const FLOOR_H = 3.3;
export const SLAB = 0.3;
export const BAND = 1.05; // chiều cao dải ban công trắng (sàn + lan can đặc), đo trên cận cảnh 07.jpg ≈ 1/3 tầng
export const BALCONY = 1.3;
export const SLOT = 2.8; // bề rộng khe lõm giữa hai khối
export const PENTHOUSE = 6.4; // khối kính dưới mái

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
function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Một tầng căn hộ × 16 nhịp: mảng gỗ lam dọc (2 nhịp liền) xen kính suốt trần khung tối.
 * `band` = vẽ luôn dải ban công trắng + LED + trụ (cho các tòa bối cảnh chỉ là khối hộp).
 */
export function towerTextures(band: boolean) {
  const PX = 96;
  const W = PX * BAYS;
  const H = 160;
  const [c, g] = canvas(W, H);
  const [e, ge] = canvas(W, H);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, W, H);
  const r = rand(band ? 29 : 11);
  for (let b = 0; b < BAYS; b++) {
    const x = b * PX;
    const wood = b % 8 < 2; // mảng gỗ rộng 2 nhịp, bắt đầu ở góc mỗi mặt
    if (wood) {
      g.fillStyle = PALETTE.wood;
      g.fillRect(x, 0, PX, H);
      for (let s = 0; s < PX; s += 6) {
        g.fillStyle = s % 12 ? PALETTE.woodLight : PALETTE.woodDark;
        g.fillRect(x + s, 0, 2, H);
      }
      if (b % 8 === 1) {
        // cửa sổ hẹp khung tối trong mảng gỗ
        g.fillStyle = PALETTE.frame;
        g.fillRect(x + 50, 14, 34, H - 28);
        g.fillStyle = PALETTE.glassMid;
        g.fillRect(x + 54, 18, 26, H - 36);
        g.fillStyle = PALETTE.frame;
        g.fillRect(x + 54, 70, 26, 3);
        if (r() < 0.5) {
          ge.fillStyle = 'rgba(255,196,128,0.8)';
          ge.fillRect(x + 54, 18, 26, H - 36);
        }
      }
    } else {
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, PALETTE.glassTop);
      grad.addColorStop(0.5, PALETTE.glassMid);
      grad.addColorStop(1, PALETTE.glassLow);
      g.fillStyle = grad;
      g.fillRect(x, 0, PX, H);
      // khung nhôm tối: 3 cánh kính suốt trần + thanh ngang trên
      g.fillStyle = PALETTE.frame;
      g.fillRect(x, 0, 4, H);
      g.fillRect(x + 31, 0, 3, H);
      g.fillRect(x + 63, 0, 3, H);
      g.fillRect(x, 0, PX, 5);
      g.fillRect(x, 34, PX, 3);
      // rèm sáng ở vài căn
      if (r() < 0.3) {
        g.fillStyle = 'rgba(232,226,214,0.55)';
        g.fillRect(x + 4, 37, 27, H - 37);
      }
      // lan can kính phía trước
      g.fillStyle = 'rgba(200,220,232,0.22)';
      g.fillRect(x, H - 58, PX, 58);
      g.fillStyle = '#aeb6bd';
      g.fillRect(x, H - 60, PX, 3);
      if (r() < 0.6) {
        const k = 0.5 + r() * 0.5;
        ge.fillStyle = `rgba(255, ${178 + Math.floor(r() * 45)}, ${100 + Math.floor(r() * 50)}, ${k})`;
        ge.fillRect(x + 4, 5, PX - 4, H - 10);
        ge.fillStyle = 'rgba(0,0,0,0.7)';
        ge.fillRect(x + 31, 0, 3, H);
        ge.fillRect(x + 63, 0, 3, H);
      }
    }
  }
  if (band) {
    const bh = Math.round((BAND / FLOOR_H) * H);
    g.fillStyle = PALETTE.white;
    g.fillRect(0, H - bh, W, bh); // dải ban công ở chân tầng
    g.fillStyle = PALETTE.whiteShade;
    g.fillRect(0, H - bh - 3, W, 3);
    ge.fillStyle = 'rgba(255,233,196,1)';
    ge.fillRect(0, H - bh + 8, W, 7);
    // trụ trắng đôi kẹp khe tối, mỗi 8 nhịp
    for (let b = 0; b <= BAYS; b += 8) {
      const x = b * PX;
      g.fillStyle = PALETTE.slot;
      g.fillRect(x - 40, 0, 80, H);
      g.fillStyle = PALETTE.white;
      g.fillRect(x - 56, 0, 22, H);
      g.fillRect(x + 34, 0, 22, H);
      ge.fillStyle = '#000';
      ge.fillRect(x - 56, 0, 112, H);
    }
  }
  return { map: tex(c), emissive: tex(e) };
}

/** Kính penthouse: đố đứng mảnh, lặp mỗi 1,1 m (UV của ExtrudeGeometry tính theo mét). */
export function penthouseTextures() {
  const [c, g] = canvas(64, 256);
  const [e, ge] = canvas(64, 256);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#9aa9b5');
  grad.addColorStop(0.6, '#4d5b68');
  grad.addColorStop(1, '#2c3d4e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 256);
  g.fillStyle = PALETTE.frame;
  g.fillRect(0, 0, 4, 256);
  g.fillRect(0, 126, 64, 4);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, 64, 256);
  ge.fillStyle = 'rgba(255,200,130,0.75)';
  ge.fillRect(4, 0, 60, 256);
  const map = tex(c);
  const emissive = tex(e);
  for (const t of [map, emissive]) t.repeat.set(1 / 2.2, 1 / PENTHOUSE);
  return { map, emissive };
}

/** Khối đế: một nhịp 3 m giữa hai lam chính — nửa trên là lam đứng dày, nửa dưới là vòm nhọn trên kính. */
export const ARCADE_BAY = 3;
export function podiumTextures() {
  const W = 192;
  const H = 1024;
  const [c, g] = canvas(W, H);
  const [e, ge] = canvas(W, H);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, W, H);
  // nền kính: tối ở trên (sau lam), ấm dần xuống tầng trệt
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#39424c');
  grad.addColorStop(0.45, '#4c5a66');
  grad.addColorStop(0.7, '#8a7a62');
  grad.addColorStop(1, '#d2ad76');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const SPRING = 600; // chân vòm
  const PEAK = 470; // đỉnh vòm nhọn
  const arch = (ctx: CanvasRenderingContext2D) => {
    ctx.beginPath();
    ctx.moveTo(8, H);
    ctx.lineTo(8, SPRING);
    ctx.quadraticCurveTo(10, PEAK + 40, W / 2, PEAK);
    ctx.quadraticCurveTo(W - 10, PEAK + 40, W - 8, SPRING);
    ctx.lineTo(W - 8, H);
    ctx.closePath();
  };
  // ánh đèn trong lòng vòm
  arch(ge);
  const eg = ge.createLinearGradient(0, PEAK, 0, H);
  eg.addColorStop(0, 'rgba(255,205,140,0.5)');
  eg.addColorStop(1, 'rgba(255,196,128,1)');
  ge.fillStyle = eg;
  ge.fill();
  // mảng trắng phía trên vòm (lam chụm lại thành vòm)
  g.save();
  g.beginPath();
  g.rect(0, 430, W, SPRING - 430 + 4);
  g.moveTo(8, SPRING + 4);
  g.lineTo(8, SPRING);
  g.quadraticCurveTo(10, PEAK + 40, W / 2, PEAK);
  g.quadraticCurveTo(W - 10, PEAK + 40, W - 8, SPRING);
  g.lineTo(W - 8, SPRING + 4);
  g.closePath();
  g.clip('evenodd');
  g.fillStyle = PALETTE.white;
  g.fillRect(0, 430, W, SPRING - 430 + 4);
  g.restore();
  // lam đứng dày đặc ở nửa trên (8 lam mỗi nhịp)
  for (let x = 0; x < W; x += 24) {
    g.fillStyle = PALETTE.white;
    g.fillRect(x + 8, 60, 9, 380);
    g.fillStyle = PALETTE.whiteShade;
    g.fillRect(x + 17, 60, 3, 380);
  }
  // đố kính + sàn tầng 2 + mái hiên tầng trệt trong lòng vòm
  g.save();
  arch(g);
  g.clip();
  g.fillStyle = PALETTE.bronze;
  g.fillRect(W / 2 - 2, PEAK, 4, H);
  g.fillRect(W / 4 - 1, PEAK, 2, H);
  g.fillRect((W * 3) / 4 - 1, PEAK, 2, H);
  g.fillRect(0, 770, W, 8);
  g.fillStyle = '#6e5a40';
  g.fillRect(0, 880, W, 10);
  ge.fillStyle = 'rgba(0,0,0,0.6)';
  ge.fillRect(0, 770, W, 8);
  ge.fillRect(0, 880, W, 10);
  g.restore();
  // viền vòm + chân trụ
  arch(g);
  g.lineWidth = 6;
  g.strokeStyle = '#f6f3ec';
  g.stroke();
  g.fillStyle = PALETTE.white;
  g.fillRect(0, SPRING, 9, H - SPRING);
  g.fillRect(W - 9, SPRING, 9, H - SPRING);
  // diềm mái
  g.fillRect(0, 0, W, 60);
  g.fillStyle = PALETTE.whiteShade;
  g.fillRect(0, 56, W, 5);
  return { map: tex(c), emissive: tex(e) };
}

/**
 * Bốn mặt tường của một khối hộp, UV tính theo mét (u = chiều dài tường / tileW, v = cao / tileH),
 * nên một texture lặp dùng chung cho mọi mặt và mọi kích thước khối → 1 draw call.
 */
export function wallGeometry(w: number, d: number, h: number, tileW: number, tileH: number, uShift = 0) {
  const hw = w / 2;
  const hd = d / 2;
  const corners: [number, number][] = [
    [-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd],
  ];
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let u = uShift;
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i];
    const [bx, bz] = corners[(i + 1) % 4];
    const len = Math.hypot(bx - ax, bz - az);
    const nx = -(bz - az) / len;
    const nz = (bx - ax) / len;
    const o = pos.length / 3;
    pos.push(ax, 0, az, bx, 0, bz, bx, h, bz, ax, h, az);
    for (let k = 0; k < 4; k++) nor.push(nx, 0, nz);
    const u1 = u + len / tileW;
    uv.push(u, 0, u1, 0, u1, h / tileH, u, h / tileH);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    u = Math.ceil(u1); // mỗi mặt bắt đầu ở đầu một ô để nhịp không bị cắt ở góc
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Hình chữ nhật bo góc trong mặt phẳng XY (sẽ xoay thành mặt bằng). */
export function roundedRect(w: number, d: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + d - r);
  s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + d);
  s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
/** Đùn một hình mặt bằng lên cao `h` (trục Y). */
export function extrudeUp(shape: THREE.Shape, h: number, segs = 6) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: segs });
  g.rotateX(-Math.PI / 2);
  return g;
}

/* ------------------------------------------------------------ khối đứng + mái cong */
export interface Volume {
  x0: number;
  x1: number;
  /** L/R = khối biên (mái vươn cao về phía ngoài), M = khối giữa (mái vòm) */
  kind: 'L' | 'R' | 'M';
}
/** Chia chiều dài tòa thành các khối đứng theo tỉ lệ `bays`, trừ khe lõm ở giữa. */
export function volumes(w: number, bays: number[]): Volume[] {
  let x = -w / 2;
  const n = bays.length;
  return bays.map((b, i) => {
    const x0 = x + (i ? SLOT / 2 : 0);
    x += b * w;
    const x1 = x - (i < n - 1 ? SLOT / 2 : 0);
    return { x0, x1, kind: n === 1 ? 'M' : i === 0 ? 'L' : i === n - 1 ? 'R' : 'M' };
  });
}
/** Toạ độ x của các khe lõm. */
export function slots(w: number, bays: number[]) {
  const out: number[] = [];
  let x = -w / 2;
  for (let i = 0; i < bays.length - 1; i++) {
    x += bays[i] * w;
    out.push(x);
  }
  return out;
}

/** Đường mái của một khối: thấp ở phía khe (tạo chữ V với khối bên cạnh), vươn cong lên rồi hạ nhẹ ở mép ngoài. */
function roofLine(v: Volume) {
  const w = v.x1 - v.x0;
  const rise = Math.min(4.4, 1.6 + w * 0.11);
  const b = PENTHOUSE;
  const at = (t: number, k: number) => new THREE.Vector2(v.x0 + w * t, b + rise * k);
  const pts =
    v.kind === 'M'
      ? [at(0, 0), at(0.2, 0.62), at(0.5, 1), at(0.8, 0.62), at(1, 0)]
      : [at(0, 0.42), at(0.12, 0.8), at(0.34, 1), at(0.66, 0.74), at(1, 0.04)];
  const line = new THREE.SplineCurve(pts).getPoints(28);
  if (v.kind === 'R') {
    // đối xứng gương quanh tâm khối
    const cx = (v.x0 + v.x1) / 2;
    return line.map((p) => new THREE.Vector2(2 * cx - p.x, p.y)).reverse();
  }
  return line;
}

/** Khối kính penthouse + khung trắng (hai trụ biên nối liền mái cong, có mái đua). */
export function crownGeometry(v: Volume, d: number) {
  const line = roofLine(v);
  const glassS = new THREE.Shape();
  glassS.moveTo(v.x0 + 0.5, 0);
  for (const p of line) glassS.lineTo(THREE.MathUtils.clamp(p.x, v.x0 + 0.5, v.x1 - 0.5), p.y - 0.2);
  glassS.lineTo(v.x1 - 0.5, 0);
  glassS.closePath();
  const glass = new THREE.ExtrudeGeometry(glassS, { depth: d + 0.6, bevelEnabled: false });
  glass.translate(0, 0, -(d + 0.6) / 2);

  const T = 0.75; // bề dày khung
  const frameS = new THREE.Shape();
  frameS.moveTo(v.x0 - 0.35, 0);
  frameS.lineTo(v.x0 - 0.35, line[0].y + 0.35);
  for (const p of line) frameS.lineTo(p.x, p.y + 0.5);
  frameS.lineTo(v.x1 + 0.35, line[line.length - 1].y + 0.35);
  frameS.lineTo(v.x1 + 0.35, 0);
  frameS.lineTo(v.x1 + 0.35 - T, 0);
  for (let i = line.length - 1; i >= 0; i--)
    frameS.lineTo(THREE.MathUtils.clamp(line[i].x, v.x0 - 0.35 + T, v.x1 + 0.35 - T), line[i].y + 0.5 - T * 0.6);
  frameS.lineTo(v.x0 - 0.35 + T, 0);
  frameS.closePath();
  const fd = d + BALCONY * 2 + 1.4; // mái đua ra ngoài ban công
  const frame = new THREE.ExtrudeGeometry(frameS, { depth: fd, bevelEnabled: false });
  frame.translate(0, 0, -fd / 2);
  return { glass, frame };
}
