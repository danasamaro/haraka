'use client';
import { useRef } from 'react';
import type { Product } from '@/lib/types';
import { useLang } from '@/lib/i18n';
import { ProductCard } from './ProductCard';
import { Icon } from './Icons';

/** "Popular pieces": the best sellers in a swipeable row with arrows. */
export function PopularRow({ products }: { products: Product[] }) {
  // "next" goes visually left in Arabic
  const { t, lang } = useLang(); const rtl = lang === 'ar';  const ref = useRef<HTMLDivElement>(null);
  const by = (dir: number) => ref.current?.scrollBy({ left: dir * Math.max(260, ref.current.clientWidth * 0.8), behavior: 'smooth' });
  if (products.length < 2) return null;
  return (
    <section className="sec" id="popular">
      <div className="sh"><div><h2>{t('popular')}</h2><p className="mu">{t('popularSub')}</p></div>
        <div className="row" style={{ gap: 8 }}><button className="rb" onClick={() => by(rtl ? 1 : -1)} aria-label={t('prev')}><Icon n={rtl ? 'right' : 'left'} /></button><button className="rb dark" onClick={() => by(rtl ? -1 : 1)} aria-label={t('next')}><Icon n={rtl ? 'left' : 'right'} /></button></div></div>
      <div className="pr-scroll" ref={ref}>{products.map(p => <div className="pr-item" key={p.id}><ProductCard p={p} /></div>)}</div>
    </section>
  );
}
