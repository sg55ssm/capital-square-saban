import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { CATEGORIES, RENDERS, renderSrc, renderSrcSet, type Render } from '../data/renders';
import { useStore } from '../store';

/** Thumbnail with blur-up placeholder; reserves its box from the known aspect ratio (no layout shift). */
function Thumb({ r, onOpen }: { r: Render; onOpen: () => void }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <button className="g-item" onClick={onOpen} style={{ aspectRatio: `${r.w} / ${r.h}` }} aria-label={`Mở ảnh ${r.title}`}>
      <img
        src={renderSrc(r.id, 640)}
        srcSet={`${renderSrc(r.id, 640)} 640w, ${renderSrc(r.id, 1920)} 1920w`}
        sizes="(max-width: 700px) 50vw, 360px"
        alt={r.title}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        data-loaded={loaded}
        style={{ backgroundImage: `url(${r.blur})` }}
      />
      <span className="g-cap">{r.title}</span>
    </button>
  );
}

function Viewer({ list, index, onIndex, onClose }: { list: Render[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const r = list[index];
  const [loaded, setLoaded] = useState(false);
  const startX = useRef<number | null>(null);
  const go = (d: number) => onIndex((index + d + list.length) % list.length);

  useEffect(() => setLoaded(false), [r.id]);
  // Preload neighbours at screen size so next/prev feels instant.
  useEffect(() => {
    for (const d of [1, -1]) {
      const n = list[(index + d + list.length) % list.length];
      const img = new Image();
      img.decoding = 'async';
      img.sizes = '100vw';
      img.srcset = renderSrcSet(n.id);
    }
  }, [index, list]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  return (
    <div
      className="viewer"
      role="dialog"
      aria-label={r.title}
      onPointerDown={(e) => (startX.current = e.clientX)}
      onPointerUp={(e) => {
        if (startX.current == null) return;
        const dx = e.clientX - startX.current;
        startX.current = null;
        if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
      }}
    >
      <img
        key={r.id}
        className="viewer-img"
        src={renderSrc(r.id, 1920)}
        srcSet={renderSrcSet(r.id)}
        sizes="100vw"
        alt={r.title}
        decoding="async"
        onLoad={() => setLoaded(true)}
        data-loaded={loaded}
        style={{ backgroundImage: `url(${r.blur})`, aspectRatio: `${r.w} / ${r.h}` }}
        draggable={false}
      />
      <div className="viewer-bar">
        <p>
          <span>{r.group}</span>
          {r.title}
        </p>
        <span className="viewer-count">
          {index + 1} / {list.length}
        </span>
      </div>
      <button className="viewer-nav prev" onClick={() => go(-1)} aria-label="Ảnh trước"><ChevronLeft size={28} /></button>
      <button className="viewer-nav next" onClick={() => go(1)} aria-label="Ảnh sau"><ChevronRight size={28} /></button>
      <button className="viewer-close" onClick={onClose} aria-label="Đóng ảnh"><X size={22} /></button>
    </div>
  );
}

export function Gallery() {
  const open = useStore((s) => s.galleryOpen);
  const filter = useStore((s) => s.galleryFilter);
  const index = useStore((s) => s.galleryIndex);
  const openGallery = useStore((s) => s.openGallery);
  const close = useStore((s) => s.closeGallery);
  const setIndex = useStore((s) => s.setGalleryIndex);

  const list = useMemo(
    () => RENDERS.filter((r) => filter === 'all' || r.cat === filter || r.group === filter),
    [filter],
  );
  const groups = useMemo(() => {
    const m = new Map<string, { r: Render; i: number }[]>();
    list.forEach((r, i) => m.set(r.group, [...(m.get(r.group) ?? []), { r, i }]));
    return [...m.entries()];
  }, [list]);

  useEffect(() => {
    if (!open || index != null) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, index, close]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="gallery"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-label="Phối cảnh dự án"
        >
          <header className="g-head">
            <h2>Thư viện</h2>
            <div className="chips" role="tablist">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={filter === c.id}
                  data-on={filter === c.id}
                  onClick={() => openGallery(c.id)}
                >
                  {c.label}
                </button>
              ))}
              {!CATEGORIES.some((c) => c.id === filter) && <button data-on="true">{filter}</button>}
            </div>
            <button className="g-close" onClick={close} aria-label="Đóng, quay lại mô hình 3D">
              <X size={22} />
            </button>
          </header>
          <div className="g-body">
            {groups.map(([g, items]) => (
              <section key={g} className="g-section">
                <h3>
                  {g} <span>{items.length} ảnh</span>
                </h3>
                <div className="g-grid">
                  {items.map(({ r, i }) => (
                    <Thumb key={r.id} r={r} onOpen={() => setIndex(i)} />
                  ))}
                </div>
              </section>
            ))}
          </div>
          {index != null && list[index] && (
            <Viewer list={list} index={index} onIndex={setIndex} onClose={() => setIndex(null)} />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
