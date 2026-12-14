'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/lib/i18n';
import { api, ApiError } from '@/lib/api';
import { savedOrders, saveOrder, forgetOrder } from '@/lib/local';
import type { TrackedOrder } from '@/lib/types';
import { OrderCard } from '@/components/OrderCard';

export default function MyOrders() {
  const { t, err } = useLang();
  const [orders, setOrders] = useState<TrackedOrder[] | null>(null), [number, setNumber] = useState(''), [email, setEmail] = useState(''), [msg, setMsg] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const saved = savedOrders(); if (!saved.length) { setOrders([]); return; }
    try { setOrders(await api<TrackedOrder[]>('/orders/lookup', { body: { orders: saved } })); setMsg(''); } catch (e) { setOrders([]); setMsg(e instanceof TypeError ? t('NETWORK') : err((e as ApiError).code)); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(''); setOk('');
    try { const o = await api<TrackedOrder>('/orders/track', { body: { number, email } }); saveOrder({ number: o.number, email: email.trim().toLowerCase() }); setNumber(''); setEmail(''); setOk(t('orderAdded')); await load(); }
    catch (x) { setMsg(x instanceof ApiError && x.status === 404 ? t('notFound') : err((x as ApiError).code ?? 'NETWORK')); }
    setBusy(false);
  };
  return (
    <section className="sec" style={{ maxWidth: 820 }}>
      <h1 style={{ fontSize: '2.2rem', marginBottom: 6 }}>{t('myOrders')}</h1><p className="mu" style={{ marginBottom: 20, fontSize: 13 }}>{t('myOrdersNote')}</p>
      {orders === null ? <p className="mu">{t('loading')}</p> : orders.length === 0 ? <p className="mu">{t('myOrdersEmpty')}</p> : orders.map((o, i) => <OrderCard key={o.number} o={o} email={savedOrders().find(x => x.number === o.number)?.email} onChanged={() => load()} open={i === 0} onRemove={() => { forgetOrder(o.number); load(); }} />)}
      <h2 style={{ fontSize: '1.3rem', margin: '28px 0 10px' }}>{t('addOrder')}</h2>
      <form className="form" onSubmit={add}>
        <label>{t('orderNumber')}<input required value={number} onChange={e => setNumber(e.target.value)} autoCapitalize="characters" dir="ltr" /></label>
        <label>{t('email')}<input required type="email" value={email} onChange={e => setEmail(e.target.value)} dir="ltr" /></label>
        {msg && <p className="msg bad" role="alert">{msg}</p>}{ok && <p className="msg ok">{ok}</p>}
        <button className="btn" disabled={busy}>{t('addOrder')}</button>
      </form>
      <p style={{ marginTop: 16 }}><Link href="/track" style={{ textDecoration: 'underline' }}>{t('track')}</Link></p>
    </section>
  );
}
