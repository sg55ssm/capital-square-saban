import type { TimeOfDay } from '../store';

export interface TimePreset {
  label: string;
  sun: [number, number, number];
  sunIntensity: number;
  sunColor: string;
  hemi: number;
  hemiSky: string;
  hemiGround: string;
  sky: [string, string]; // đỉnh trời, chân trời
  base: string; // màu mặt bàn sa bàn
  exposure: number;
  windows: number;
  env: number;
  ground: number; // độ sáng ảnh mặt bằng tổng thể
}

/** Hướng Bắc = −Z. Mặt trời chiều ở phía Tây (sông Hàn, −X) như các phối cảnh hoàng hôn. */
export const TIMES: Record<TimeOfDay, TimePreset> = {
  // nền bản đồ: sáng đều, bóng đổ nhẹ để chữ trên bản đồ vẫn đọc được
  map: {
    label: 'Bản đồ',
    sun: [-220, 420, 240], sunIntensity: 3.2, sunColor: '#fff6e8',
    hemi: 1.25, hemiSky: '#e3eeff', hemiGround: '#a9a698',
    sky: ['#6fa3d8', '#e6eef5'], base: '#e9e6df', exposure: 0.64, windows: 0, env: 1, ground: 1,
  },
  // mặt trời đọc trên ảnh 360° (u ≈ 0.80, cao ≈ 14°) để bóng đổ cùng chiều với bóng thật
  photo: {
    label: 'Ảnh thật 360°',
    sun: [-480, 150, -138], sunIntensity: 3.3, sunColor: '#ffe9cf',
    hemi: 0.95, hemiSky: '#cfe2ff', hemiGround: '#9a9482',
    sky: ['#3f7fc4', '#cfe3f3'], base: '#93a8ba', exposure: 0.74, windows: 0.06, env: 0.95, ground: 1,
  },
  day: {
    label: 'Ban ngày',
    sun: [-180, 420, 260], sunIntensity: 3.6, sunColor: '#fff6e8',
    hemi: 1.15, hemiSky: '#d6e8ff', hemiGround: '#8d8674',
    sky: ['#3f7fc4', '#cfe3f3'], base: '#93a8ba', exposure: 0.62, windows: 0, env: 1, ground: 1,
  },
  sunset: {
    label: 'Hoàng hôn',
    sun: [-420, 150, 210], sunIntensity: 3.0, sunColor: '#ffb574',
    hemi: 0.7, hemiSky: '#ffd9bd', hemiGround: '#514246',
    sky: ['#34508c', '#f6b98a'], base: '#7a6a72', exposure: 0.82, windows: 0.3, env: 0.7, ground: 0.85,
  },
  night: {
    label: 'Ban đêm',
    sun: [-200, 300, 260], sunIntensity: 0.45, sunColor: '#9db4ff',
    hemi: 0.34, hemiSky: '#40569a', hemiGround: '#0c1020',
    sky: ['#040816', '#172447'], base: '#0b1326', exposure: 1.05, windows: 1, env: 0.14, ground: 0.34,
  },
};

/** Độ sáng cửa sổ / LED (0 ngày → 1 đêm), được Atmosphere nội suy mỗi khung hình. */
export const windowGlow = { value: 0 };

let dirty = 4;
/** Bóng đổ chỉ vẽ lại khi có chuyển động (đổi giờ, tách tầng). */
export const markShadowsDirty = (frames = 2) => {
  dirty = Math.max(dirty, frames);
};
export const consumeShadowDirty = () => (dirty > 0 ? (dirty--, true) : false);
