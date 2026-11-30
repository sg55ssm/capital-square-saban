/**
 * Capital Square Đà Nẵng — ba tòa đang mở bán: Broadway (S3), Hudson (S4), Royal Place (C3).
 *
 * Nguồn số liệu:
 *  - S3: "MBDH S3.pdf" (tầng 5-12, 14-24 và tầng 12A)
 *  - S4: "MBDH TÒA HUDSON.pdf" (tầng 5-12, 14-24 và tầng 12A)
 *  - C3: chỉ có sơ đồ trên "Mặt bằng tiện ích tổng thể" → mặt bằng C3 là SƠ ĐỒ, dải tầng là GIẢ ĐỊNH.
 *
 * Toạ độ căn hộ: pixel trên ảnh mặt bằng của từng tòa (khung rộng 2000 px, xem scripts/prepare-plans.mjs).
 * Vị trí tòa trên khu đất: pixel trên ảnh tổng thể (khung 2000 × 1576, phía trên ảnh = hướng Bắc).
 */

export type UnitType = '1PN' | '2PN' | '2PN+1' | '3PN';
export type Status = 'available' | 'reserved' | 'sold';
export type Side = 'N' | 'S' | 'E' | 'W';
export type TowerId = 'S3' | 'S4' | 'C3';
export type Pt = [number, number];

export const TYPE_META: Record<UnitType, { name: string; short: string; color: string; beds: number }> = {
  '1PN': { name: '1 phòng ngủ', short: '1PN', color: '#F0BE78', beds: 1 },
  '2PN': { name: '2 phòng ngủ', short: '2PN', color: '#7FCFC6', beds: 2 },
  '2PN+1': { name: '2 phòng ngủ + 1', short: '2PN+1', color: '#D9A8E0', beds: 2 },
  '3PN': { name: '3 phòng ngủ', short: '3PN', color: '#F3A995', beds: 3 },
};
export const TYPES = Object.keys(TYPE_META) as UnitType[];

export const STATUS_META: Record<Status, { label: string; color: string }> = {
  available: { label: 'Đang mở bán', color: '#3FD18B' },
  reserved: { label: 'Đã giữ chỗ', color: '#F5B841' },
  sold: { label: 'Đã bán', color: '#8792A6' },
};

export const SIDE_META: Record<Side, { label: string; dir: [number, number] }> = {
  N: { label: 'Bắc', dir: [0, -1] },
  S: { label: 'Nam', dir: [0, 1] },
  E: { label: 'Đông', dir: [1, 0] },
  W: { label: 'Tây', dir: [-1, 0] },
};

/* ------------------------------------------------------------------ khu đất */
export const SITE_W = 2000;
export const SITE_H = 1576;
/**
 * Pixel ảnh tổng thể trên 1 mét. Hiệu chỉnh lại theo ảnh 360° quy hoạch (360.jpg) và số đo thực địa:
 *  - diện tích khối đế ghi trên bản vẽ dán trong ảnh 360° (Royal 1.445 m², Empire 2.121 m², Park+Waterfront 3.177 m²,
 *    Liberty 2.010 m²) so với đa giác khối đế đo trên mặt bằng → hệ số dài 1,15–1,17;
 *  - khoảng cách thật giữa tim đường Trần Hưng Đạo và Ngô Quyền (≈ 323 m, OpenStreetMap) so với mặt bằng → 1,12;
 *  - nhà thờ An Hải → tim đường Nguyễn Công Trứ (≈ 61 m) → 1,15.
 * Giá trị cũ 4,9 (suy từ mái tòa S3 trên bản dựng phối cảnh) làm cả khu đất to hơn thật khoảng 15%.
 */
export const SITE_PX_PER_M = 5.65;
export const siteToWorld = (px: number, py: number): [number, number] => [
  (px - SITE_W / 2) / SITE_PX_PER_M,
  (py - SITE_H / 2) / SITE_PX_PER_M,
];
/**
 * Mọi vị trí tòa / khối đế / tiện ích được ĐO trên ảnh "Final_TienIch_TopDown_250411.png"
 * (bản dựng nhìn từ trên xuống, thấy rõ mái thật của cả 14 tòa), cắt vùng 3300 × 2850 tại (1100, 850)
 * rồi thu về rộng 2000 px. `tn()` đổi pixel của khung đó về khung mặt bằng tổng thể ở trên.
 */
