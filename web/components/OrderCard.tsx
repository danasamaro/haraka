'use client';
import { useState } from 'react';
import type { TrackedOrder } from '@/lib/types';
import { EditOrder } from './EditOrder';
import { useLang } from '@/lib/i18n';
import { fmt } from '@/lib/money';

const STEPS = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
export function OrderCard({ o, email, onChanged, onRemove, onSave, open: initial = false }: { o: TrackedOrder; email?: string; onChanged?: (o: TrackedOrder) => void; onRemove?: () => void; onSave?: () => void; open?: boolean }) {
  const { lang, t } = useLang(); const [open, setOpen] = useState(initial), [editing, setEditing] = useState(false), [done, setDone] = useState(false);
  const when = (s: string) => new Date(s).toLocaleString(lang === 'ar' ? 'ar' : 'en', { dateStyle: 'medium', timeStyle: 'short' });
  const idx = STEPS.indexOf(o.status), pieces = o.items.reduce((a, i) => a + i.qty, 0);
  return (
    <article className="ocard">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div><b dir="ltr" style={{ fontSize: '1.1rem' }}>{o.number}</b><div className="mu" style={{ fontSize: 13 }}>{when(o.createdAt)} · {pieces} {t('itemsLbl')}</div></div>
        <div style={{ textAlign: 'end' }}><span className="stat">{t(o.status as any)}</span><div style={{ marginTop: 4 }}>{fmt(o.total)}</div></div>
      </div>
      {idx >= 0 && <div className="row" style={{ gap: 6, margin: '12px 0 4px' }}>{STEPS.map((s, i) => <span key={s} className={'chip' + (i <= idx ? ' on' : '')}>{t(s as any)}</span>)}</div>}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn o sm" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? t('hideDetails') : t('showDetails')}</button>
        {o.editable && email && <button className="btn sm" onClick={() => { setDone(false); setEditing(true); }}>{t('editOrder')}</button>}
        {onSave && <button className="btn sm" onClick={onSave}>{t('saveToMy')}</button>}
        {onRemove && <button className="mu" style={{ fontSize: 13, textDecoration: 'underline' }} onClick={onRemove}>{t('removeOrder')}</button>}
      </div>
      {done && <p className="msg ok" style={{ marginTop: 8 }}>{t('orderUpdated')}</p>}
      {editing && email && <EditOrder number={o.number} email={email} onClose={() => setEditing(false)} onDone={n => { setEditing(false); setDone(true); onChanged?.(n); }} />}
      {open && <div style={{ marginTop: 14 }}>
        <h3 style={{ fontSize: '1rem' }}>{t('timeline')}</h3>
        <ol className="otl">{o.events.map((e, i) => <li key={i} className={i === o.events.length - 1 ? 'last' : ''}>{t(e.status as any)}<div className="mu" style={{ fontSize: 13, fontWeight: 400 }}>{when(e.createdAt)}{e.note ? ` · ${e.note}` : ''}</div></li>)}</ol>
        <h3 style={{ fontSize: '1rem', marginTop: 12 }}>{t('itemsLbl')}</h3>
        <table><tbody>{o.items.map((i, k) => <tr key={k}><td>{i.name} · {i.color} · {i.size} × {i.qty}</td><td style={{ textAlign: 'end' }}>{fmt(i.unitPrice * i.qty)}</td></tr>)}</tbody></table>
        <div className="sum"><div><span>{t('subtotal')}</span><span>{fmt(o.subtotal)}</span></div>{o.discount > 0 && <div><span>{t('discount')}{o.couponCode ? ` (${o.couponCode})` : ''}</span><span>−{fmt(o.discount)}</span></div>}<div><span>{t('shipping')}</span><span>{o.shipping ? fmt(o.shipping) : t('free')}</span></div><div className="t"><span>{t('total')}</span><span>{fmt(o.total)}</span></div></div>
        <p className="mu" style={{ fontSize: 13 }}>{o.zone ? `${t('areaLbl')}: ${o.zone} · ` : ''}{o.city} · {t('payment')}: {t('cod')}</p>
      </div>}
    </article>
  );
}
