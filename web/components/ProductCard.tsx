'use client';
import Link from 'next/link';
import type { Product } from '@/lib/types';
import { useLang, pick } from '@/lib/i18n';
import { fmt } from '@/lib/money';
import { productImage, thumb } from '@/lib/art';
import { HeartButton } from './HeartButton';
import { Icon } from './Icons';

export function ProductCard({ p }: { p: Product }) {
  const { lang, t } = useLang();
  const total = p.variants.reduce((a, v) => a + v.stock, 0);
  const src = thumb(productImage(p)), isArt = !p.images[0];
  const colors = [...new Map(p.variants.map(v => [v.hex, v])).values()];
  return (
    <Link href={`/product/${p.slug}`} className="card">
      <div className="im">
        <img src={src} alt={pick(lang, p.name, p.nameAr)} className={isArt ? 'art' : ''} loading="lazy" />
        <HeartButton slug={p.slug} />{total === 0 ? <span className="tag gr">{t('soldOut')}</span> : p.compareAt ? <span className="tag">{t('sale')}</span> : null}
      </div>
      <div className="cb">
        <div className="cn">{pick(lang, p.name, p.nameAr)}</div>
        <div className="cf">
          <div className="price"><span>{fmt(p.price)}</span>{p.compareAt ? <s>{fmt(p.compareAt)}</s> : null}</div>
          <span className="cbag" aria-hidden="true"><Icon n="bag" size={17} /></span>
        </div>
        <div className="row" style={{ gap: 5, marginTop: 8 }}>{colors.map(c => <span key={c.hex} className="sw" style={{ background: c.hex, width: 13, height: 13 }} title={pick(lang, c.color, c.colorAr)} />)}</div>
      </div>
    </Link>
  );
}
