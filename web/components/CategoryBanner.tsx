'use client';
import Link from 'next/link';
import type { Category } from '@/lib/types';
import { useLang, pick } from '@/lib/i18n';
import { Icon } from './Icons';

/** Top of a category page: the category picture (if the owner uploaded one), its name and description. */
export function CategoryBanner({ cat, count }: { cat: Category; count: number }) {
  const { lang, t } = useLang(); const d = pick(lang, cat.description, cat.descriptionAr);
  return (
    <section className="cb-hero">
      {cat.image && <img src={cat.image} alt="" draggable={false} />}
      <div className="cb-txt">
        <Link href="/" className="cb-back"><Icon n="arrow" size={15} /> {t('shop')}</Link>
        <h1>{pick(lang, cat.name, cat.nameAr)}</h1>
        {d && <p>{d}</p>}
        <small>{count}</small>
      </div>
    </section>
  );
}
