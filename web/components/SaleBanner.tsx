'use client';
import Link from 'next/link';
import type { Product } from '@/lib/types';
import { useLang, pick } from '@/lib/i18n';
import { productImage, thumb } from '@/lib/art';

/** Shown only when some product really has a compare-at price. The percentage is the biggest real discount. */
export function SaleBanner({ products }: { products: Product[] }) {
  const { t, lang } = useLang();
  const sale = products.filter(p => p.compareAt && p.compareAt > p.price);
  if (!sale.length) return null;
  const max = Math.max(...sale.map(p => Math.round((1 - p.price / p.compareAt!) * 100)));
  return (
    <section className="sec" style={{ paddingBlock: 8 }}>
      <div className="sale">
        <div><h2>{t('saleBanner', { n: max })}</h2><p>{t('saleSub')}</p><Link className="btn lt" href="/#shop">{t('shopNow')}</Link></div>
        <div className="sale-ims">{sale.slice(0, 3).map(p => <Link key={p.id} href={`/product/${p.slug}`} aria-label={pick(lang, p.name, p.nameAr)} className={p.images[0] ? '' : 'art'}><img src={thumb(productImage(p))} alt="" loading="lazy" draggable={false} /></Link>)}</div>
      </div>
    </section>
  );
}
