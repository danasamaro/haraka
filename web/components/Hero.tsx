'use client';
import { useState } from 'react';
import Link from 'next/link';
import type { Category, Product } from '@/lib/types';
import type { HeroText } from '@/lib/defaults';
import { useLang, pick } from '@/lib/i18n';
import { useFilters } from '@/lib/filters';
import { CardRing } from './CardRing';
import { Icon } from './Icons';

export function Hero({ products, cats, lowStock, brand, copy }: { products: Product[]; cats: Category[]; lowStock: number; brand: [string, string]; copy: HeroText }) {
  const { t, lang } = useLang(); const f = useFilters(); const [q, setQ] = useState('');
  const ar = lang === 'ar', c = (en: keyof HeroText, arK: keyof HeroText, d: string) => (ar ? copy[arK] : copy[en])?.trim() || d; // the owner's text from the admin, else the default
  return (
    <section className="hx">
      <div className="hx-top">
        <p className="hx-kick">{c('kicker', 'kickerAr', t('newCollection'))}</p>
        <h1>{c('a', 'aAr', t('heroA'))}<br />{c('b', 'bAr', t('heroB'))}</h1>
        <p className="hx-p">{c('p', 'pAr', t('heroP'))}</p>
        <form className="hx-search" role="search" onSubmit={e => { e.preventDefault(); f.go({ q: q.trim() }); }}>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} maxLength={60} />
          <button type="submit" aria-label={t('search')}><Icon n="search" /></button>
        </form>
        {cats.length > 1 && <div className="hx-chips"><span>{t('popularCats')}</span>{cats.slice(0, 6).map(c => <button key={c.slug} className="chip" onClick={() => f.go({ cat: c.slug })}>{pick(lang, c.name, c.nameAr)}</button>)}</div>}
      </div>
      {products.length > 0 && <><CardRing products={products} lowStock={lowStock} brand={lang === 'ar' ? brand[1] || brand[0] : brand[0] || brand[1]} /><p className="hx-hint">{t('dragHint')}</p></>}
      <Link className="btn hx-cta" href="/#shop">{t('shopNow')}</Link>
    </section>
  );
}
