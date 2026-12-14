'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/lib/types';
import { useLang, pick } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { fmt } from '@/lib/money';
import { artSrc, thumb } from '@/lib/art';
import { HeartButton } from './HeartButton';
import { RecentlyViewed } from './RecentlyViewed';
import { pushRecent } from '@/lib/local';
import { waLink } from '@/lib/whatsapp';

const ORDER = ['S', 'M', 'L', 'XL', 'ONE'];
export function ProductView({ p, whatsapp }: { p: Product; whatsapp?: string }) {
  const { lang, t } = useLang(); const cart = useCart();
  const colors = [...new Map(p.variants.map(v => [v.hex + v.color, v])).values()];
  const [pageUrl, setPageUrl] = useState('');
  useEffect(() => { pushRecent(p.slug); }, [p.slug]);
  useEffect(() => setPageUrl(location.href), []); // known only in the browser; computing it during server rendering gave a mismatch
  const [color, setColor] = useState(colors[0]?.color ?? ''), [size, setSize] = useState(''), [img, setImg] = useState(0), [warn, setWarn] = useState(false);
  const vs = p.variants.filter(v => v.color === color).sort((a, b) => { const i = ORDER.indexOf(a.size), j = ORDER.indexOf(b.size); return i >= 0 && j >= 0 ? i - j : i >= 0 ? -1 : j >= 0 ? 1 : a.size.localeCompare(b.size, undefined, { numeric: true }); }); // S-XL first, then numbers (shoes) in numeric order
  const sel = vs.find(v => v.size === size);
  const hex = vs[0]?.hex ?? '#BDBDB8';
  const photo = p.images[img];
  const desc = pick(lang, p.description, p.descriptionAr), fab = pick(lang, p.fabric, p.fabricAr);
  return (<>
    <div className="pdp">
      <div>
        <div className="im"><img src={photo ?? artSrc(p.type, hex)} className={photo ? '' : 'art'} alt={pick(lang, p.name, p.nameAr)} /></div>
        {p.images.length > 1 && <div className="thumbs">{p.images.map((s, i) => <button key={s} onClick={() => setImg(i)} aria-label={`Photo ${i + 1}`}><img src={thumb(s)} alt="" /></button>)}</div>}
      </div>
      <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
        <Link href="/#shop" className="mu">← {t('back')}</Link>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'start' }}><h1 style={{ fontSize: '2.4rem' }}>{pick(lang, p.name, p.nameAr)}</h1><HeartButton slug={p.slug} className="big" /></div>
        <div className="price" style={{ fontSize: '1.3rem' }}><span>{fmt(p.price)}</span>{p.compareAt ? <s>{fmt(p.compareAt)}</s> : null}</div>
        {desc && <p style={{ whiteSpace: 'pre-line' }}>{desc}</p>}
        {fab && <p className="mu">{t('fabric')}: {fab}</p>}
        <div><div className="mu" style={{ marginBottom: 6 }}>{t('colour')}: {pick(lang, color, colors.find(c => c.color === color)?.colorAr ?? '')}</div>
          <div className="row">{colors.map(c => <button key={c.color} className={'sw' + (c.color === color ? ' on' : '')} style={{ background: c.hex }} aria-label={pick(lang, c.color, c.colorAr)} onClick={() => { setColor(c.color); setSize(''); }} />)}</div></div>
        <div><div className="mu" style={{ marginBottom: 6 }}>{t('size')}</div>
          <div className="row">{vs.map(v => <button key={v.id} className={'sz' + (v.size === size ? ' on' : '')} disabled={v.stock === 0} onClick={() => { setSize(v.size); setWarn(false); }}>{v.size === 'ONE' ? '—' : v.size}</button>)}</div>
          {sel && sel.stock > 0 && sel.stock <= 3 && <p style={{ color: 'var(--bad)', fontSize: 13, marginTop: 6 }}>{t('onlyLeft', { n: sel.stock })}</p>}
          {warn && <p role="alert" style={{ color: 'var(--bad)', fontSize: 13, marginTop: 6 }}>{t('pickSize')}</p>}</div>
        <button className="btn" disabled={vs.every(v => v.stock === 0)} onClick={() => (sel ? cart.add(p, sel) : setWarn(true))}>{vs.every(v => v.stock === 0) ? t('soldOut') : t('addToBag')}</button>
        {waLink(whatsapp, '') && <a className="mu" style={{ textDecoration: 'underline' }} target="_blank" rel="noopener noreferrer" href={waLink(whatsapp, t('waProduct', { n: pick(lang, p.name, p.nameAr) }) + (pageUrl ? '\n' + pageUrl : ''))!}>💬 {t('waAsk')}</a>}
      </div>
    </div>
    <RecentlyViewed exclude={p.slug} />
  </>);
}
