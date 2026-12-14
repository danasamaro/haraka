'use client';
import Link from 'next/link';
import type { Settings } from '@/lib/types';
import { useLang, pick } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { fmt, setMoney } from '@/lib/money';
import { artSrc, thumb } from '@/lib/art';
import { waLink } from '@/lib/whatsapp';
import { useWish } from '@/lib/wishlist';
import { encodeBag } from '@/lib/local';
import { useState } from 'react';
import { Icon } from './Icons';
import { storeName } from '@/lib/theme';

export function discountFor(count: number, subtotal: number) { return count >= 3 ? Math.round(subtotal * 0.1) : 0; }

function CartDrawer({ s, hasZones }: { s: Settings; hasZones: boolean }) {
  const { lang, t } = useLang(); const c = useCart();
  const [shareMsg, setShareMsg] = useState(''), [shareUrl, setShareUrl] = useState('');
  const bagUrl = () => `${location.origin}/cart?c=${encodeBag(c.lines)}`;
  const share = async () => {
    const url = bagUrl(); setShareMsg('');
    try { if (navigator.share) { await navigator.share({ text: t('shareMsg'), url }); return; } await navigator.clipboard.writeText(url); setShareMsg(t('shareCopied')); }
    catch (e) { if ((e as Error).name !== 'AbortError') { setShareUrl(url); } } // clipboard blocked: show the link to copy by hand
  };
  const shareWa = () => window.open(`https://wa.me/?text=${encodeURIComponent(t('shareMsg') + '\n' + bagUrl())}`, '_blank', 'noopener,noreferrer');
  const disc = discountFor(c.count, c.subtotal), net = c.subtotal - disc;
  const ship = c.lines.length === 0 || hasZones ? 0 : net >= s.freeShipping ? 0 : s.shippingFee; // with delivery areas the fee depends on the area chosen at checkout
  return (<>
    {c.open && <div className="scrim" onClick={() => c.setOpen(false)} />}
    <aside className={'cart' + (c.open ? ' open' : '')} aria-label={t('yourBag')} aria-hidden={!c.open} inert={!c.open}>
      <div className="row" style={{ padding: 16, justifyContent: 'space-between', borderBottom: '1px solid var(--ln)' }}><h2>{t('yourBag')}</h2><button onClick={() => c.setOpen(false)} aria-label="Close">✕</button></div>
      <div style={{ padding: 16, overflow: 'auto', flex: 1 }}>
        {c.lines.length === 0 && <p className="mu">{t('empty')}</p>}
        {c.lines.map(l => (
          <div className="cl" key={l.variantId}>
            <Link className="th" href={`/product/${l.slug}`} onClick={() => c.setOpen(false)} aria-label={pick(lang, l.name, l.nameAr)}><img src={l.image ? thumb(l.image) : artSrc(l.type, l.hex)} className={l.image ? '' : 'art'} alt="" /></Link>
            <div><Link href={`/product/${l.slug}`} onClick={() => c.setOpen(false)} style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>{pick(lang, l.name, l.nameAr)}</Link><div className="mu" style={{ fontSize: 13 }}>{pick(lang, l.color, l.colorAr)} · {l.size}</div>
              <div className="qty" style={{ marginTop: 6 }}><button onClick={() => c.setQty(l.variantId, l.qty - 1)} aria-label="-">−</button><span>{l.qty}</span><button onClick={() => c.setQty(l.variantId, l.qty + 1)} aria-label="+">+</button></div></div>
            <div style={{ textAlign: 'end' }}>{fmt(l.price * l.qty)}<br /><button className="mu" style={{ fontSize: 12 }} onClick={() => c.remove(l.variantId)}>{t('remove')}</button></div>
          </div>))}
      </div>
      {c.lines.length > 0 && <div style={{ padding: 16, borderTop: '1px solid var(--ln)' }}>
        <p className="mu" style={{ fontSize: 13 }}>{t('mix3')}</p>
        <div className="sum"><div><span>{t('subtotal')}</span><span>{fmt(c.subtotal)}</span></div>{disc > 0 && <div><span>{t('discount')}</span><span>−{fmt(disc)}</span></div>}
          <div><span>{t('shipping')}</span><span>{hasZones ? t('atCheckout') : ship ? fmt(ship) : t('free')}</span></div><div className="t"><span>{t('total')}</span><span>{fmt(net + ship)}</span></div></div>
        <Link className="btn" style={{ display: 'block' }} href="/checkout" onClick={() => c.setOpen(false)}>{t('checkout')}</Link>
        <div className="sharebar"><button className="btn o sm" onClick={share}>🔗 {t('shareCart')}</button><button className="btn o sm" onClick={shareWa}>💬 {t('shareWa')}</button></div>
        {shareMsg && <p className="msg ok" style={{ marginTop: 8 }} role="status">{shareMsg}</p>}{shareUrl && <input readOnly value={shareUrl} onFocus={e => e.target.select()} dir="ltr" style={{ marginTop: 8 }} aria-label={t('shareCart')} />}
      </div>}
    </aside>
  </>);
}

