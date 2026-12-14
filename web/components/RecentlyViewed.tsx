'use client';
import { useEffect, useState } from 'react';
import type { Product } from '@/lib/types';
import { useLang } from '@/lib/i18n';
import { api } from '@/lib/api';
import { recentSlugs } from '@/lib/local';
import { ProductCard } from './ProductCard';

/** Products this visitor looked at lately. Remembered on the device only; hidden when there is nothing to show. */
export function RecentlyViewed({ exclude }: { exclude?: string }) {
  const { t } = useLang(); const [items, setItems] = useState<Product[]>([]);
  useEffect(() => {
    const slugs = recentSlugs().filter(s => s !== exclude).slice(0, 6); if (!slugs.length) return;
    api<{ items: Product[] }>('/products?slugs=' + encodeURIComponent(slugs.join(','))).then(r => setItems(slugs.map(s => r.items.find(p => p.slug === s)).filter((p): p is Product => !!p))).catch(() => {});
  }, [exclude]);
  if (!items.length) return null;
  return <section className="sec" style={{ paddingTop: 8 }}><h2 style={{ fontSize: '1.6rem', marginBottom: 16 }}>{t('recentlyViewed')}</h2><div className="grid">{items.map(p => <ProductCard key={p.id} p={p} />)}</div></section>;
}
