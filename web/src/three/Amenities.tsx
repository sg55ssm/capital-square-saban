import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMENITY, PODIUMS, PODIUM_HEIGHT, SITE_PX_PER_M, siteToWorld } from '../data/project';
import treeData from '../data/trees.json';
import { useStore } from '../store';
import { windowGlow } from './env';
import { PALETTE } from './facade';
import { ARCADE_BAY, SKIN, podiumTextures } from './skin';
import { GROUND_URL, flatPoly, groundMaterial, polyWalls, prismPoly, toWorldPoly } from './ground';

const TREES = treeData as [number, number, number, number, number][];

let M: ReturnType<typeof make> | null = null;
function make() {
  const pod = podiumTextures();
  return {
    podium: new THREE.MeshStandardMaterial({
      map: pod.map, normalMap: pod.normal, roughnessMap: pod.orm, metalnessMap: pod.orm,
      emissiveMap: pod.emissive, emissive: new THREE.Color(PALETTE.warm), emissiveIntensity: 0.1, roughness: 1, metalness: 1, envMapIntensity: 1.1,
    }),
    white: new THREE.MeshStandardMaterial({ color: PALETTE.white, roughness: 0.62 }),
    fin: new THREE.MeshStandardMaterial({ color: SKIN.champagne, roughness: 0.38, metalness: 0.55, envMapIntensity: 1.1 }),
    mall: new THREE.MeshStandardMaterial({ color: '#cfc9bc', roughness: 0.5, metalness: 0.15, emissive: new THREE.Color(PALETTE.warm), emissiveIntensity: 0 }),
    water: new THREE.MeshStandardMaterial({ color: '#35b9dd', roughness: 0.06, metalness: 0.25, emissive: new THREE.Color('#1c8fc0'), emissiveIntensity: 0.25, envMapIntensity: 1.6 }),
    wall: new THREE.MeshStandardMaterial({ color: '#e9dfca', roughness: 0.8 }),
    tile: new THREE.MeshStandardMaterial({ color: '#9b4a33', roughness: 0.75, side: THREE.DoubleSide }),
    gold: new THREE.MeshStandardMaterial({ color: '#e7c27a', roughness: 0.3, metalness: 0.6, emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 0.3 }),
    canopy: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#6a5140', roughness: 1 }),
  };
}
const mats = () => (M ??= make());

function Glow() {
  useFrame(() => {
    const m = mats();
    const w = windowGlow.value;
    m.podium.emissiveIntensity = 0.04 + w * w * 0.75; // cửa hàng chỉ rực sáng khi trời tối
    m.mall.emissiveIntensity = w * 0.35;
    m.water.emissiveIntensity = 0.25 + w * 1.4;
    m.gold.emissiveIntensity = 0.3 + w * 2.2;
  });
  return null;
}

/* ------------------------------------------------------------ khối đế (đa giác, có khối chung nhiều tòa) */
function Podium({ pts, roof }: { pts: [number, number][]; roof: THREE.Material }) {
  const m = mats();
  const h = PODIUM_HEIGHT;
  const geo = useMemo(() => {
    const { walls, fins } = polyWalls(pts, h, ARCADE_BAY);
    // lam chính nổi khối ở ranh mỗi nhịp + diềm mái chạy quanh
    // trụ đặc lớn mỗi 5 nhịp (như phối cảnh); lam hình chạc giữa các trụ nằm trong texture
    const parts: THREE.BufferGeometry[] = fins.filter((_, i) => i % 5 === 0).map((f) => {
      const g = new THREE.BoxGeometry(1.1, h - 0.6, 0.8);
      g.rotateY(f.angle);
      g.translate(f.x, (h - 0.6) / 2, f.z);
      return g.toNonIndexed();
    });
    const cornice = prismPoly(pts, h - 0.25, 0.95);
    cornice.deleteAttribute('uv');
    for (const p of parts) p.deleteAttribute('uv');
    const trim = mergeGeometries([...parts, cornice])!;
    return { walls, trim, roof: flatPoly(pts, h + 0.72) };
  }, [pts, h]);
  return (
    <group>
      <mesh geometry={geo.walls} material={m.podium} castShadow receiveShadow />
      <mesh geometry={geo.trim} material={m.fin} castShadow receiveShadow />
      {/* mái khối đế in đúng phần cảnh quan vườn mái trên mặt bằng tổng thể */}
      <mesh geometry={geo.roof} material={roof} receiveShadow />
    </group>
  );
}

