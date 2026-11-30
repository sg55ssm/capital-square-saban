import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { STATUS_META, TYPE_META, fmtArea, findFloor, planToLocal, type Tower, type Unit } from '../data/project';
import { useStore } from '../store';
import { markShadowsDirty } from './env';

const WALL_H = 2.6;
const GREY = new THREE.Color('#6b7486');
const SEL = new THREE.Color('#ffb020');
const WHITE = new THREE.Color('#ffffff');
const BLACK = new THREE.Color('#000000');

function UnitBlock({ tower, unit }: { tower: Tower; unit: Unit }) {
  const ref = useRef<THREE.Mesh>(null!);
  const mat = useRef<THREE.MeshStandardMaterial>(null!);
  const geo = useMemo(() => {
    const pts = unit.poly.map(([px, py]) => planToLocal(tower, px, py));
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const shape = new THREE.Shape();
    pts.forEach(([x, z], i) => {
      // thu nhỏ nhẹ quanh tâm để các căn tách nhau bằng một khe hẹp
      const sx = cx + (x - cx) * 0.975;
      const sz = cz + (z - cz) * 0.965;
      if (i === 0) shape.moveTo(sx, -sz);
      else shape.lineTo(sx, -sz);
    });
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: WALL_H, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    return g;
  }, [tower, unit]);
  const base = useMemo(() => new THREE.Color(TYPE_META[unit.type].color), [unit.type]);

  useFrame((_, dt) => {
    const s = useStore.getState();
    const hovered = s.hoverUnitId === unit.id;
    const selected = s.unitId === unit.id;
    const out =
      (s.typeFilter !== 'all' && s.typeFilter !== unit.type) || (s.statusFilter !== 'all' && s.statusFilter !== unit.status);
    const target = selected ? 1.4 : hovered ? 1.2 : out ? 0.22 : 1;
    const cur = ref.current.scale.y;
    if (Math.abs(target - cur) > 0.01) {
      ref.current.scale.y = cur + (target - cur) * (1 - Math.exp(-dt * 10));
      markShadowsDirty(1);
    }
    mat.current.color.copy(unit.status === 'sold' || out ? GREY : base);
    mat.current.opacity = out ? 0.3 : 0.94;
    mat.current.emissive.copy(selected ? SEL : hovered ? WHITE : BLACK);
    mat.current.emissiveIntensity = selected ? 0.55 : hovered ? 0.22 : 0;
  });

  return (
    <mesh
      ref={ref}
      geometry={geo}
      position-y={0.4}
      castShadow
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        useStore.getState().setHoverUnit(unit.id);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        if (useStore.getState().hoverUnitId === unit.id) useStore.getState().setHoverUnit(null);
        document.body.style.cursor = '';
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (e.delta > 5) return;
        useStore.getState().selectUnit(unit.id);
      }}
    >
      <meshStandardMaterial ref={mat} transparent roughness={0.6} />
    </mesh>
  );
}

function Tip({ tower, units }: { tower: Tower; units: Unit[] }) {
  const id = useStore((s) => s.hoverUnitId ?? s.unitId);
  const unit = units.find((u) => u.id === id);
  if (!unit) return null;
  const [x, z] = planToLocal(tower, unit.label[0], unit.label[1]);
  return (
    <Html position={[x, 6.5, z]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
      <div className="unit-tip">
        <strong>{unit.id}</strong>
        <span>
          {TYPE_META[unit.type].name} · {fmtArea(unit.netArea)} m²
        </span>
        <em style={{ color: STATUS_META[unit.status].color }}>{STATUS_META[unit.status].label}</em>
      </div>
    </Html>
  );
}

/** Các căn của tầng đang chọn, hiện ra khi tòa được "tách tầng". */
export function FloorUnits({ tower }: { tower: Tower }) {
  const floorId = useStore((s) => (s.towerId === tower.id && s.mode === 'floor' ? s.floorId : null));
  const floor = findFloor(tower, floorId);
  if (!floor) return null;
  const [w, d] = tower.size;
  return (
    <group position-y={floor.elevation} key={floor.id}>
      {/* sàn tầng: lõi thang + hành lang */}
      <mesh position-y={0.2} receiveShadow>
        <boxGeometry args={[w, 0.4, d]} />
        <meshStandardMaterial color="#e9e4d8" roughness={0.9} />
      </mesh>
      {floor.units.map((u) => (
        <UnitBlock key={u.id} tower={tower} unit={u} />
      ))}
      <Tip tower={tower} units={floor.units} />
    </group>
  );
}
