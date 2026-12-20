import { create } from 'zustand';
import { findUnit, type Status, type TowerId, type UnitType } from './data/project';

/** site = toàn khu · tower = một tòa · floor = một tầng (tách tầng) · view = đứng ở cửa sổ căn hộ */
export type Mode = 'site' | 'tower' | 'floor' | 'view' | 'drone';
/** 'map' = các tòa đặt trên bản đồ đường phố (mặc định) · 'photo' = bối cảnh là ảnh 360° flycam chụp thật tại công trường */
export type TimeOfDay = 'map' | 'photo' | 'day' | 'sunset' | 'night';

interface State {
  mode: Mode;
  towerId: TowerId | null;
  floorId: string | null;
  unitId: string | null;
  hoverTowerId: TowerId | null;
  hoverFloorId: string | null;
  hoverUnitId: string | null;
  time: TimeOfDay;
  typeFilter: UnitType | 'all';
  statusFilter: Status | 'all';
  ready: boolean;
  masterOpen: boolean;
  galleryOpen: boolean;
  galleryIndex: number | null;
  galleryFilter: string;
  openGallery: (filter?: string, index?: number | null) => void;
  closeGallery: () => void;
  setGalleryIndex: (i: number | null) => void;
  setMasterOpen: (o: boolean) => void;
  setHoverTower: (id: TowerId | null) => void;
  setHoverFloor: (id: string | null) => void;
  setHoverUnit: (id: string | null) => void;
  selectTower: (id: TowerId | null) => void;
  selectFloor: (id: string | null) => void;
  selectUnit: (id: string | null) => void;
  enterView: () => void;
  enterDrone: () => void;
  exitView: () => void;
  back: () => void;
  setTime: (t: TimeOfDay) => void;
  setTypeFilter: (t: UnitType | 'all') => void;
  setStatusFilter: (s: Status | 'all') => void;
}

export const useStore = create<State>((set, get) => ({
  mode: 'site',
  towerId: null,
  floorId: null,
  unitId: null,
  hoverTowerId: null,
  hoverFloorId: null,
  hoverUnitId: null,
  time: 'map',
  typeFilter: 'all',
  statusFilter: 'all',
  ready: false,
  masterOpen: false,
  galleryOpen: false,
  galleryIndex: null,
  galleryFilter: 'all',
  openGallery: (galleryFilter = 'all', galleryIndex = null) => set({ galleryOpen: true, galleryFilter, galleryIndex }),
  closeGallery: () => set({ galleryOpen: false, galleryIndex: null }),
  setGalleryIndex: (galleryIndex) => set({ galleryIndex }),
  setMasterOpen: (masterOpen) => set({ masterOpen }),
  setHoverTower: (hoverTowerId) => set({ hoverTowerId }),
  setHoverFloor: (hoverFloorId) => set({ hoverFloorId }),
  setHoverUnit: (hoverUnitId) => set({ hoverUnitId }),
  selectTower: (towerId) =>
    set({ towerId, floorId: null, unitId: null, hoverFloorId: null, hoverUnitId: null, hoverTowerId: null, mode: towerId ? 'tower' : 'site' }),
  selectFloor: (floorId) =>
    set((s) => ({ floorId, unitId: null, hoverUnitId: null, hoverFloorId: null, mode: floorId && s.towerId ? 'floor' : s.towerId ? 'tower' : 'site' })),
  selectUnit: (unitId) => {
    const u = findUnit(unitId);
    if (!u) return set((s) => ({ unitId: null, mode: s.mode === 'view' ? 'floor' : s.mode }));
    set((s) => ({ towerId: u.towerId, floorId: u.floorId, unitId: u.id, mode: s.mode === 'view' ? 'view' : 'floor' }));
  },
  enterView: () => get().unitId && set({ mode: 'view' }),
  enterDrone: () => set({ mode: 'drone', time: 'photo', towerId: null, floorId: null, unitId: null }),
  exitView: () => set({ mode: 'floor' }),
  back: () => {
    const s = get();
    if (s.mode === 'drone') set({ mode: 'site' });
    else if (s.mode === 'view') s.exitView();
    else if (s.unitId) s.selectUnit(null);
    else if (s.floorId) s.selectFloor(null);
    else if (s.towerId) s.selectTower(null);
  },
  setTime: (time) => set({ time }),
  setTypeFilter: (typeFilter) => set({ typeFilter }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
}));
