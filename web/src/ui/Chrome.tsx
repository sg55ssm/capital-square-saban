import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft, Building2, Camera, Check, MapPinned, Navigation, ChevronDown, ChevronUp, Eye, Images, Link2, Map as MapIcon, Maximize2, Moon, Phone, Sun, Sunset, X,
} from 'lucide-react';
import {
  ALL_UNITS, DEMO_STATUS, PROJECT, SIDE_META, STATUS_META, TOWERS, TYPES, TYPE_META, fmtArea, findFloor, findTower, findUnit,
  type Status, type Tower, type Unit, type UnitType,
} from '../data/project';
import { interiorGroup, interiorsFor, renderSrc } from '../data/renders';
import { useStore, type TimeOfDay } from '../store';
import { Plan2D } from './Plan2D';
import { Lightbox } from './Lightbox';

const TIME_ICON: Record<TimeOfDay, typeof Sun> = { map: MapPinned, photo: Camera, day: Sun, sunset: Sunset, night: Moon };
const TIME_LABEL: Record<TimeOfDay, string> = { map: 'Bản đồ đường phố', photo: 'Ảnh thật 360° tại công trường', day: 'Ban ngày', sunset: 'Hoàng hôn', night: 'Ban đêm' };

const range = (us: Unit[]) => {
  const a = us.map((u) => u.netArea);
  const lo = Math.min(...a);
  const hi = Math.max(...a);
  return lo === hi ? fmtArea(lo) : `${Math.round(lo)}–${Math.round(hi)}`;
};