export const tn = (x: number, y: number): Pt => [(x + 207.8) / 1.059, (y + 45.4) / 1.059];
const tnPoly = (p: number[][]): Pt[] => p.map(([x, y]) => tn(x, y));
/** Vùng ảnh nền (toàn bộ phần bản đồ 4850 × 4500 px của ảnh gốc) tính theo pixel khung tổng thể. */
export const GROUND = { x0: -433.3, y0: -443.6, x1: 2342.4, y1: 2131.8 };

/* ------------------------------------------------------------------ căn hộ */
/** [số căn, loại, thông thủy, tim tường, đa giác hoặc [x0,y0,x1,y1], mặt chính, mặt phụ (căn góc)] */
type Row = [string, UnitType, number, number | null, number[] | Pt[], Side, Side?];

const S3_TYPICAL: Row[] = [
  ['01', '3PN', 101.25, 109.36, [28, 160, 360, 460], 'N', 'W'],
  ['02', '2PN', 73.58, 78.49, [360, 160, 597, 460], 'N'],
  ['03', '2PN', 73.58, 78.45, [597, 160, 835, 460], 'N'],
  ['03A', '2PN', 73.58, 78.45, [835, 160, 1072, 460], 'N'],
  ['05', '2PN', 73.55, 78.45, [1072, 160, 1310, 460], 'N'],
  ['06', '3PN', 101.35, 108.36, [1310, 160, 1640, 460], 'N'],
  ['06A', '3PN', 100.45, 108.24, [1640, 160, 1967, 460], 'N', 'E'],
  ['08', '3PN', 101.29, 109.43, [1632, 520, 1967, 822], 'S', 'E'],
  ['09', '2PN', 73.35, 78.19, [1395, 520, 1632, 822], 'S'],
  ['10', '1PN', 47.26, 51.55, [1143, 520, 1300, 822], 'S'],
  ['11', '1PN', 47.27, 51.42, [990, 520, 1143, 822], 'S'],
  ['12', '2PN', 74.47, 79.28, [360, 520, 600, 822], 'S'],
  ['12A', '3PN', 101.29, 109.45, [28, 520, 360, 822], 'S', 'W'],
];

const S4_TYPICAL: Row[] = [
  ['01', '3PN', 91.29, 98.64, [20, 455, 290, 723], 'S', 'W'],
  ['02', '3PN', 101.24, 108.39, [290, 455, 580, 723], 'S'],
  ['03', '2PN', 72.27, 77.15, [580, 455, 790, 723], 'S'],
  ['03A', '2PN', 72.58, 77.45, [790, 455, 1000, 723], 'S'],
  ['05', '2PN', 72.59, 77.45, [1000, 455, 1210, 723], 'S'],
  ['06', '2PN', 72.25, 77.15, [1210, 455, 1418, 723], 'S'],
  ['06A', '3PN', 101.25, 108.39, [1418, 455, 1710, 723], 'S'],
  ['08', '3PN', 91.4, 98.64, [1710, 455, 1975, 723], 'S', 'E'],
  ['09', '3PN', 101.62, 109.86, [1680, 133, 1975, 402], 'N', 'E'],
  ['10', '2PN', 73.12, 78.12, [1380, 133, 1590, 402], 'N'],
  ['11', '2PN', 72.0, 77.22, [1167, 133, 1380, 402], 'N'],
  ['12', '1PN', 47.17, 51.56, [1030, 133, 1167, 402], 'N'],
  ['12A', '1PN', 46.33, 50.44, [893, 133, 1030, 402], 'N'],
  ['12B', '2PN', 74.31, 79.29, [315, 133, 530, 402], 'N'],
  ['15', '3PN', 101.0, 109.19, [20, 133, 315, 402], 'N', 'W'],
];

