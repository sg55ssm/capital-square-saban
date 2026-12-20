import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONTEXT, PODIUM_HEIGHT, TOWERS, siteToWorld, towerWorld, type ContextTower, type Tower } from '../data/project';
import { useStore } from '../store';
import {
  BALCONY, BAND, BAY, BAYS, FLOOR_H, PALETTE, PENTHOUSE, SLAB, SLOT,
  extrudeUp, roundedRect, slots, volumes, wallGeometry,
} from './facade';
import { SKIN, crownGeometry, penthouseTextures, towerTextures } from './skin';
import { markShadowsDirty, windowGlow } from './env';
import { FloorUnits } from './FloorUnits';

const LIFT = 30;
const TILE = BAY * BAYS;
const PIL = 1.2; // bề rộng trụ trắng

/** Gán màu đỉnh cho cả hình (vật liệu trắng nhân với màu này) — để gộp nhiều chi tiết khác màu vào một draw call. */
function tint<T extends THREE.BufferGeometry>(g: T, color: string): T {
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
/** màu trần gỗ chia cho màu trắng nền (vì màu đỉnh nhân với màu vật liệu) */
const SOFFIT_TINT = '#' + new THREE.Color(SKIN.soffit).multiplyScalar(1.05).getHexString();

/* ------------------------------------------------------------ vật liệu dùng chung */
let SHARED: ReturnType<typeof makeShared> | null = null;
function makeShared() {
  const sale = towerTextures(false);
  const ctx = towerTextures(true);
  const pent = penthouseTextures();
  const warm = () => new THREE.Color(PALETTE.warm);
  const body = (o = 1) =>
    new THREE.MeshStandardMaterial({
      map: sale.map, normalMap: sale.normal, roughnessMap: sale.orm, metalnessMap: sale.orm,
      emissiveMap: sale.emissive, emissive: warm(), emissiveIntensity: 0,
      metalness: 1, roughness: 1, envMapIntensity: 1.25, transparent: o < 1, opacity: o, depthWrite: o === 1,
    });
  const white = (o = 1) =>
    new THREE.MeshStandardMaterial({ color: PALETTE.white, vertexColors: true, roughness: 0.62, metalness: 0, transparent: o < 1, opacity: o, depthWrite: o === 1 });
  const slot = (o = 1) =>
    new THREE.MeshStandardMaterial({ color: SKIN.concrete, roughness: 0.85, metalness: 0, transparent: o < 1, opacity: o, depthWrite: o === 1 });
  return {
    body: body(), bodyGhost: body(0.99),
    white: white(), whiteGhost: white(0.99),
    slot: slot(), slotGhost: slot(0.99),
    led: new THREE.MeshStandardMaterial({ color: '#fff6e6', emissive: new THREE.Color(PALETTE.led), emissiveIntensity: 0.9 }),
    context: new THREE.MeshStandardMaterial({
      map: ctx.map, normalMap: ctx.normal, roughnessMap: ctx.orm, metalnessMap: ctx.orm,
      emissiveMap: ctx.emissive, emissive: warm(), emissiveIntensity: 0,
      color: '#d6d8dc', metalness: 1, roughness: 1, envMapIntensity: 1,
    }),
    penthouse: new THREE.MeshStandardMaterial({
      map: pent.map, emissiveMap: pent.emissive, emissive: warm(), emissiveIntensity: 0, metalness: 0.65, roughness: 0.06, envMapIntensity: 1.4,
    }),
    hover: new THREE.MeshBasicMaterial({ color: '#f2b24a', transparent: true, opacity: 0.4, depthWrite: false }),
    halo: new THREE.MeshBasicMaterial({ color: '#f2c15e', transparent: true, opacity: 0, depthWrite: false, side: THREE.BackSide }),
  };
}
const shared = () => (SHARED ??= makeShared());
const unitBox = new THREE.BoxGeometry(1, 1, 1);

/** Nội suy ánh đèn theo giờ + độ mờ tầng "bóng ma" — gọi một lần mỗi khung hình. */
function FacadeGlow() {
  useFrame((_, dt) => {
    const m = shared();
    const w = windowGlow.value;
    m.body.emissiveIntensity = m.bodyGhost.emissiveIntensity = w * 0.8;
    m.context.emissiveIntensity = w * 0.85;
    m.led.emissiveIntensity = 0.7 + w * 5;
    m.penthouse.emissiveIntensity = Math.max(0, w - 0.35) * 1.1;
    const ghost = useStore.getState().mode === 'floor' ? 0.1 : 1;
    const o = m.bodyGhost.opacity + (ghost - m.bodyGhost.opacity) * Math.min(1, dt * 5);
    m.bodyGhost.opacity = m.whiteGhost.opacity = m.slotGhost.opacity = o;
  });
  return null;
}

type Ev = { onClick?: (e: ThreeEvent<MouseEvent>) => void; onPointerOver?: (e: ThreeEvent<PointerEvent>) => void; onPointerOut?: () => void };

/* ------------------------------------------------------------ đỉnh tòa: khối kính + khung trắng mái cong */
function Crown({ w, d, bays, ...ev }: { w: number; d: number; bays: number[] } & Ev) {
  const m = shared();
  const geo = useMemo(() => {
    const vols = volumes(w, bays);
    const built = vols.map((v) => crownGeometry(v, d));
    const deck = extrudeUp(roundedRect(w + BALCONY * 2, d + BALCONY * 2, 1.5), BAND);
    const frame = tint(mergeGeometries([...built.map((b) => b.frame), deck])!, '#ffffff');
    const glass = mergeGeometries(built.map((b) => b.glass))!;
    const dark = slots(w, bays).map((x) => {
      const g = new THREE.BoxGeometry(SLOT + 0.2, PENTHOUSE * 0.8, d + BALCONY);
      g.translate(x, PENTHOUSE * 0.4, 0);
      return g;
    });
    return { frame, glass, dark: dark.length ? mergeGeometries(dark)! : null };
  }, [w, d, bays]);
  return (
    <group>
      <mesh geometry={geo.glass} material={m.penthouse} position-y={BAND} castShadow {...ev} />
      <mesh geometry={geo.frame} material={m.white} castShadow receiveShadow />
      {geo.dark && <mesh geometry={geo.dark} material={m.slot} position-y={BAND} />}
    </group>
  );
}

/* ------------------------------------------------------------ một tầng căn hộ của tòa đang mở bán */
function useFloorGeometry(tower: Tower) {
  return useMemo(() => {
    const [w, d] = tower.size;
    const ow = w + BALCONY * 2;
    const od = d + BALCONY * 2;
    const body = wallGeometry(w, d, FLOOR_H, TILE, FLOOR_H);
    const sx = slots(w, tower.bays);
    // sàn ban công bo góc + gờ ban công + trụ trắng ở mép các khối đứng
    const white: THREE.BufferGeometry[] = [tint(extrudeUp(roundedRect(ow, od, 1.5), SLAB), '#ffffff')];
    const ring = roundedRect(ow, od, 1.5);
    ring.holes.push(roundedRect(ow - 0.44, od - 0.44, 1.28));
    white.push(tint(extrudeUp(ring, BAND), '#ffffff'));
    // trần ban công ốp gỗ: tấm mỏng ngay dưới sàn, nhìn từ dưới lên thấy màu gỗ như phối cảnh
    const soffit = extrudeUp(roundedRect(ow - 0.5, od - 0.5, 1.25), 0.05);
    soffit.translate(0, -0.05, 0);
    white.push(tint(soffit, SOFFIT_TINT));
    const dark: THREE.BufferGeometry[] = [];
    // dải LED dọc ở mép trụ (phối cảnh: trụ trắng có viền sáng chạy suốt chiều cao)
    const strips: THREE.BufferGeometry[] = [];
    const strip = (x: number, z: number) => {
      const g = new THREE.BoxGeometry(0.09, FLOOR_H, 0.09);
      g.translate(x, FLOOR_H / 2, z);
      strips.push(g.toNonIndexed());
    };
    const box = (list: THREE.BufferGeometry[], bw: number, bd: number, x: number, z: number) => {
      const g = new THREE.BoxGeometry(bw, FLOOR_H, bd);
      g.translate(x, FLOOR_H / 2, z);
      list.push(tint(g.toNonIndexed(), '#ffffff'));
    };
    const pd = BALCONY + 0.3;
    for (const s of [-1, 1]) {
      const z = s * (d / 2 + pd / 2);
      for (const x of sx) {
        box(white, PIL, pd, x - SLOT / 2, z);
        box(white, PIL, pd, x + SLOT / 2, z);
        box(dark, SLOT - PIL, pd - 0.5, x, z - s * 0.3);
        strip(x - SLOT / 2 - PIL / 2, s * (d / 2 + pd));
        strip(x + SLOT / 2 + PIL / 2, s * (d / 2 + pd));
      }
      box(white, PIL, pd, -w / 2 + 0.45, z);
      box(white, PIL, pd, w / 2 - 0.45, z);
      // mặt hồi: hai trụ kẹp một khe tối ở giữa
      const x = s * (w / 2 + pd / 2);
      box(white, pd, 0.8, x, -1.7);
      box(white, pd, 0.8, x, 1.7);
      box(dark, pd + 0.1, 2.6, x, 0);
    }
    const ledS = roundedRect(ow + 0.16, od + 0.16, 1.58);
    ledS.holes.push(roundedRect(ow, od, 1.5));
    const ledRing = extrudeUp(ledS, 0.11);
    ledRing.translate(0, BAND * 0.3, 0);
    const led = mergeGeometries([ledRing, ...strips])!;
    return {
      body,
      white: mergeGeometries(white)!,
      dark: mergeGeometries(dark)!,
      led,
    };
  }, [tower]);
}

function SaleTower({ tower }: { tower: Tower }) {
  const m = shared();
  const [wx, wz] = towerWorld(tower);
  const [w, d] = tower.size;
  const geo = useFloorGeometry(tower);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const lifts = useRef<number[]>(tower.floors.map(() => 0));
  const mass = useRef<THREE.Group>(null!);
  const crown = useRef<THREE.Group>(null!);
  const hover = useRef<THREE.Mesh>(null!);
  const halo = useRef<THREE.Mesh>(null!);
  const haloMat = useMemo(() => shared().halo.clone(), []);
  const crownLift = useRef(0);
  const noRay = useMemo(() => () => {}, []);

  useFrame((_, dt) => {
    const s = useStore.getState();
    const active = s.towerId === tower.id;
    // đang xem mặt bằng một tòa khác: ẩn phần tháp để không che tầm nhìn
    mass.current.visible = !(s.mode === 'floor' && !active);
    const selIdx = active && s.floorId && s.mode !== 'view' ? tower.floors.findIndex((f) => f.id === s.floorId) : -1;
    const k = 1 - Math.exp(-dt * 5);
    for (let i = 0; i < tower.floors.length; i++) {
      const g = groups.current[i];
      if (!g) continue;
      const above = selIdx >= 0 && i > selIdx;
      const target = above ? LIFT : 0;
      const cur = lifts.current[i];
      if (Math.abs(target - cur) > 0.02) {
        lifts.current[i] = cur + (target - cur) * k;
        markShadowsDirty();
      } else lifts.current[i] = target;
      g.position.y = tower.floors[i].elevation + lifts.current[i];
      const [body, white, dark, led] = g.children as THREE.Mesh[];
      const isSel = i === selIdx;
      body.visible = dark.visible = !isSel;
      body.material = above ? m.bodyGhost : m.body;
      white.material = above ? m.whiteGhost : m.white;
      dark.material = above ? m.slotGhost : m.slot;
      body.raycast = above || isSel ? noRay : THREE.Mesh.prototype.raycast;
      led.visible = !above;
      body.castShadow = white.castShadow = !above;
    }
    const cTarget = selIdx >= 0 ? LIFT : 0;
    crownLift.current += (cTarget - crownLift.current) * k;
    crown.current.position.y = tower.top + crownLift.current;
    crown.current.visible = crownLift.current < 3;
    // tô sáng tầng đang rê chuột
    const hf = active && s.mode === 'tower' && s.hoverFloorId ? tower.floors.find((f) => f.id === s.hoverFloorId) : null;
    hover.current.visible = !!hf;
    if (hf) hover.current.position.y = hf.elevation + FLOOR_H / 2;
    // quầng sáng khi rê chuột lên tòa ở chế độ toàn khu
    const want = s.hoverTowerId === tower.id && !active ? 0.16 : 0;
    haloMat.opacity += (want - haloMat.opacity) * Math.min(1, dt * 10);
    halo.current.visible = haloMat.opacity > 0.005;
  });

  const pick = (e: ThreeEvent<MouseEvent>, floorId?: string) => {
    e.stopPropagation();
    if (e.delta > 5) return;
    const s = useStore.getState();
    if (s.mode === 'view') return;
    if (s.towerId !== tower.id) s.selectTower(tower.id);
    else if (floorId) s.selectFloor(floorId);
  };
  const over = (e: ThreeEvent<PointerEvent>, floorId?: string) => {
    e.stopPropagation();
    const s = useStore.getState();
    if (s.mode === 'view') return;
    if (s.towerId !== tower.id) s.setHoverTower(tower.id);
    else if (floorId && s.mode === 'tower') s.setHoverFloor(floorId);
    document.body.style.cursor = 'pointer';
  };
  const out = () => {
    const s = useStore.getState();
    if (s.hoverTowerId === tower.id) s.setHoverTower(null);
    if (s.hoverFloorId) s.setHoverFloor(null);
    document.body.style.cursor = '';
  };

  const pw = w + 8;
  const pd = d + 8;
  return (
    <group position={[wx, 0, wz]}>
      <group ref={mass}>
        {tower.floors.map((f, i) => (
          <group key={f.id} ref={(el) => void (groups.current[i] = el)} position-y={f.elevation}>
            <mesh geometry={geo.body} material={m.body} castShadow onClick={(e) => pick(e, f.id)} onPointerOver={(e) => over(e, f.id)} onPointerOut={out} />
            <mesh geometry={geo.white} material={m.white} castShadow receiveShadow />
            <mesh geometry={geo.dark} material={m.slot} />
            <mesh geometry={geo.led} material={m.led} />
          </group>
        ))}
        <group ref={crown} position-y={tower.top}>
          <Crown w={w} d={d} bays={tower.bays} onClick={(e) => pick(e)} onPointerOver={(e) => over(e)} onPointerOut={out} />
        </group>
      </group>
      <mesh ref={hover} geometry={unitBox} material={m.hover} scale={[w + BALCONY * 2 + 0.8, FLOOR_H, d + BALCONY * 2 + 0.8]} visible={false} renderOrder={3} />
      <mesh ref={halo} geometry={unitBox} material={haloMat} position-y={(tower.top + 12) / 2} scale={[pw + 4, tower.top + 14, pd + 4]} visible={false} />
      <FloorUnits tower={tower} />
      <TowerPin tower={tower} />
    </group>
  );
}

function TowerPin({ tower }: { tower: Tower }) {
  const show = useStore((s) => s.mode === 'site' || s.mode === 'drone' || (s.mode === 'tower' && s.towerId !== tower.id));
  const hovered = useStore((s) => s.hoverTowerId === tower.id);
  if (!show) return null;
  return (
    <Html position={[0, tower.top + 20, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <button
        className="pin sale"
        data-hover={hovered}
        style={{ pointerEvents: 'auto' }}
        onClick={() => useStore.getState().selectTower(tower.id)}
        onPointerEnter={() => useStore.getState().setHoverTower(tower.id)}
        onPointerLeave={() => useStore.getState().setHoverTower(null)}
        aria-label={`Xem tòa ${tower.full}`}
      >
        <b>{tower.id}</b>
        <span>
          {tower.name}
          <em>Đang mở bán</em>
        </span>
      </button>
    </Html>
  );
}

/* ------------------------------------------------------------ các tòa bối cảnh */
function ContextBlock({ t }: { t: ContextTower }) {
  const m = shared();
  const [wx, wz] = siteToWorld(t.site[0], t.site[1]);
  const h = (t.floors - 6) * FLOOR_H; // trừ 4 tầng đế và 2 tầng penthouse
  const base = PODIUM_HEIGHT;
  const long = t.size[0] >= t.size[1];
  const len = long ? t.size[0] : t.size[1];
  const dep = long ? t.size[1] : t.size[0];
  const geo = useMemo(() => wallGeometry(len, dep, h, TILE, FLOOR_H), [len, dep, h]);
  const bays = useMemo(() => (len > 40 ? [0.58, 0.42] : [1]), [len]);
  const showPin = useStore((s) => s.mode === 'site');
  const hidden = useStore((s) => s.mode === 'floor');
  useLayoutEffect(() => markShadowsDirty(3), [hidden]);
  return (
    <group position={[wx, 0, wz]} rotation-y={t.rot}>
      <group visible={!hidden} rotation-y={long ? 0 : Math.PI / 2}>
        <mesh geometry={geo} material={m.context} position-y={base} castShadow receiveShadow />
        <group position-y={base + h}>
          <Crown w={len} d={dep - BALCONY * 2} bays={bays} />
        </group>
      </group>
      {t.name && showPin && (
        <Html position={[0, base + h + 22, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className="pin">
            <span>{t.name}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

export function Towers() {
  return (
    <group>
      <FacadeGlow />
      {TOWERS.map((t) => (
        <SaleTower key={t.id} tower={t} />
      ))}
      {CONTEXT.map((t) => (
        <ContextBlock key={t.id} t={t} />
      ))}
    </group>
  );
}
