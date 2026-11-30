import * as THREE from 'three';
import { GROUND, siteToWorld, type Pt } from '../data/project';

export const GROUND_URL = '/assets/plans/ground.webp';
const [GX0, GZ0] = siteToWorld(GROUND.x0, GROUND.y0);
const [GX1, GZ1] = siteToWorld(GROUND.x1, GROUND.y1);
/** Vùng ảnh nền trong hệ toạ độ mô hình (m). */
export const GROUND_RECT = { x0: GX0, z0: GZ0, x1: GX1, z1: GZ1, w: GX1 - GX0, d: GZ1 - GZ0, cx: (GX0 + GX1) / 2, cz: (GZ0 + GZ1) / 2 };

let MAT: THREE.MeshStandardMaterial | null = null;
/** Một vật liệu dùng chung cho nền, mái khối đế và mái trung tâm thương mại → đổi giờ là đổi sáng tất cả. */
export function groundMaterial(map: THREE.Texture) {
  if (!MAT) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 16;
    map.needsUpdate = true;
    MAT = new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0 });
  }
  return MAT;
}

/** Gán UV theo vị trí (x, z) để mọi mặt nằm ngang "in" đúng phần ảnh mặt bằng tổng thể bên dưới nó. */
export function setSiteUV(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) - GX0) / GROUND_RECT.w;
    uv[i * 2 + 1] = 1 - (p.getZ(i) - GZ0) / GROUND_RECT.d;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

export const toWorldPoly = (poly: Pt[]): Pt[] => poly.map(([x, y]) => siteToWorld(x, y));

function shapeOf(pts: Pt[]) {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  return s;
}
/** Mặt phẳng đa giác nằm ngang ở cao độ y, UV theo ảnh nền. */
export function flatPoly(pts: Pt[], y: number) {
  const g = new THREE.ShapeGeometry(shapeOf(pts));
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return setSiteUV(g);
}
/** Khối đùn từ đa giác (y0 → y0 + h); nhóm 0 = nắp, nhóm 1 = thành. */
export function prismPoly(pts: Pt[], y0: number, h: number) {
  const g = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return setSiteUV(g);
}

/**
 * Tường bao quanh một đa giác bất kỳ, UV chia theo nhịp `bay` mét (mỗi cạnh chứa số nhịp nguyên),
 * kèm vị trí các lam chính ở ranh nhịp.
 */
export function polyWalls(input: Pt[], h: number, bay: number) {
  let pts = input;
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    area += x0 * z1 - x1 * z0;
  }
  if (area > 0) pts = [...pts].reverse(); // quy về một chiều để pháp tuyến luôn hướng ra ngoài
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const fins: { x: number; z: number; angle: number }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % pts.length];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) continue;
    const nx = -dz / len;
    const nz = dx / len;
    const n = Math.max(1, Math.round(len / bay));
    const o = pos.length / 3;
    pos.push(ax, 0, az, bx, 0, bz, bx, h, bz, ax, h, az);
    for (let k = 0; k < 4; k++) nor.push(nx, 0, nz);
    uv.push(0, 0, n, 0, n, 1, 0, 1);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    const angle = Math.atan2(-dz, dx);
    for (let k = 0; k < n; k++) fins.push({ x: ax + (dx * k) / n + nx * 0.2, z: az + (dz * k) / n + nz * 0.2, angle });
  }
  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  walls.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  walls.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  walls.setIndex(idx);
  return { walls, fins };
}

/** Điểm (x, z) có nằm trong đa giác không. */
export function inPoly(pts: Pt[], x: number, z: number) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
