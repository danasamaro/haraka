'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLang, pick } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { api } from '@/lib/api';
import { decodeBag } from '@/lib/local';
import { fmt } from '@/lib/money';
import { artSrc, thumb } from '@/lib/art';
import type { CartLine } from '@/lib/types';

/** Opens a bag someone shared by link. The server re-checks every item (still on sale, still in stock). */
export default function SharedBag() {
  const { lang, t } = useLang(); const cart = useCart(); const router = useRouter();
  const [lines, setLines] = useState<CartLine[] | null>(null), [bad, setBad] = useState(false), [asked, setAsked] = useState(0);
  useEffect(() => {
    const bag = decodeBag(new URLSearchParams(location.search).get('c'));
    if (!bag) { setBad(true); return; }
    setAsked(bag.length);
    api<CartLine[]>('/cart/resolve', { body: { items: bag } }).then(setLines).catch(() => setBad(true));
  }, []);
  if (bad) return <div className="sec"><p className="msg bad">{t('sharedBad')}</p></div>;
  if (!lines) return <div className="sec mu">{t('loading')}</div>;
  const total = lines.reduce((a, l) => a + l.price * l.qty, 0);
  const addAll = () => {
    const merged = [...cart.lines];
    for (const l of lines) { const i = merged.findIndex(m => m.variantId === l.variantId); if (i >= 0) merged[i] = { ...merged[i], qty: Math.min(merged[i].qty + l.qty, 10, l.stock), stock: l.stock, price: l.price }; else merged.push(l); }
    cart.replace(merged); router.push('/checkout');
  };
  return (
    <div className="sec" style={{ maxWidth: 640 }}>
      <h1 style={{ fontSize: '2rem' }}>{t('sharedTitle')}</h1><p className="mu" style={{ margin: '6px 0 16px' }}>{t('sharedIntro')}</p>
      {lines.length === 0 ? <p className="msg">{t('sharedEmpty')}</p> : <>
        {lines.map(l => <div className="cl" key={l.variantId} style={{ gridTemplateColumns: '64px 1fr auto' }}>
          <a className="th" href={`/product/${l.slug}`}><img src={l.image ? thumb(l.image) : artSrc(l.type, l.hex)} className={l.image ? '' : 'art'} alt="" /></a>
          <div><a href={`/product/${l.slug}`} style={{ textDecoration: 'underline' }}>{pick(lang, l.name, l.nameAr)}</a><div className="mu" style={{ fontSize: 13 }}>{pick(lang, l.color, l.colorAr)} · {l.size} × {l.qty}</div></div><div>{fmt(l.price * l.qty)}</div></div>)}
        {lines.length < asked && <p className="msg" style={{ margin: '12px 0' }}>{t('sharedSome')}</p>}
        <div className="sum"><div className="t"><span>{t('subtotal')}</span><span>{fmt(total)}</span></div></div>
        <button className="btn" onClick={addAll}>{t('addAll')}</button></>}
    </div>
  );
}
