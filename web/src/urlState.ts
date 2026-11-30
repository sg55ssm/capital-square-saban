import { findFloor, findTower, findUnit, type TowerId } from './data/project';
import { useStore } from './store';

/**
 * Link chia sẻ: #toa=S3 mở một tòa, #toa=S3&tang=12A mở một tầng, #can=S3-12A.06 mở thẳng một căn.
 */
export function syncUrl() {
  const read = () => {
    const p = new URLSearchParams(location.hash.slice(1));
    const s = useStore.getState();
    const unit = findUnit(p.get('can'));
    if (unit) {
      if (unit.id !== s.unitId) s.selectUnit(unit.id);
      return;
    }
    const tower = findTower(p.get('toa'));
    const floor = findFloor(tower, p.get('tang'));
    if ((tower?.id ?? null) !== s.towerId) s.selectTower((tower?.id as TowerId) ?? null);
    if (tower && (floor?.id ?? null) !== useStore.getState().floorId) useStore.getState().selectFloor(floor?.id ?? null);
  };
  read();
  window.addEventListener('hashchange', read);
  useStore.subscribe((s, prev) => {
    if (s.towerId === prev.towerId && s.floorId === prev.floorId && s.unitId === prev.unitId) return;
    const p = new URLSearchParams();
    if (s.unitId) p.set('can', s.unitId);
    else {
      if (s.towerId) p.set('toa', s.towerId);
      if (s.floorId) p.set('tang', s.floorId);
    }
    const hash = p.toString();
    if (hash !== location.hash.slice(1)) history.replaceState(null, '', hash ? `#${hash}` : location.pathname + location.search);
  });
}
