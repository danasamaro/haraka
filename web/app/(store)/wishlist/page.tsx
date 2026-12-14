'use client';
import { useEffect, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { useWish } from '@/lib/wishlist';
import { api } from '@/lib/api';
import type { Product } from '@/lib/types';
import { ProductCard } from '@/components/ProductCard';

export default function Wishlist() {
  const { t } = useLang(); const w = useWish();
  const [items, setItems] = useState<Product[] | null>(null);
  const key = w.slugs.join(',');
  useEffect(() => {
    if (!key) { setItems([]); return; }
    api<{ items: Product[] }>('/products?slugs=' + encodeURIComponent(key)).then(r => setItems(w.slugs.map(s => r.items.find(p => p.slug === s)).filter((p): p is Product => !!p))).catch(() => setItems([]));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="sec">
      <h1 style={{ fontSize: '2.2rem', marginBottom: 6 }}>{t('wishlist')}</h1><p className="mu" style={{ marginBottom: 20, fontSize: 13 }}>{t('wishNote')}</p>
      {items === null ? <p className="mu">…</p> : items.length === 0 ? <p className="mu">{t('wishEmpty')}</p> : <div className="grid">{items.map(p => <ProductCard key={p.id} p={p} />)}</div>}
    </section>
  );
}
