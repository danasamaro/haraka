'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/lib/types';
import { useLang, pick } from '@/lib/i18n';
import { fmt } from '@/lib/money';
import { productImage, thumb } from '@/lib/art';
import { Icon } from './Icons';

/** Product cards on a 3D ring. Drag or swipe to spin it, arrows or keys to step, tap the front card to open it.
 *  The angle is animated straight on the DOM (no React re-render per frame). Each card has a front (the product) and a dark back. */
export function CardRing({ products, lowStock, brand }: { products: Product[]; lowStock: number; brand: string }) {
  const { lang, t } = useLang();
  const list = (() => { const base = products.slice(0, 10); if (!base.length) return base; const out = [...base]; while (out.length < 6) out.push(...base); return out.slice(0, Math.max(6, base.length)); })();
  const n = list.length, step = 360 / n;
  const [w, setW] = useState(190); // card width in px; the ring radius follows from it
  const stage = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null);
  const s = useRef({ angle: 0, target: 0, drag: false, x: 0, a0: 0, moved: 0, lastX: 0, v: 0, paused: false, hover: false, cap: false });
  const [front, setFront] = useState(0);
  const radius = Math.round((w / 2 + 16) / Math.tan(Math.PI / n));
  const mod = (i: number) => ((i % n) + n) % n;

  useEffect(() => { // card size from the available width
    const el = stage.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.round(Math.min(210, Math.max(132, el.clientWidth * 0.3)))));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  useEffect(() => { // animation loop: ease the angle toward the target, update the DOM directly
    let raf = 0;
    const tick = () => {
      const st = s.current;
      if (!st.drag) st.angle += (st.target - st.angle) * 0.12;
      if (ring.current) ring.current.style.transform = `translateZ(${-radius}px) rotateY(${st.angle}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [radius]);

  const go = (i: number) => { s.current.target = -i * step; s.current.paused = true; setFront(mod(i)); };
  const turn = (d: number) => { const cur = Math.round(-s.current.target / step); go(cur + d); };

  useEffect(() => { // slow autoplay: one card every few seconds, paused while hovering/after a touch, off for reduced motion
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => { const st = s.current; if (st.drag || st.hover || st.paused || document.hidden) { st.paused = false; return; } const cur = Math.round(-st.target / step) + 1; st.target = -cur * step; setFront(mod(cur)); }, 3800);
    return () => clearInterval(id);
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps

  const down = (e: React.PointerEvent) => { const st = s.current; st.drag = true; st.x = st.lastX = e.clientX; st.a0 = st.angle; st.moved = 0; st.v = 0; st.cap = false; };
  const move = (e: React.PointerEvent) => { const st = s.current; if (!st.drag) return; const dx = e.clientX - st.x; st.moved = Math.max(st.moved, Math.abs(dx));
    // capture the pointer only once it is a real drag, so a plain tap still reaches the link
    if (st.moved > 6 && !st.cap) { st.cap = true; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); }
    st.v = e.clientX - st.lastX; st.lastX = e.clientX; st.angle = st.a0 + dx * 0.35; st.target = st.angle; };
  const up = () => { const st = s.current; if (!st.drag) return; st.drag = false; st.paused = true; const cur = Math.round((-st.angle - st.v * 3) / step); st.target = -cur * step; setFront(mod(cur)); };
  const clickCap = (e: React.MouseEvent) => { if (s.current.moved > 6) { e.preventDefault(); e.stopPropagation(); s.current.moved = 0; } };

  return (
    <div className="cr" role="region" aria-roledescription="carousel" aria-label={t('popular')}>
      <button className="rk-arrow l" onClick={() => turn(1)} aria-label={t('prev')}><Icon n="left" /></button>
      <button className="rk-arrow r" onClick={() => turn(-1)} aria-label={t('next')}><Icon n="right" /></button>
      <div className="cr-stage" dir="ltr" ref={stage} style={{ ['--w' as string]: w + 'px' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onPointerEnter={e => { if (e.pointerType === 'mouse') s.current.hover = true; }} onPointerLeave={e => { if (e.pointerType === 'mouse') s.current.hover = false; }}
        onClickCapture={clickCap} onKeyDown={e => { if (e.key === 'ArrowLeft') turn(1); if (e.key === 'ArrowRight') turn(-1); }}>
        <div className="cr-ring" ref={ring}>
          {list.map((p, i) => {
            const stock = p.variants.reduce((a, v) => a + v.stock, 0), isArt = !p.images[0], name = pick(lang, p.name, p.nameAr);
            const pct = p.compareAt && p.compareAt > p.price ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
            const tag = stock === 0 ? t('soldOut') : stock <= lowStock ? t('onlyLeft', { n: stock }) : pct ? `-${pct}%` : '';
            const isFront = i === front;
            return (
              <div key={p.id + '-' + i} className="cr-card" style={{ transform: `rotateY(${i * step}deg) translateZ(${radius}px)` }}>
                <Link href={`/product/${p.slug}`} className={'cr-face cr-front' + (isArt ? ' art' : '')} draggable={false} tabIndex={isFront ? 0 : -1} aria-hidden={isFront ? undefined : true}
                  onClick={e => { if (!isFront) { e.preventDefault(); go(i); } }} onFocus={() => go(i)}>
                  <img src={thumb(productImage(p))} alt={isFront ? name : ''} draggable={false} loading={i < 4 ? 'eager' : 'lazy'} />
                  {tag && <span className="cr-tag">{tag}</span>}
                  <span className="cr-info" dir={lang === 'ar' ? 'rtl' : 'ltr'}><b>{name}</b><span>{fmt(p.price)}</span></span>
                </Link>
                <div className="cr-face cr-back" aria-hidden="true"><span className="serif">{brand}</span><small>{name}</small></div>
              </div>
            );
          })}
        </div>
        <div className="cr-shadow" />
      </div>
    </div>
  );
}
