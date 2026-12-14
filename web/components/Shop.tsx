'use client';
import { useEffect, useRef, useState } from 'react';
import type { Category, Product } from '@/lib/types';
import { useLang, pick } from '@/lib/i18n';
import { api } from '@/lib/api';
import { useFilters } from '@/lib/filters';
import { ProductCard } from './ProductCard';

const ACT = ['Running', 'Gym', 'Tennis', 'Yoga'] as const, DEFAULT_SIZES = ['S', 'M', 'L', 'XL'];
export function Shop({ initial, initialCats = [] }: { initial: { items: Product[]; total: number; pageSize: number }; initialCats?: Category[] }) {
  const { t, err, lang } = useLang();
  const { q, setQ, activity, setActivity, cat, setCat } = useFilters(); // shared with the hero search and the collection tiles
  const [cats, setCats] = useState<Category[]>(initialCats), [size, setSize] = useState(''), [sort, setSort] = useState('new');
  const [items, setItems] = useState(initial.items), [total, setTotal] = useState(initial.total), [page, setPage] = useState(1), [error, setError] = useState('');
  const first = useRef(true);
  useEffect(() => { setSize(''); }, [cat]); // sizes belong to a category
  useEffect(() => { api<Category[]>('/categories').then(setCats).catch(() => {}); }, []);
  // sizes offered as filters: those of the chosen category, otherwise every size any category uses
  const SIZES = (() => { const src = cat ? cats.filter(c => c.slug === cat) : cats; const all = [...new Set(src.flatMap(c => c.sizes.split(',')).filter(x => x && x !== 'ONE'))]; return all.length ? all : DEFAULT_SIZES; })();
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const id = setTimeout(async () => {
      try {
        const p = new URLSearchParams({ sort, page: '1' }); if (q.trim()) p.set('q', q.trim()); if (activity) p.set('activity', activity); if (size) p.set('size', size); if (cat) p.set('cat', cat);
        const r = await api<typeof initial>('/products?' + p); setItems(r.items); setTotal(r.total); setPage(1); setError('');
      } catch (e: any) { setError(err(e.code)); }
    }, 250); // debounce typing
    return () => clearTimeout(id);
  }, [q, activity, size, sort, cat]); // eslint-disable-line react-hooks/exhaustive-deps
  const more = async () => {
    try {
      const p = new URLSearchParams({ sort, page: String(page + 1) }); if (q.trim()) p.set('q', q.trim()); if (activity) p.set('activity', activity); if (size) p.set('size', size); if (cat) p.set('cat', cat);
      const r = await api<typeof initial>('/products?' + p); setItems(i => [...i, ...r.items]); setPage(page + 1);
    } catch (e: any) { setError(err(e.code)); }
  };
  return (
    <section className="sec" id="shop">
      <div className="sh"><h2>{t('shopAll')}</h2></div>
      <div className="row" style={{ marginBottom: 12 }}>
        <input style={{ maxWidth: 280 }} value={q} onChange={e => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} />
        <select style={{ width: 'auto' }} value={sort} onChange={e => setSort(e.target.value)} aria-label={t('sort')}>{(['new', 'best', 'lo', 'hi'] as const).map(k => <option key={k} value={k}>{t(({ new: 'newest', best: 'best', lo: 'lo', hi: 'hi' } as const)[k])}</option>)}</select>
      </div>
      {cats.length > 1 && <div className="row" style={{ marginBottom: 6 }}><span className="mu">{t('category')}</span><button className={'chip' + (!cat ? ' on' : '')} onClick={() => setCat('')}>{t('all')}</button>{cats.map(c => <button key={c.slug} className={'chip' + (cat === c.slug ? ' on' : '')} onClick={() => setCat(c.slug)}>{pick(lang, c.name, c.nameAr)}</button>)}</div>}
      {cat && (() => { const c = cats.find(x => x.slug === cat); const d = c && pick(lang, c.description, c.descriptionAr); return d ? <p className="mu" style={{ marginBottom: 8 }}>{d}</p> : null; })()}
      <div className="row" style={{ marginBottom: 22 }}><span className="mu">{t('size')}</span><button className={'chip' + (!size ? ' on' : '')} onClick={() => setSize('')}>{t('all')}</button>{SIZES.map(s => <button key={s} className={'chip' + (size === s ? ' on' : '')} onClick={() => setSize(s)}>{s}</button>)}</div>
      {error && <p className="msg bad" role="alert">{error}</p>}
      {items.length === 0 ? <p className="mu">{t('noResults')}</p> : <div className="grid">{items.map(p => <ProductCard key={p.id} p={p} />)}</div>}
      {items.length < total && <div style={{ textAlign: 'center', marginTop: 28 }}><button className="btn o" onClick={more}>{t('loadMore')}</button></div>}
    </section>
  );
}
