import raw from './renders.json';
import type { UnitType } from './project';

export interface Render {
  id: string;
  cat: 'exterior' | 'amenity' | 'interior' | 'progress';
  group: string;
  title: string;
  w: number;
  h: number;
  blur: string;
}

/** Tên hiển thị cho ảnh có tên file khó đọc. Khoá = tên file gốc (không đuôi). */
const TITLES: Record<string, string> = {
  'CAM3 DAY': 'Toàn cảnh ban ngày',
  CAM3: 'Toàn cảnh hoàng hôn',
  CAM4: 'Toàn cảnh ban đêm',
  CS23: 'Capital Square bên sông Hàn',
  'CS23 NIGHT GD1 v2': 'Capital Square về đêm',
  'Capital State': 'Sảnh Capital State',
  'Cổng âm nhạc': 'Cổng âm nhạc',
  Light_flow: 'Lightning Flow – Dòng chảy Phồn vinh',
  Light_flow_Cam02: 'Lightning Flow, góc 2',
  Camkidzone_01_V2: 'Khu vui chơi trẻ em',
  SKYBAR: 'Sky bar',
  SKylineR4: 'Đường chân trời Capital Square',
  'Căn hộ 1 Ngủ': 'Mặt bằng căn 1 phòng ngủ',
  'Căn hộ 2 Ngủ': 'Mặt bằng căn 2 phòng ngủ',
  'Căn hộ 3 Ngủ': 'Mặt bằng căn 3 phòng ngủ',
};

/** Tên file chỉ là số / mã → đánh số lại theo nhóm cho dễ đọc. */
function titled(list: Render[]): Render[] {
  const count = new Map<string, number>();
  return list.map((r) => {
    if (TITLES[r.title]) return { ...r, title: TITLES[r.title] };
    const n = (count.get(r.group) ?? 0) + 1;
    count.set(r.group, n);
    return { ...r, title: `${r.group}, ảnh ${n}` };
  });
}

const ORDER: Render['cat'][] = ['exterior', 'amenity', 'interior', 'progress'];
export const RENDERS: Render[] = titled(raw as Render[]).sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));

export const CATEGORIES: { id: Render['cat'] | 'all'; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'exterior', label: 'Phối cảnh' },
  { id: 'amenity', label: 'Tiện ích' },
  { id: 'interior', label: 'Nội thất' },
  { id: 'progress', label: 'Tiến độ' },
];

export const renderSrc = (id: string, w: 640 | 1920) => `/assets/renders/${id}-${w}.webp`;
export const renderSrcSet = (id: string) => `${renderSrc(id, 640)} 640w, ${renderSrc(id, 1920)} 1920w`;

const GROUP_FOR_TYPE: Record<UnitType, string> = {
  '1PN': 'Nội thất căn 1 phòng ngủ',
  '2PN': 'Nội thất căn 2 phòng ngủ',
  '2PN+1': 'Nội thất căn 2 phòng ngủ',
  '3PN': 'Nội thất căn 3 phòng ngủ',
};
export const interiorGroup = (t: UnitType) => GROUP_FOR_TYPE[t];
export const interiorsFor = (t: UnitType) => RENDERS.filter((r) => r.group === GROUP_FOR_TYPE[t]);
