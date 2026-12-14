'use client';
import Link from 'next/link';
import type { Category, Product } from '@/lib/types';
import { useLang, pick } from '@/lib/i18n';
import { productImage, thumb } from '@/lib/art';
import { Icon } from './Icons';

/** One tile per category that has products. A tile filters the shop below. `covers` = first product of each category. */
export function Collections({ items }: { items: { cat: Category; cover: Product }[] }) {
  const { t, lang } = useLang();
  if (!items.length) return null;
  return (
    <section className="sec" id="collections">
      <div className="sh"><div><h2>{t('collections')}</h2><p className="mu">{t('collectionsSub')}</p></div></div>
      <div className="col-grid">
        {items.map(({ cat, cover }) => { const pic = cat.image || cover.images[0] || '', isArt = !pic, d = pick(lang, cat.description ?? '', cat.descriptionAr ?? ''); return (
          <Link key={cat.slug} className="col" href={`/category/${cat.slug}`}>
            <span className="col-top"><span className={'col-im' + (isArt ? ' art' : '')}><img src={isArt ? thumb(productImage(cover)) : thumb(pic)} alt="" loading="lazy" draggable={false} /></span>
              <span className="col-ic"><Icon n="shirt" size={22} /></span></span>
            <span className="col-b"><b>{pick(lang, cat.name, cat.nameAr)}</b>{d && <small>{d}</small>}<em>{t('shopNow')} <Icon n="arrow" size={15} /></em></span>
          </Link>); })}
      </div>
    </section>
  );
}