/** C3: sơ đồ trên mặt bằng tổng thể chỉ ghi một diện tích cho mỗi căn. */
const C3_TYPICAL: Row[] = [
  ['01', '2PN+1', 78.45, null, [1540, 802, 1925, 1188], 'S', 'E'],
  ['02', '2PN', 65.82, null, [[1352, 802], [1538, 802], [1538, 1188], [1102, 1188], [1102, 952], [1352, 952]], 'S'],
  ['03', '2PN', 65.82, null, [[680, 802], [860, 802], [860, 952], [1100, 952], [1100, 1188], [680, 1188]], 'S'],
  ['05', '3PN', 119.71, null, [75, 802, 678, 1188], 'S', 'W'],
  ['06', '1PN', 47.43, null, [75, 342, 331, 727], 'N', 'W'],
  ['06A', '1PN', 45.01, null, [333, 342, 590, 727], 'N'],
  ['08', '2PN', 66.16, null, [[680, 342], [1100, 342], [1100, 576], [860, 576], [860, 727], [680, 727]], 'N'],
  ['09', '2PN', 65.93, null, [[1102, 342], [1538, 342], [1538, 727], [1352, 727], [1352, 576], [1102, 576]], 'N'],
  ['10', '2PN+1', 78.51, null, [1540, 342, 1925, 727], 'N', 'E'],
];

export interface Unit {
  id: string; // S3-08.06A
  no: string;
  towerId: TowerId;
  floorId: string;
  type: UnitType;
  netArea: number;
  grossArea: number | null;
  poly: Pt[];
  /** tâm đặt nhãn (pixel mặt bằng) */
  label: Pt;
  side: Side;
  corner?: Side;
  status: Status;
}

export interface Floor {
  id: string; // nhãn hiển thị: 5 … 12, 12A, 14 … 24
  level: number; // thứ tự vật lý (tầng 1 = 1)
  elevation: number;
  height: number;
  plan: string | null; // ảnh mặt bằng (null = vẽ sơ đồ)
  title: string;
  note?: string;
  units: Unit[];
}

export interface PlanFrame {
  w: number;
  h: number;
  /** đường bao khối nhà trong khung ảnh */
  box: [number, number, number, number];
  pxPerM: number;
}

export interface Tower {
  id: TowerId;
  name: string;
  full: string;
  tagline: string;
  /** tâm tòa trên ảnh tổng thể */
  site: Pt;
  frame: PlanFrame;
  /** kích thước khối tháp (m) */
  size: [number, number];
  podium: { floors: number; height: number };
  floors: Floor[];
  top: number;
  /** tỉ lệ các khối đứng dọc chiều dài tòa (ngăn nhau bằng khe lõm) */
  bays: number[];
  views: Record<Side, string>;
  camera: [number, number, number];
  assumed?: string;
}

/**
 * Trạng thái căn hộ đang là DỮ LIỆU MINH HOẠ (thư mục "Bảng hàng" chưa có file).
 * Khi có bảng hàng: điền STATUS_OVERRIDES (mã căn → trạng thái) và đặt DEMO_STATUS = false.
 */
export const DEMO_STATUS = true;
const STATUS_OVERRIDES: Record<string, Status> = {};

function demoStatus(id: string): Status {
  let h = 0x811c9dc5;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  h = Math.imul(h, 0x45d9f3b) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  const r = h % 100;
  return r < 20 ? 'sold' : r < 30 ? 'reserved' : 'available';
}

const toPoly = (g: number[] | Pt[]): Pt[] => {
  if (typeof g[0] === 'number') {
    const [x0, y0, x1, y1] = g as number[];
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  }
  return g as Pt[];
};
/** tâm hình bao, kéo về phía phần "thân" của căn chữ L */
const labelOf = (p: Pt[]): Pt => {
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  if (p.length === 4) return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
};