/* ------------------------------------------------------------------ thanh trên */
export function TopBar() {
  const mode = useStore((s) => s.mode);
  const towerId = useStore((s) => s.towerId);
  const time = useStore((s) => s.time);
  const s = useStore.getState();
  return (
    <header className="topbar" data-hidden={mode === 'view' || mode === 'drone'}>
      <button className="brand" onClick={() => s.selectTower(null)} aria-label="Về toàn cảnh dự án">
        <span className="brand-mark" aria-hidden />
        <span className="brand-text">
          <span className="brand-name">Capital Square</span>
          <span className="brand-sub">Đà Nẵng · {PROJECT.developer}</span>
        </span>
      </button>
      <nav className="tabs" aria-label="Chọn tòa">
        <button data-on={!towerId} onClick={() => s.selectTower(null)}>Toàn khu</button>
        {TOWERS.map((t) => (
          <button key={t.id} data-on={towerId === t.id} onClick={() => s.selectTower(t.id)}>
            <b>{t.id}</b> <span>{t.name}</span>
          </button>
        ))}
      </nav>
      <div className="tools">
        <div className="seg" role="group" aria-label="Nền và thời điểm">
          {(Object.keys(TIME_ICON) as TimeOfDay[]).map((t) => {
            const Icon = TIME_ICON[t];
            return (
              <button key={t} data-on={time === t} onClick={() => s.setTime(t)} aria-label={TIME_LABEL[t]} title={TIME_LABEL[t]}>
                <Icon size={16} />
              </button>
            );
          })}
        </div>
        {time === 'photo' && (
          <button className="ghost" onClick={() => s.enterDrone()} title="Đứng đúng vị trí flycam: ảnh thật và mô hình khớp tuyệt đối">
            <Navigation size={16} /> <span>Điểm chụp flycam</span>
          </button>
        )}
        <button className="ghost" onClick={() => s.setMasterOpen(true)}>
          <MapIcon size={16} /> <span>Tổng thể</span>
        </button>
        <button className="ghost" onClick={() => s.openGallery('all')}>
          <Images size={16} /> <span>Thư viện</span>
        </button>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ toàn khu */
export function Intro() {
  const show = useStore((s) => s.mode === 'site');
  const hover = useStore((s) => s.hoverTowerId);
  const stats = useMemo(
    () =>
      TOWERS.map((t) => {
        const us = t.floors.flatMap((f) => f.units);
        return { t, total: us.length, open: us.filter((u) => u.status === 'available').length, area: range(us), types: TYPES.filter((ty) => us.some((u) => u.type === ty)) };
      }),
    [],
  );
  return (
    <AnimatePresence>
      {show && (
        <motion.section className="intro" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.35 }}>
          <p className="eyebrow">Sa bàn 3D tương tác</p>
          <h1>
            Chọn tòa, chọn tầng, <i>chọn căn</i>
          </h1>
          <p className="lede">{PROJECT.address}</p>
          <dl className="facts">
            {PROJECT.facts.map(([v, k]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="tower-cards">
            {stats.map(({ t, total, area, types }) => (
              <button
                key={t.id}
                className="tower-card"
                data-hover={hover === t.id}
                onClick={() => useStore.getState().selectTower(t.id)}
                onPointerEnter={() => useStore.getState().setHoverTower(t.id)}
                onPointerLeave={() => useStore.getState().setHoverTower(null)}
              >
                <span className="tc-id">{t.id}</span>
                <span className="tc-name">{t.name}</span>
                <span className="tc-meta">
                  {total} căn · {area} m²
                </span>
                <span className="tc-types">
                  {types.map((ty) => (
                    <i key={ty} style={{ background: TYPE_META[ty].color }} title={TYPE_META[ty].name} />
                  ))}
                  {types.map((ty) => TYPE_META[ty].short).join(' · ')}
                </span>
              </button>
            ))}
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ cột tầng */
export function FloorRail() {
  const tower = useStore((s) => findTower(s.towerId));
  const mode = useStore((s) => s.mode);
  const floorId = useStore((s) => s.floorId);
  const hoverId = useStore((s) => s.hoverFloorId);
  const typeFilter = useStore((s) => s.typeFilter);
  if (!tower || mode === 'view') return null;
  return (
    <nav className="rail" aria-label={`Các tầng của tòa ${tower.id}`}>
      <span className="rail-cap">Tầng</span>
      <div className="rail-list">
        {[...tower.floors].reverse().map((f) => {
          const pool = f.units.filter((u) => typeFilter === 'all' || u.type === typeFilter);
          const open = pool.filter((u) => u.status === 'available').length;
          return (
            <button
              key={f.id}
              data-on={floorId === f.id}
              data-hover={hoverId === f.id}
              data-empty={open === 0}
              onClick={() => useStore.getState().selectFloor(f.id)}
              onPointerEnter={() => mode === 'tower' && useStore.getState().setHoverFloor(f.id)}
              onPointerLeave={() => useStore.getState().setHoverFloor(null)}
              aria-label={`Tầng ${f.id}, còn ${open} căn`}
            >
              <b>{f.id}</b>
              <span>{open}</span>
            </button>
          );
        })}
      </div>
      <span className="rail-foot">số căn còn</span>
    </nav>
  );
}

/* ------------------------------------------------------------------ bảng tòa */
function TowerInfo({ tower }: { tower: Tower }) {
  const s = useStore.getState();
  const typical = tower.floors[0].units;
  const all = useMemo(() => tower.floors.flatMap((f) => f.units), [tower]);
  const mix = TYPES.map((ty) => ({ ty, per: typical.filter((u) => u.type === ty), all: all.filter((u) => u.type === ty) })).filter((m) => m.all.length);
  return (
    <>
      <header className="p-head">
        <button className="icon" onClick={() => s.selectTower(null)} aria-label="Về toàn khu">
          <ArrowLeft size={18} />
        </button>
        <div>
          <p className="eyebrow">Tòa {tower.id} · đang mở bán</p>
          <h2>{tower.name}</h2>
        </div>
      </header>
      <div className="p-body">
        <p className="lede">{tower.tagline}</p>
        <dl className="facts three">
          <div><dt>Tầng căn hộ</dt><dd>{tower.floors[0].id}–{tower.floors.at(-1)!.id}</dd></div>
          <div><dt>Căn / tầng</dt><dd>{typical.length}</dd></div>
          <div><dt>Tổng số căn</dt><dd>{all.length}</dd></div>
        </dl>
        <h3>Cơ cấu căn hộ</h3>
        <table className="mix">
          <tbody>
            {mix.map(({ ty, per, all }) => (
              <tr key={ty}>
                <td><i style={{ background: TYPE_META[ty].color }} />{TYPE_META[ty].name}</td>
                <td>{per.length} căn/tầng</td>
                <td>{range(all)} m²</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>Chọn tầng</h3>
        <div className="floor-grid">
          {tower.floors.map((f) => (
            <button
              key={f.id}
              onClick={() => s.selectFloor(f.id)}
              onPointerEnter={() => s.setHoverFloor(f.id)}
              onPointerLeave={() => s.setHoverFloor(null)}
            >
              {f.id}
            </button>
          ))}
        </div>
        <p className="hint">Hoặc bấm trực tiếp vào một tầng trên mô hình 3D.</p>
        {tower.assumed && <p className="note">{tower.assumed}</p>}
        <p className="note">Khối đế 4 tầng thương mại dịch vụ; tầng căn hộ từ tầng 5, không có tầng 13.</p>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ bảng tầng + căn */
function Chips<T extends string>({ value, onChange, options }: { value: T | 'all'; onChange: (v: T | 'all') => void; options: { id: T | 'all'; label: string; color?: string; n?: number }[] }) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o.id} data-on={value === o.id} onClick={() => onChange(value === o.id ? 'all' : o.id)}>
          {o.color && <i style={{ background: o.color }} />}
          {o.label}
          {o.n != null && <span>{o.n}</span>}
        </button>
      ))}
    </div>
  );
}

function UnitCard({ tower, unit }: { tower: Tower; unit: Unit }) {
  const s = useStore.getState();
  const [copied, setCopied] = useState(false);
  const interiors = interiorsFor(unit.type);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* trình duyệt chặn clipboard: bỏ qua */
    }
  };
  const tel = PROJECT.contact.phone;
  return (
    <motion.div className="unit-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key={unit.id}>
      <div className="uc-head">
        <div>
          <p className="eyebrow">Căn hộ · tầng {unit.floorId}</p>
          <h3>{unit.id}</h3>
        </div>
        <span className="status" style={{ color: STATUS_META[unit.status].color }}>
          <i style={{ background: STATUS_META[unit.status].color }} />
          {STATUS_META[unit.status].label}
        </span>
        <button className="icon" onClick={() => s.selectUnit(null)} aria-label="Đóng thông tin căn">
          <X size={18} />
        </button>
      </div>
      <dl className="facts three">
        <div><dt>Loại căn</dt><dd><i className="sw" style={{ background: TYPE_META[unit.type].color }} />{TYPE_META[unit.type].short}</dd></div>
        <div><dt>{unit.grossArea ? 'Thông thủy' : 'Diện tích'}</dt><dd>{fmtArea(unit.netArea)} m²</dd></div>
        <div><dt>Tim tường</dt><dd>{unit.grossArea ? `${fmtArea(unit.grossArea)} m²` : '—'}</dd></div>
      </dl>
      <dl className="rows">
        <div>
          <dt>Hướng</dt>
          <dd>
            {SIDE_META[unit.side].label}
            {unit.corner && ` · căn góc, thêm mặt ${SIDE_META[unit.corner].label}`}
          </dd>
        </div>
        <div>
          <dt>Tầm nhìn</dt>
          <dd>
            {tower.views[unit.side]}
            {unit.corner && `; ${tower.views[unit.corner].replace(/^./, (c) => c.toLowerCase())}`}
          </dd>
        </div>
      </dl>
      {interiors.length > 0 && (
        <button className="interiors" onClick={() => s.openGallery(interiorGroup(unit.type))}>
          {interiors.slice(0, 3).map((r) => (
            <img key={r.id} src={renderSrc(r.id, 640)} alt="" loading="lazy" decoding="async" />
          ))}
          <span>Nội thất mẫu căn {TYPE_META[unit.type].short.replace('+1', '')} · {interiors.length} ảnh</span>
        </button>
      )}
      <div className="uc-actions">
        <button className="cta" onClick={() => s.enterView()}>
          <Eye size={17} /> Xem tầm nhìn từ căn
        </button>
        <button className="ghost" onClick={copy}>
          {copied ? <Check size={16} /> : <Link2 size={16} />} {copied ? 'Đã sao chép' : 'Sao chép link căn'}
        </button>
        {tel && (
          <a className="ghost" href={`tel:${tel.replace(/\s/g, '')}`}>
            <Phone size={16} /> {tel}
          </a>
        )}
      </div>
    </motion.div>
  );
}

function FloorInfo({ tower }: { tower: Tower }) {
  const s = useStore.getState();
  const floorId = useStore((st) => st.floorId);
  const unitId = useStore((st) => st.unitId);
  const hoverId = useStore((st) => st.hoverUnitId);
  const typeFilter = useStore((st) => st.typeFilter);
  const statusFilter = useStore((st) => st.statusFilter);
  const [zoom, setZoom] = useState(false);
  const floor = findFloor(tower, floorId);
  const unit = findUnit(unitId);
  if (!floor) return null;
  const i = tower.floors.indexOf(floor);
  const list = floor.units
    .filter((u) => (typeFilter === 'all' || u.type === typeFilter) && (statusFilter === 'all' || u.status === statusFilter))
    .sort((a, b) => a.no.localeCompare(b.no, 'vi', { numeric: true }));
  return (
    <>
      <header className="p-head">
        <button className="icon" onClick={() => s.selectFloor(null)} aria-label={`Về tòa ${tower.id}`}>
          <ArrowLeft size={18} />
        </button>
        <div>
          <p className="eyebrow">{tower.full}</p>
          <h2>Tầng {floor.id}</h2>
        </div>
        <div className="stepper">
          <button className="icon" disabled={i >= tower.floors.length - 1} onClick={() => s.selectFloor(tower.floors[i + 1].id)} aria-label="Lên một tầng">
            <ChevronUp size={18} />
          </button>
          <button className="icon" disabled={i <= 0} onClick={() => s.selectFloor(tower.floors[i - 1].id)} aria-label="Xuống một tầng">
            <ChevronDown size={18} />
          </button>
        </div>
      </header>
      <div className="p-body">
        <div className="plan-wrap">
          <Plan2D tower={tower} floor={floor} />
          {floor.plan && (
            <button className="icon plan-zoom" onClick={() => setZoom(true)} aria-label="Phóng to bản vẽ mặt bằng">
              <Maximize2 size={16} />
            </button>
          )}
          <span className="plan-north">B ↑</span>
        </div>
        {!floor.plan && <p className="note">Sơ đồ vị trí căn theo mặt bằng tổng thể, không phải bản vẽ kiến trúc.</p>}
        {floor.note && <p className="note">{floor.note}</p>}
        {unit && unit.floorId === floor.id && unit.towerId === tower.id ? (
          <UnitCard tower={tower} unit={unit} />
        ) : (
          <>
            <Chips<UnitType>
              value={typeFilter}
              onChange={s.setTypeFilter}
              options={TYPES.filter((ty) => floor.units.some((u) => u.type === ty)).map((ty) => ({
                id: ty, label: TYPE_META[ty].short, color: TYPE_META[ty].color, n: floor.units.filter((u) => u.type === ty).length,
              }))}
            />
            <Chips<Status>
              value={statusFilter}
              onChange={s.setStatusFilter}
              options={(Object.keys(STATUS_META) as Status[]).map((st) => ({
                id: st, label: STATUS_META[st].label, color: STATUS_META[st].color, n: floor.units.filter((u) => u.status === st).length,
              }))}
            />
            <ul className="unit-list">
              {list.map((u) => (
                <li key={u.id}>
                  <button
                    data-hover={hoverId === u.id}
                    data-status={u.status}
                    onClick={() => s.selectUnit(u.id)}
                    onPointerEnter={() => s.setHoverUnit(u.id)}
                    onPointerLeave={() => s.setHoverUnit(null)}
                  >
                    <i style={{ background: TYPE_META[u.type].color }} />
                    <b>{u.no}</b>
                    <span>{TYPE_META[u.type].short}</span>
                    <span>{fmtArea(u.netArea)} m²</span>
                    <span>{SIDE_META[u.side].label}{u.corner ? ' · góc' : ''}</span>
                    <em style={{ color: STATUS_META[u.status].color }}>{STATUS_META[u.status].label}</em>
                  </button>
                </li>
              ))}
              {!list.length && <li className="empty">Không có căn phù hợp bộ lọc trên tầng này.</li>}
            </ul>
          </>
        )}
        {DEMO_STATUS && <p className="note demo">Trạng thái mở bán / giữ chỗ / đã bán đang là dữ liệu minh hoạ, chưa nối bảng hàng thật.</p>}
      </div>
      {zoom && floor.plan && <Lightbox src={`/assets/plans/${floor.plan}.webp`} title={`${tower.full} · ${floor.title}`} onClose={() => setZoom(false)} />}
    </>
  );
}

export function Panel() {
  const tower = useStore((s) => findTower(s.towerId));
  const mode = useStore((s) => s.mode);
  const show = !!tower && (mode === 'tower' || mode === 'floor');
  return (
    <AnimatePresence>
      {show && tower && (
        <motion.aside
          className="panel"
          key="panel"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.3 }}
          aria-label={mode === 'floor' ? 'Mặt bằng tầng' : 'Thông tin tòa'}
        >
          {mode === 'floor' ? <FloorInfo tower={tower} /> : <TowerInfo tower={tower} />}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ xem tầm nhìn */
export function ViewOverlay() {
  const mode = useStore((s) => s.mode);
  const unit = useStore((s) => findUnit(s.unitId));
  const tower = findTower(unit?.towerId ?? null);
  if (mode === 'drone')
    return (
      <div className="view-ui">
        <button className="ghost solid" onClick={() => useStore.getState().back()}>
          <ArrowLeft size={16} /> Về sa bàn
        </button>
        <div className="view-cap">
          <strong>Điểm chụp flycam · cao khoảng 80 m trên công trường</strong>
          <span>Ảnh 360° chụp tháng 6/2026, các tòa được ghép vào đúng vị trí trên mặt bằng tổng thể. Kéo để nhìn quanh, bấm nhãn để mở một tòa.</span>
          <small>Hình khối và chiều cao tòa là mô phỏng theo phối cảnh, không phải ảnh công trình hoàn thiện.</small>
        </div>
      </div>
    );
  if (mode !== 'view' || !unit || !tower) return null;
  return (
    <div className="view-ui">
      <button className="ghost solid" onClick={() => useStore.getState().exitView()}>
        <ArrowLeft size={16} /> Về mặt bằng tầng
      </button>
      <div className="view-cap">
        <strong>{unit.id}</strong>
        <span>
          Tầng {unit.floorId} · hướng {SIDE_META[unit.side].label} · {tower.views[unit.side]}
        </span>
        <small>Mô phỏng theo mô hình khối và mặt bằng tổng thể, không thay thế tầm nhìn thực tế. Kéo để nhìn quanh.</small>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ chú giải + tổng thể */
export function Legend() {
  const mode = useStore((s) => s.mode);
  if (mode !== 'floor') return null;
  return (
    <div className="legend">
      {TYPES.map((ty) => (
        <span key={ty}>
          <i style={{ background: TYPE_META[ty].color }} />
          {TYPE_META[ty].short}
        </span>
      ))}
      <span>
        <i style={{ background: '#6b7486' }} />
        Đã bán
      </span>
    </div>
  );
}

export function MasterPlan() {
  const open = useStore((s) => s.masterOpen);
  if (!open) return null;
  return <Lightbox src="/assets/plans/master.webp" title="Mặt bằng tiện ích tổng thể" onClose={() => useStore.getState().setMasterOpen(false)} />;
}

/** Ghi nguồn bản đồ (bắt buộc theo giấy phép ODbL của OpenStreetMap). */
export function MapCredit() {
  const on = useStore((s) => s.time === 'map' && s.mode !== 'view' && s.mode !== 'drone');
  if (!on) return null;
  return (
    <a className="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
      © OpenStreetMap contributors
    </a>
  );
}

export function Summary() {
  const mode = useStore((s) => s.mode);
  if (mode !== 'site') return null;
  const open = ALL_UNITS.filter((u) => u.status === 'available').length;
  return (
    <p className="summary">
      <Building2 size={15} /> 3 tòa đang mở bán · {ALL_UNITS.length} căn trên mô hình
      {DEMO_STATUS ? ' · trạng thái căn là minh hoạ' : ` · còn ${open} căn`}
    </p>
  );
}
