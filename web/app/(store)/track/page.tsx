'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/lib/i18n';
import { api, ApiError } from '@/lib/api';
import { saveOrder } from '@/lib/local';
import type { TrackedOrder } from '@/lib/types';
import { OrderCard } from '@/components/OrderCard';

export default function Track() {
  const { t, err } = useLang();
  const [number, setNumber] = useState(''), [email, setEmail] = useState(''), [o, setO] = useState<TrackedOrder | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [saved, setSaved] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(''); setO(null); setSaved(false);
    try { setO(await api<TrackedOrder>('/orders/track', { body: { number, email } })); }
    catch (x) { setMsg(x instanceof ApiError && x.status === 404 ? t('notFound') : err((x as ApiError).code ?? 'NETWORK')); }
    setBusy(false);
  };
  return (
    <div className="sec" style={{ maxWidth: 720 }}>
      <h1 style={{ fontSize: '2.2rem', marginBottom: 16 }}>{t('trackTitle')}</h1>
      <form className="form" onSubmit={go}>
        <label>{t('orderNumber')}<input required value={number} onChange={e => setNumber(e.target.value)} autoCapitalize="characters" dir="ltr" /></label>
        <label>{t('email')}<input required type="email" value={email} onChange={e => setEmail(e.target.value)} dir="ltr" /></label>
        <button className="btn" disabled={busy}>{t('find')}</button>
      </form>
      {msg && <p className="msg bad" role="alert" style={{ marginTop: 14 }}>{msg}</p>}
      {o && <div style={{ marginTop: 24 }}>
        <OrderCard o={o} email={email.trim().toLowerCase()} onChanged={setO} open onSave={saved ? undefined : () => { saveOrder({ number: o.number, email: email.trim().toLowerCase() }); setSaved(true); }} />
        {saved && <p className="msg ok">{t('orderAdded')} <Link href="/orders" style={{ textDecoration: 'underline' }}>{t('myOrders')}</Link></p>}
      </div>}
    </div>
  );
}