export function StoreShell({ settings, hasZones, children }: { settings: Settings; hasZones: boolean; children: React.ReactNode }) {
  setMoney(settings.currency, settings.currencyAfter); // set before any child renders a price
  const { lang, t, setLang } = useLang(); const c = useCart(); const wish = useWish(); const brand = storeName(settings, lang);
  const wa = waLink(settings.whatsapp, t('waHello'));
  const bar = pick(lang, settings.announcement, settings.announcementAr);
  return (<div className="st">
    {bar && <div className="bar">{bar}</div>}
    <header className="top">
      <Link href="/" className="logo serif" aria-label={brand}>{brand}</Link>
      <nav aria-label="Main"><Link href="/#shop">{t('shop')}</Link><Link href="/#collections">{t('collections')}</Link><Link href="/orders">{t('myOrders')}</Link><Link href="/track">{t('track')}</Link></nav>
      <div className="tools">
        <button className="chip" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'English' : 'عربي'}</button>
        <Link href="/#shop" className="ib" aria-label={t('search')}><Icon n="search" /></Link>
        <Link href="/wishlist" className="ib" aria-label={t('wishlist')}><Icon n="heart" />{wish.slugs.length > 0 && <i className="bd">{wish.slugs.length}</i>}</Link>
        <button className="ib" onClick={() => c.setOpen(true)} aria-label={`${t('bag')} (${c.count})`}><Icon n="bag" />{c.count > 0 && <i className="bd">{c.count}</i>}</button>
      </div>
    </header>
    <main>{children}</main>
    {wa && <a className="wa" href={wa} target="_blank" rel="noopener noreferrer" aria-label={t('wa')}>💬 {t('wa')}</a>}
    <CartDrawer s={settings} hasZones={hasZones} />
    <footer className="ft">
      <div className="ft-g">
        <div><Link href="/" className="logo serif">{brand}</Link><p style={{ marginTop: 8 }}>{t('footerTag')}</p></div>
        <div><h4>{t('shop')}</h4><Link href="/#shop">{t('shopAll')}</Link><Link href="/#popular">{t('popular')}</Link><Link href="/#collections">{t('collections')}</Link><Link href="/wishlist">{t('wishlist')}</Link></div>
        <div><h4>{t('footerHelp')}</h4><Link href="/orders">{t('myOrders')}</Link><Link href="/track">{t('track')}</Link></div>
        <div><h4>{t('footerContact')}</h4>{wa ? <a href={wa} target="_blank" rel="noopener noreferrer">{t('wa')}</a> : <span>—</span>}</div>
      </div>
      <div className="ft-b">© {new Date().getFullYear()} {brand}</div>
    </footer>
  </div>);
}