const PODIUM_FLOORS = 4;
const PODIUM_H = [5.6, 4.6, 4.6, 4.6];
const RES_H = 3.3;
/** Tầng căn hộ 5 → 24, không có tầng 13 (bản vẽ ghi "5-12, 14-24" và "12A"). */
const RES_LABELS = ['5', '6', '7', '8', '9', '10', '11', '12', '12A', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24'];

function buildFloors(
  towerId: TowerId,
  typical: Row[],
  plans: { typical: string | null; f12a?: string | null },
  drop12A: string[],
): { floors: Floor[]; top: number } {
  const floors: Floor[] = [];
  const base = PODIUM_H.reduce((a, b) => a + b, 0);
  RES_LABELS.forEach((id, i) => {
    const special = id === '12A' && drop12A.length > 0;
    const rows = special ? typical.filter((r) => !drop12A.includes(r[0])) : typical;
    const code = id.padStart(2, '0');
    const units: Unit[] = rows.map(([no, type, net, gross, geo, side, corner]) => {
      const uid = `${towerId}-${code}.${no}`;
      const poly = toPoly(geo);
      return {
        id: uid, no, towerId, floorId: id, type, netArea: net, grossArea: gross, poly, label: labelOf(poly), side, corner,
        status: STATUS_OVERRIDES[uid] ?? (DEMO_STATUS ? demoStatus(uid) : 'available'),
      };
    });
    floors.push({
      id,
      level: PODIUM_FLOORS + 1 + i,
      elevation: base + i * RES_H,
      height: RES_H,
      plan: special ? plans.f12a ?? plans.typical : plans.typical,
      title: special ? 'Tầng 12A' : 'Tầng căn hộ điển hình',
      note: special ? `Căn ${drop12A.join(', ')} trên tầng này là không gian sử dụng riêng của chủ đầu tư.` : undefined,
      units,
    });
  });
  return { floors, top: base + RES_LABELS.length * RES_H };
}

const s3 = buildFloors('S3', S3_TYPICAL, { typical: 's3-typical', f12a: 's3-12a' }, ['12']);
const s4 = buildFloors('S4', S4_TYPICAL, { typical: 's4-typical', f12a: 's4-12a' }, ['12B']);
const c3 = buildFloors('C3', C3_TYPICAL, { typical: null }, []);

export const TOWERS: Tower[] = [
  {
    id: 'S3',
    name: 'Broadway',
    full: 'Broadway Place (S3)',
    tagline: 'Mặt Bắc nhìn về Grand Central Mall và quảng trường nghệ thuật, mặt Nam mở ra vườn hoa nội khu.',
    site: tn(1041, 962),
    frame: { w: 2000, h: 1021, box: [28, 160, 1967, 822], pxPerM: 30.1 },
    size: [64.4, 22],
    podium: { floors: PODIUM_FLOORS, height: 19.4 },
    floors: s3.floors,
    top: s3.top,
    bays: [0.36, 0.28, 0.36],
    views: {
      N: 'Grand Central Mall, quảng trường nghệ thuật và tòa Kings',
      S: 'Vườn hoa nghệ thuật nội khu, tòa Hudson',
      W: 'Nhà thờ An Hải, hướng sông Hàn',
      E: 'Đường dạo nội khu, hướng đường Ngô Quyền',
    },
    camera: [-150, 105, -95],
  },
  {
    id: 'S4',
    name: 'Hudson',
    full: 'Hudson Place (S4)',
    tagline: 'Mặt Nam thoáng về bể bơi lớn và đường Nguyễn Công Trứ, mặt Bắc nhìn vườn hoa nội khu.',
    site: tn(1051, 1243),
    frame: { w: 2000, h: 854, box: [20, 133, 1975, 723], pxPerM: 27 },
    size: [72.4, 21.9],
    podium: { floors: PODIUM_FLOORS, height: 19.4 },
    floors: s4.floors,
    top: s4.top,
    bays: [0.3, 0.4, 0.3],
    views: {
      N: 'Vườn hoa nghệ thuật nội khu, tòa Broadway',
      S: 'Bể bơi lớn, đường Nguyễn Công Trứ và thành phố',
      W: 'Nhà thờ An Hải, hướng sông Hàn',
      E: 'Sân golf mini, khu thể thao ngoài trời',
    },
    camera: [-115, 85, 175],
  },
  {
    id: 'C3',
    name: 'Royal Place',
    full: 'Royal Place (C3)',
    tagline: 'Tòa gần đường Trần Hưng Đạo và sông Hàn nhất trong ba tòa đang mở bán, 9 căn mỗi tầng.',
    site: tn(326, 670),
    frame: { w: 2000, h: 1252, box: [50, 312, 1950, 1215], pxPerM: 42.6 },
    size: [44.6, 21.2],
    podium: { floors: PODIUM_FLOORS, height: 19.4 },
    floors: c3.floors,
    top: c3.top,
    bays: [0.6, 0.4],
    views: {
      N: '"Lightning Flow – Dòng chảy Phồn vinh", tòa Times',
      S: 'Đường dạo chân mây và trục cảnh quan trung tâm',
      W: 'Đường Trần Hưng Đạo, hướng sông Hàn',
      E: 'Grand Central Mall và quảng trường',
    },
    camera: [-175, 95, 35],
    assumed:
      'Chưa có bản vẽ mặt bằng tầng riêng của tòa C3. Mặt bằng là sơ đồ từ "Mặt bằng tiện ích tổng thể"; dải tầng 5–24 lấy theo tòa S3/S4.',
  },
];

export const findTower = (id: string | null) => TOWERS.find((t) => t.id === id) ?? null;
export const ALL_UNITS = TOWERS.flatMap((t) => t.floors.flatMap((f) => f.units));
export const findUnit = (id: string | null) => (id ? ALL_UNITS.find((u) => u.id === id) ?? null : null);
export const findFloor = (t: Tower | null, id: string | null) => t?.floors.find((f) => f.id === id) ?? null;

/** pixel mặt bằng tòa → mét, gốc ở tâm khối nhà (x sang Đông, z về Nam). */
export function planToLocal(t: Tower, px: number, py: number): [number, number] {
  const [x0, y0, x1, y1] = t.frame.box;
  return [(px - (x0 + x1) / 2) / t.frame.pxPerM, (py - (y0 + y1) / 2) / t.frame.pxPerM];
}
export const towerWorld = (t: Tower) => siteToWorld(t.site[0], t.site[1]);

/* ----------------------------------------------- các tòa khác (bối cảnh) */
export interface ContextTower {
  id: string;
  name: string;
  site: Pt;
  /** [dài theo trục x cục bộ, sâu theo trục z] (m) */
  size: [number, number];
  rot: number;
  floors: number;
}
/**
 * Tâm và góc xoay đọc từ mái trên ảnh nhìn từ trên xuống. Kích thước suy từ số căn/tầng (theo sơ đồ căn dán trên
 * ảnh 360° quy hoạch) với tỉ lệ sàn như tòa S3; số tầng theo nhãn trên ảnh 360° (Tower 2.x / 3.x). Không tương tác.
 */
export const CONTEXT: ContextTower[] = [
  { id: '1', name: 'Liberty', site: tn(1283, 150), size: [21, 46], rot: 0.254, floors: 28 },
  { id: '2', name: 'Queens', site: tn(938, 212), size: [46, 21], rot: 0.374, floors: 26 },
  { id: '3', name: 'Times', site: tn(592, 345), size: [20, 44], rot: 0.36, floors: 26 },
  { id: '4', name: 'Empire', site: tn(265, 350), size: [21, 44.6], rot: 0, floors: 26 },
  { id: '6', name: 'Kings', site: tn(1105, 607), size: [46, 21], rot: 0.374, floors: 26 },
  { id: '7', name: 'Victory', site: tn(1442, 517), size: [21, 46], rot: 0.36, floors: 26 },
  { id: '8', name: 'Gateway', site: tn(1497, 932), size: [52, 21], rot: 0.337, floors: 29 },
  { id: '10', name: 'Park', site: tn(331, 962), size: [44, 19], rot: 0, floors: 26 },
  { id: '11', name: 'Waterfront', site: tn(332, 1248), size: [44, 19], rot: 0, floors: 26 },
  { id: '13', name: 'Harbor', site: tn(1607, 1200), size: [52, 21], rot: 0.337, floors: 29 },
  { id: '14', name: 'Peninsula', site: tn(1697, 1472), size: [52, 21], rot: 0.337, floors: 29 },
];

/* ----------------------------------------------- khối đế (có khối dùng chung cho 2–3 tòa) */
export interface PodiumBlock {
  id: string;
  label: string;
  /** đường bao khối đế (pixel khung tổng thể), đọc theo viền trắng trên ảnh */
  poly: Pt[];
}
export const PODIUM_HEIGHT = 19.4;
export const PODIUMS: PodiumBlock[] = [
  { id: 'P-S3S4', label: 'Broadway + Hudson', poly: tnPoly([[832, 895], [1222, 895], [1222, 1040], [1140, 1040], [1140, 1172], [1258, 1172], [1258, 1320], [832, 1320]]) },
  { id: 'P-10-11', label: 'Park + Waterfront', poly: tnPoly([[178, 895], [490, 895], [490, 1318], [178, 1318], [178, 1185], [300, 1185], [300, 1030], [178, 1030]]) },
  {
    id: 'P-8-13-14', label: 'Gateway + Harbor + Peninsula',
    poly: tnPoly([[1305, 920], [1640, 790], [1700, 945], [1765, 1040], [1915, 1505], [1660, 1612], [1512, 1445], [1590, 1410], [1530, 1290], [1455, 1310], [1408, 1185], [1480, 1160], [1425, 1030], [1352, 1055]]),
  },
  { id: 'P-C3', label: 'Royal Place', poly: tnPoly([[183, 572], [490, 572], [490, 745], [183, 745]]) },
  { id: 'P-4', label: 'Empire', poly: tnPoly([[183, 185], [405, 185], [405, 525], [183, 525]]) },
  { id: 'P-3', label: 'Times', poly: tnPoly([[440, 192], [632, 192], [718, 420], [545, 522], [480, 370], [440, 370]]) },
  { id: 'P-2', label: 'Queens', poly: tnPoly([[735, 165], [1058, 45], [1135, 245], [812, 372]]) },
  { id: 'P-1', label: 'Liberty', poly: tnPoly([[1090, 35], [1245, -10], [1330, 20], [1425, 270], [1210, 355]]) },
  { id: 'P-6', label: 'Kings', poly: tnPoly([[890, 555], [1225, 432], [1305, 645], [965, 770]]) },
  { id: 'P-7', label: 'Victory', poly: tnPoly([[1240, 410], [1455, 335], [1575, 655], [1365, 738]]) },
];

/* ----------------------------------------------- tiện ích dựng 3D trên mặt bằng */
export const AMENITY = {
  /** Grand Central Mall (15) — ảnh 360° quy hoạch ghi "Commercial & service complex, 07 floors" */
  mall: { poly: tnPoly([[535, 585], [760, 500], [790, 500], [850, 738], [535, 738]]), height: 31 },
  /**
   * Nhà thờ An Hải (31) — công trình hiện hữu. Kích thước theo đường bao thật trên OpenStreetMap:
   * khối phía Bắc 27 × 23 m, khối phía Nam (mặt tiền) 18 × 26 m; tổng dài 49 m.
   */
  church: { center: tn(672, 1035), north: [27, 23] as [number, number], south: [18, 26] as [number, number] },
  /** Bể bơi người lớn (26) + bể trẻ em (25): các elip [tâm x, tâm y, bán kính x, bán kính y] theo pixel khung đo */
  pools: [[1150, 1425, 50, 28], [1245, 1445, 70, 38], [1335, 1470, 48, 32], [1432, 1455, 26, 40]].map(([x, y, rx, ry]) => ({
    c: tn(x, y), r: [rx / 1.059, ry / 1.059] as [number, number],
  })),
  /** Cổng âm nhạc (18) */
  gate: tn(1370, 812),
  /** Thác nước nghệ thuật (23) */
  fountain: tn(215, 1100),
};

/** Ranh khu đất (theo mép vỉa hè) — dùng để cắt nền dự án khi ghép lên ảnh 360° thật. */
export const SITE_POLY: Pt[] = tnPoly([
  [112, 150], [700, 150], [735, 120], [1060, 20], [1100, -40], [1335, -40], [1500, 300], [1690, 780], [1960, 1560],
  [1900, 1650], [1700, 1680], [1400, 1560], [975, 1425], [820, 1370], [520, 1347], [120, 1347], [112, 860],
]);

export const PROJECT = {
  name: 'Capital Square',
  city: 'Đà Nẵng',
  developer: 'Seven Realty',
  address: 'Trần Hưng Đạo – Ngô Quyền – Nguyễn Công Trứ, phường An Hải, TP. Đà Nẵng',
  facts: [
    ['6,14 ha', 'Quy mô'],
    ['24–28 tầng', 'Chiều cao'],
    ['Lâu dài', 'Sở hữu'],
    ['1–3 PN', 'Loại căn'],
  ] as [string, string][],
  /** Điền số hotline / Zalo để hiện nút liên hệ. Để trống thì nút không hiện. */
  contact: { phone: '', zalo: '' },
};

export const fmtArea = (n: number) => n.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
