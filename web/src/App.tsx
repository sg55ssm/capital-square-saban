import { useEffect } from 'react';
import { Scene } from './three/Scene';
import { FloorRail, Intro, Legend, MapCredit, MasterPlan, Panel, Summary, TopBar, ViewOverlay } from './ui/Chrome';
import { Gallery } from './ui/Gallery';
import { useStore } from './store';

function Loader() {
  const ready = useStore((s) => s.ready);
  return (
    <div className="loader" data-done={ready} aria-hidden={ready}>
      <span className="brand-mark" />
      <p>Đang dựng sa bàn Capital Square</p>
      <div className="loader-bar"><i /></div>
    </div>
  );
}

const hasWebGL = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
})();

/** Thiết bị không có WebGL vẫn xem được phối cảnh và mặt bằng tổng thể. */
function NoWebGL() {
  return (
    <main className="app nowebgl">
      <img src="/assets/renders/phoicanh-07-1920.webp" alt="Phối cảnh Capital Square Đà Nẵng" />
      <section>
        <h1>Capital Square Đà Nẵng</h1>
        <p>Thiết bị này không hỗ trợ đồ họa 3D (WebGL) nên sa bàn tương tác không hiển thị được. Bạn vẫn xem được phối cảnh và mặt bằng tổng thể.</p>
        <button className="cta" onClick={() => useStore.getState().openGallery('all')}>Xem thư viện ảnh</button>
        <button className="ghost" onClick={() => useStore.getState().setMasterOpen(true)}>Mặt bằng tổng thể</button>
      </section>
      <Gallery />
      <MasterPlan />
    </main>
  );
}

export default function App() {
  // Esc: lùi một bước (căn → tầng → tòa → toàn khu)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if (e.key === 'Escape' && !s.galleryOpen && !s.masterOpen) s.back();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  if (!hasWebGL) return <NoWebGL />;
  return (
    <main className="app">
      <div className="stage">
        <Scene />
      </div>
      <TopBar />
      <Intro />
      <Summary />
      <FloorRail />
      <Panel />
      <Legend />
      <MapCredit />
      <ViewOverlay />
      <Gallery />
      <MasterPlan />
      <Loader />
    </main>
  );
}
