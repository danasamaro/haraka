'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLang, pick } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { api, ApiError } from '@/lib/api';
import { fmt } from '@/lib/money';
import { waLink } from '@/lib/whatsapp';
import { saveOrder } from '@/lib/local';
import type { Product, Settings, Zone } from '@/lib/types';

type Coupon = { code: string; kind: 'PERCENT' | 'FIXED'; value: number };
export default function Checkout() {
  const { lang, t, err } = useLang(); const cart = useCart();
  const [s, setS] = useState<Settings | null>(null), [zones, setZones] = useState<Zone[] | null>(null), [zoneId, setZoneId] = useState(''), [coupon, setCoupon] = useState<Coupon | null>(null), [code, setCode] = useState('');
  const [f, setF] = useState({ email: '', name: '', phone: '', address: '', city: '' }), [msg, setMsg] = useState(''), [cmsg, setCmsg] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState<{ number: string; total: number } | null>(null);
  useEffect(() => { api<Settings>('/settings').then(setS).catch(() => {}); api<Zone[]>('/shipping-zones').then(setZones).catch(() => setZones([])); }, []);
  // Re-check the bag against live prices and stock, so nothing stale reaches the server.
  useEffect(() => {
    (async () => {
      const slugs = [...new Set(cart.lines.map(l => l.slug))]; if (!slugs.length) return;
      const live = new Map<string, Product>();
      await Promise.all(slugs.map(async sl => { try { live.set(sl, await api<Product>('/products/' + sl)); } catch { /* gone */ } }));
      cart.replace(cart.lines.flatMap(l => { const v = live.get(l.slug)?.variants.find(x => x.id === l.variantId); const p = live.get(l.slug); return v && p && v.stock > 0 ? [{ ...l, price: p.price, stock: v.stock, qty: Math.min(l.qty, v.stock) }] : []; }));
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const auto = cart.count >= 3 ? Math.round(cart.subtotal * 0.1) : 0;
  const cdisc = !coupon ? 0 : coupon.kind === 'PERCENT' ? Math.round((cart.subtotal - auto) * coupon.value / 100) : coupon.value;
  const disc = Math.min(auto + cdisc, cart.subtotal), net = cart.subtotal - disc;
  const zone = zones?.find(z => z.id === zoneId);
  const ship = !s || !zones ? 0 : zones.length ? (!zone ? 0 : zone.freeAbove != null && net >= zone.freeAbove ? 0 : zone.fee) : net >= s.freeShipping ? 0 : s.shippingFee;
  const applyCoupon = async () => {
    setCmsg('');
    try { setCoupon(await api<Coupon>('/coupons/validate', { body: { code, subtotal: cart.subtotal } })); } catch (e) { setCoupon(null); setCmsg(err((e as ApiError).code)); }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('');
    try {
      const r = await api<{ number: string; total: number }>('/orders', { body: { ...f, payMethod: 'COD', couponCode: coupon?.code, zoneId: zones?.length ? zoneId : undefined, items: cart.lines.map(l => ({ variantId: l.variantId, qty: l.qty })) } });
      saveOrder({ number: r.number, email: f.email.trim().toLowerCase() }); // so it shows up under "My orders" on this device
      cart.clear(); setDone(r);
    } catch (x) { setMsg(x instanceof TypeError ? t('NETWORK') : err((x as ApiError).code)); }
    setBusy(false);
  };
  if (done) return <div className="sec" style={{ maxWidth: 560 }}><h1 style={{ fontSize: '2.2rem' }}>{t('thanks')}</h1><p style={{ margin: '14px 0' }}>{t('orderNo')}: <b style={{ fontSize: '1.4rem', letterSpacing: 1 }}>{done.number}</b></p><p className="mu">{t('keepNo')}</p><p style={{ margin: '14px 0' }}>{t('total')}: <b>{fmt(done.total)}</b> · {t('cod')}</p><div className="row"><Link className="btn" href="/">{t('continue')}</Link><Link className="btn o" href="/orders">{t('myOrders')}</Link>{waLink(s?.whatsapp, '') && <a className="btn o" target="_blank" rel="noopener noreferrer" href={waLink(s?.whatsapp, t('waOrder', { n: done.number }))!}>💬 {t('waOrderBtn')}</a>}</div></div>;
  if (cart.lines.length === 0) return <div className="sec"><p className="mu">{t('empty')}</p><br /><Link className="btn" href="/">{t('continue')}</Link></div>;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="pdp co">
      <form className="form" onSubmit={submit}>
        <h1 style={{ fontSize: '2rem' }}>{t('details')}</h1>
        <h3 className="fh">{t('yourContact')}</h3>
        <label>{t('email')}<input required type="email" autoComplete="email" value={f.email} onChange={set('email')} /></label>
        <label>{t('name')}<input required minLength={2} autoComplete="name" value={f.name} onChange={set('name')} /></label>
        <label>{t('phone')}<input required minLength={7} type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} /></label>
        <h3 className="fh">{t('deliveryAddress')}</h3>
        {zones && zones.length > 0 && <label>{t('zone')}<select required value={zoneId} onChange={e => setZoneId(e.target.value)}><option value="" disabled>{t('chooseZone')}</option>{zones.map(z => <option key={z.id} value={z.id}>{pick(lang, z.name, z.nameAr)} · {fmt(z.fee)}{z.freeAbove != null ? ` · ${t('freeFrom', { n: fmt(z.freeAbove) })}` : ''}</option>)}</select></label>}
        <label>{t('city')}<input required minLength={2} autoComplete="address-level2" value={f.city} onChange={set('city')} /></label>
        <label>{t('address')}<input required minLength={5} autoComplete="street-address" value={f.address} onChange={set('address')} /></label>
        <div className="msg"><b>{t('cod')}</b><br />{t('codNote')}</div>
        {msg && <p className="msg bad" role="alert">{msg}</p>}
        <button className="btn" disabled={busy || !s || zones === null}>{busy ? t('placing') : t('placeOrder')}</button>
      </form>
      <div>
        {cart.lines.map(l => <div key={l.variantId} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--ln)' }}><span>{pick(lang, l.name, l.nameAr)} · {pick(lang, l.color, l.colorAr)} · {l.size} × {l.qty}</span><span>{fmt(l.price * l.qty)}</span></div>)}
        <div className="row" style={{ margin: '14px 0' }}><input style={{ flex: 1 }} placeholder={t('coupon')} aria-label={t('coupon')} value={code} onChange={e => setCode(e.target.value)} /><button type="button" className="btn o sm" onClick={applyCoupon}>{t('apply')}</button></div>
        {cmsg && <p className="msg bad" role="alert">{cmsg}</p>}{coupon && <p className="msg ok">{coupon.code} ✓</p>}
        <div className="sum"><div><span>{t('subtotal')}</span><span>{fmt(cart.subtotal)}</span></div>{disc > 0 && <div><span>{t('discount')}</span><span>−{fmt(disc)}</span></div>}<div><span>{t('shipping')}</span><span>{zones?.length && !zone ? '—' : ship ? fmt(ship) : t('free')}</span></div><div className="t"><span>{t('total')}</span><span>{fmt(net + ship)}</span></div></div>
        <p className="mu" style={{ fontSize: 13 }}>{t('estimate')}</p>
      </div>
    </div>
  );
}
