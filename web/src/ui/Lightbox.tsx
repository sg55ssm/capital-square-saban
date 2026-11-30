import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X, Plus, Minus, Maximize } from 'lucide-react';

/** Fullscreen zoom/pan viewer for plans and layouts. */
export function Lightbox({ src, title, onClose, tabs }: { src: string; title: string; onClose: () => void; tabs?: ReactNode }) {
  const [z, setZ] = useState(1);
  const [p, setP] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setZ(1);
    setP({ x: 0, y: 0 });
  }, [src]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={title}>
      <header className="lightbox-bar">
        <h2>{title}</h2>
        {tabs}
        <div className="lightbox-tools">
          <button onClick={() => setZ((v) => Math.min(6, v * 1.4))} aria-label="Phóng to"><Plus size={18} /></button>
          <button onClick={() => setZ((v) => Math.max(1, v / 1.4))} aria-label="Thu nhỏ"><Minus size={18} /></button>
          <button onClick={() => { setZ(1); setP({ x: 0, y: 0 }); }} aria-label="Vừa màn hình"><Maximize size={18} /></button>
          <button onClick={onClose} aria-label="Đóng"><X size={20} /></button>
        </div>
      </header>
      <div
        className="lightbox-stage"
        onWheel={(e) => setZ((v) => Math.min(6, Math.max(1, v * (e.deltaY < 0 ? 1.12 : 0.9))))}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX - p.x, y: e.clientY - p.y };
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => drag.current && setP({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })}
        onPointerUp={() => (drag.current = null)}
      >
        <img src={src} alt={title} draggable={false} style={{ transform: `translate(${p.x}px, ${p.y}px) scale(${z})` }} />
      </div>
    </div>
  );
}