/* ------------------------------------------------------------ Grand Central Mall */
function Mall({ roof }: { roof: THREE.Material }) {
  const m = mats();
  const geo = useMemo(() => {
    const pts = toWorldPoly(AMENITY.mall.poly);
    const body = prismPoly(pts, 0, AMENITY.mall.height);
    const { fins } = polyWalls(pts, AMENITY.mall.height, 6);
    const ribs = fins.map((f) => {
      const g = new THREE.BoxGeometry(0.6, AMENITY.mall.height, 0.6);
      g.rotateY(f.angle);
      g.translate(f.x, AMENITY.mall.height / 2, f.z);
      return g;
    });
    return { body, ribs: mergeGeometries(ribs)! };
  }, []);
  return (
    <group>
      <mesh geometry={geo.body} material={[roof, m.mall]} castShadow receiveShadow />
      <mesh geometry={geo.ribs} material={m.white} castShadow />
    </group>
  );
}

/* ------------------------------------------------------------ Nhà thờ An Hải */
function gable(w: number, len: number, rise: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(0, rise);
  s.lineTo(w / 2, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  g.translate(0, 0, -len / 2);
  return g;
}
function Church() {
  const m = mats();
  const c = AMENITY.church;
  const [x, z] = siteToWorld(c.center[0], c.center[1]);
  const [nw, nl] = c.north;
  const [sw, sl] = c.south;
  const H = 11;
  // gốc toạ độ ở chỗ hai khối gặp nhau: khối Bắc về phía −z, khối Nam (mặt tiền) về phía +z
  const z0 = (nl - sl) / 2;
  const roofs = useMemo(() => {
    const a = gable(sw + 1.2, sl + nl + 1, 6);
    a.translate(0, H, (sl - nl) / 2);
    const b = gable(nl * 0.7, nw + 1, 5);
    b.rotateY(Math.PI / 2);
    b.translate(0, H, -nl / 2);
    return mergeGeometries([a, b])!;
  }, [nw, nl, sw, sl]);
  return (
    <group position={[x, 0, z + z0]}>
      <mesh position={[0, H / 2, -nl / 2]} material={m.wall} castShadow receiveShadow>
        <boxGeometry args={[nw, H, nl]} />
      </mesh>
      <mesh position={[0, H / 2, sl / 2]} material={m.wall} castShadow receiveShadow>
        <boxGeometry args={[sw, H, sl]} />
      </mesh>
      <mesh geometry={roofs} material={m.tile} castShadow />
      {/* tháp chuông ở mặt tiền phía Nam (số 9 Nguyễn Công Trứ) */}
      <group position-z={sl - 3.5}>
        <mesh position-y={13} material={m.wall} castShadow>
          <boxGeometry args={[7, 26, 7]} />
        </mesh>
        <mesh position-y={31} rotation-y={Math.PI / 4} material={m.tile} castShadow>
          <coneGeometry args={[5.4, 10, 4]} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------ bể bơi, cổng âm nhạc, thác nước */
function Water() {
  const m = mats();
  return (
    <>
      {AMENITY.pools.map((p, i) => {
        const [x, z] = siteToWorld(p.c[0], p.c[1]);
        return (
          <mesh key={i} position={[x, 0.3, z]} rotation-x={-Math.PI / 2} scale={[p.r[0] / SITE_PX_PER_M, p.r[1] / SITE_PX_PER_M, 1]} material={m.water}>
            <circleGeometry args={[1, 40]} />
          </mesh>
        );
      })}
    </>
  );
}
function Landmarks() {
  const m = mats();
  const [gx, gz] = siteToWorld(AMENITY.gate[0], AMENITY.gate[1]);
  const [fx, fz] = siteToWorld(AMENITY.fountain[0], AMENITY.fountain[1]);
  return (
    <>
      {/* Cổng âm nhạc: ba vòm vàng nối tiếp trên trục đường dạo */}
      <group position={[gx, 0, gz]} rotation-y={0.35}>
        {[-5, 0, 5].map((d) => (
          <mesh key={d} position={[0, 0, d]} rotation-y={Math.PI / 2} material={m.gold} castShadow>
            <torusGeometry args={[6.5 - Math.abs(d) * 0.18, 0.28, 8, 32, Math.PI]} />
          </mesh>
        ))}
      </group>
      {/* Thác nước nghệ thuật: bồn tròn + khối nước */}
      <group position={[fx, 0, fz]}>
        <mesh position-y={0.5} material={m.white} castShadow>
          <cylinderGeometry args={[9, 9.6, 1, 40]} />
        </mesh>
        <mesh position-y={1.05} rotation-x={-Math.PI / 2} material={m.water}>
          <circleGeometry args={[8.2, 40]} />
        </mesh>
        <mesh position-y={2.2} material={m.water}>
          <cylinderGeometry args={[1.2, 2.4, 2.4, 20]} />
        </mesh>
      </group>
    </>
  );
}

/* ------------------------------------------------------------ cây xanh (vị trí nhận diện từ ảnh mặt bằng) */
const canopyGeo = new THREE.IcosahedronGeometry(1, 2);
const trunkGeo = new THREE.CylinderGeometry(0.16, 0.22, 1, 5);
const GREENS = ['#2f5a2c', '#3a6a33', '#467a3a', '#335f30', '#4f8442'].map((c) => new THREE.Color(c));

function TreeSet({ list, visible }: { list: typeof TREES; visible: boolean }) {
  const m = mats();
  const canopy = useRef<THREE.InstancedMesh>(null!);
  const trunk = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    list.forEach(([x, z, y, r], i) => {
      const th = r * 0.9; // chiều cao thân
      mat.compose(v.set(x, y + th + r * 0.75, z), q, s.set(r, r * 1.05, r));
      canopy.current.setMatrixAt(i, mat);
      canopy.current.setColorAt(i, GREENS[(i * 7) % GREENS.length]);
      mat.compose(v.set(x, y + th / 2, z), q, s.set(r * 0.9, th, r * 0.9));
      trunk.current.setMatrixAt(i, mat);
    });
    canopy.current.instanceMatrix.needsUpdate = true;
    trunk.current.instanceMatrix.needsUpdate = true;
    if (canopy.current.instanceColor) canopy.current.instanceColor.needsUpdate = true;
  }, [list]);
  return (
    <group visible={visible}>
      <instancedMesh ref={canopy} args={[canopyGeo, m.canopy, list.length]} castShadow />
      <instancedMesh ref={trunk} args={[trunkGeo, m.trunk, list.length]} />
    </group>
  );
}
function Trees() {
  const photo = useStore((s) => s.time === 'photo' || s.time === 'map');
  const [inside, outside] = useMemo(() => [TREES.filter((t) => t[4] === 1), TREES.filter((t) => t[4] === 0)], []);
  // ngoài ranh khu đất: ảnh thật đã có cây thật; trên bản đồ thì cây che mất tên đường
  return (
    <>
      <TreeSet list={inside} visible />
      <TreeSet list={outside} visible={!photo} />
    </>
  );
}

export function Amenities() {
  const map = useTexture(GROUND_URL);
  const roof = groundMaterial(map);
  const podiums = useMemo(() => PODIUMS.map((p) => ({ id: p.id, pts: toWorldPoly(p.poly) })), []);
  return (
    <group>
      <Glow />
      {podiums.map((p) => (
        <Podium key={p.id} pts={p.pts} roof={roof} />
      ))}
      <Mall roof={roof} />
      <Church />
      <Water />
      <Landmarks />
      <Trees />
    </group>
  );
}
