import { STATUS_META, TYPE_META, fmtArea, type Floor, type Tower, type Unit } from '../data/project';
import { useStore } from '../store';

const pts = (u: Unit) => u.poly.map((p) => p.join(',')).join(' ');

/** Mặt bằng tầng 2D: ảnh bản vẽ (nếu có) + vùng bấm cho từng căn, dùng chung toạ độ với khối 3D. */
export function Plan2D({ tower, floor }: { tower: Tower; floor: Floor }) {
  const hoverId = useStore((s) => s.hoverUnitId);
  const unitId = useStore((s) => s.unitId);
  const typeFilter = useStore((s) => s.typeFilter);
  const statusFilter = useStore((s) => s.statusFilter);
  const { w, h, box } = tower.frame;
  const schematic = !floor.plan;
  // sơ đồ không có ảnh: chỉ hiện vùng khối nhà
  const vb = schematic ? `${box[0] - 30} ${box[1] - 30} ${box[2] - box[0] + 60} ${box[3] - box[1] + 60}` : `0 0 ${w} ${h}`;
  return (
    <svg className="plan" viewBox={vb} role="group" aria-label={`Mặt bằng ${floor.title} tòa ${tower.id}`}>
      {floor.plan ? (
        <image href={`/assets/plans/${floor.plan}.webp`} width={w} height={h} preserveAspectRatio="none" />
      ) : (
        <rect x={box[0]} y={box[1]} width={box[2] - box[0]} height={box[3] - box[1]} rx={18} className="plan-core" />
      )}
      {floor.units.map((u) => {
        const out = (typeFilter !== 'all' && typeFilter !== u.type) || (statusFilter !== 'all' && statusFilter !== u.status);
        const fs = schematic ? 46 : 30;
        return (
          <g
            key={u.id}
            className="plan-unit"
            data-hover={hoverId === u.id}
            data-on={unitId === u.id}
            data-out={out}
            data-status={u.status}
            role="button"
            tabIndex={0}
            aria-label={`Căn ${u.id}, ${TYPE_META[u.type].name}, ${fmtArea(u.netArea)} mét vuông, ${STATUS_META[u.status].label}`}
            onPointerEnter={() => useStore.getState().setHoverUnit(u.id)}
            onPointerLeave={() => useStore.getState().hoverUnitId === u.id && useStore.getState().setHoverUnit(null)}
            onClick={() => useStore.getState().selectUnit(u.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && useStore.getState().selectUnit(u.id)}
          >
            {schematic && <polygon points={pts(u)} fill={TYPE_META[u.type].color} className="plan-fill" />}
            <polygon points={pts(u)} className="plan-hit" />
            {schematic && (
              <text x={u.label[0]} y={u.label[1]} fontSize={fs} className="plan-label">
                <tspan x={u.label[0]} dy="-0.3em" fontWeight={600}>{u.no}</tspan>
                <tspan x={u.label[0]} dy="1.25em" fontSize={fs * 0.62}>{fmtArea(u.netArea)} m²</tspan>
              </text>
            )}
            {u.status !== 'available' && (
              <circle cx={u.label[0]} cy={u.label[1] + (schematic ? 95 : 0)} r={schematic ? 16 : 20} fill={STATUS_META[u.status].color} className="plan-dot" />
            )}
          </g>
        );
      })}
    </svg>
  );
}
