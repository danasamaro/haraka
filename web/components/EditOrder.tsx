'use client';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { fmt } from '@/lib/money';
import { thumb } from '@/lib/art';
import type { TrackedOrder, Variant } from '@/lib/types';

type Opt = Pick<Variant, 'id' | 'size' | 'color' | 'colorAr' | 'hex' | 'stock'>;
type Line = { variantId: string; qty: number; name: string; unitPrice: number; image: string | null; gone: boolean; options: Opt[]; orig: number; origId: string };

// Customer-side editing of an order that the store has not confirmed yet: same products, other size / colour / quantity, or remove a line.
export function EditOrder({ number, email, onDone, onClose }: { number: string; email: string; onDone: (o: TrackedOrder) => void; onClose: () => void }) {
  const { t, err, lang } = useLang();
  const [version, setVersion] = useState<number | undefined>(), [lines, setLines] = useState<Line[] | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { dlg.current?.showModal(); }, []);
  useEffect(() => {
    api<{ version: number; items: any[] }>('/orders/edit-info', { body: { number, email } })
      .then(r => { setVersion(r.version); setLines(r.items.map(i => ({ ...i, orig: i.qty, origId: i.variantId }))); })
      .catch(e => { setMsg(e instanceof TypeError ? t('NETWORK') : err((e as ApiError).code)); setLines([]); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const upd = (k: number, f: (l: Line) => Line) => setLines(ls => ls && ls.map((l, i) => (i === k ? f(l) : l)));
  const avail = (l: Line, o: Opt) => o.stock + (o.id === l.origId ? l.orig : 0); // what this order may take from that variant
  const cur = (l: Line) => l.options.find(o => o.id === l.variantId);
  const colors = (l: Line) => { const m = new Map<string, Opt>(); for (const o of l.options) if (!m.has(o.color)) m.set(o.color, o); return [...m.values()]; };
  const pickColor = (k: number, color: string) => upd(k, l => { const c = cur(l); const same = l.options.filter(o => o.color === color); const o = same.find(x => x.size === c?.size && avail(l, x) > 0) ?? same.find(x => avail(l, x) > 0) ?? same[0]; return o ? { ...l, variantId: o.id, qty: Math.max(1, Math.min(l.qty, avail(l, o), 10)) } : l; });
  const pickSize = (k: number, id: string) => upd(k, l => { const o = l.options.find(x => x.id === id)!; return { ...l, variantId: id, qty: Math.max(1, Math.min(l.qty, avail(l, o), 10)) }; });
  const save = async () => {
    if (!lines?.length) return; setBusy(true); setMsg('');
    try { const o = await api<TrackedOrder>('/orders/edit', { body: { number, email, version, items: lines.map(l => ({ variantId: l.variantId, qty: l.qty })) } }); onDone(o); }
    catch (e) { setMsg(e instanceof TypeError ? t('NETWORK') : err((e as ApiError).code)); }
    setBusy(false);
  };
  const total = (lines ?? []).reduce((a, l) => a + l.unitPrice * l.qty, 0);
  return (
    <dialog ref={dlg} className="m" onClose={onClose} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="form" style={{ maxWidth: 'none' }}>
        <h2>{t('editOrder')} · <span dir="ltr">{number}</span></h2>
        <p className="mu" style={{ fontSize: 13 }}>{t('editOrderNote')}</p>
        {lines === null && <p className="mu">{t('loading')}</p>}
        {lines?.map((l, k) => { const c = cur(l); return (
          <div key={k} style={{ border: '1px solid var(--ln)', padding: 10, display: 'grid', gap: 8 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="row">{l.image && <img src={thumb(l.image)} alt="" style={{ width: 44, height: 56, objectFit: 'cover' }} />}<b>{l.name}</b></span>
              <button type="button" className="mu" style={{ textDecoration: 'underline' }} onClick={() => setLines(ls => ls && ls.filter((_, i) => i !== k))}>{t('remove')}</button></div>
            {l.gone || !c ? <p className="msg bad">{t('goneItem')}</p> : <div className="row" style={{ alignItems: 'end' }}>
              <label>{t('colorLbl')}<select value={c.color} onChange={e => pickColor(k, e.target.value)}>{colors(l).map(o => <option key={o.color} value={o.color}>{lang === 'ar' ? o.colorAr || o.color : o.color}</option>)}</select></label>
              <label>{t('size')}<select value={c.id} onChange={e => pickSize(k, e.target.value)}>{l.options.filter(o => o.color === c.color).map(o => <option key={o.id} value={o.id} disabled={avail(l, o) < 1}>{o.size === 'ONE' ? '—' : o.size}{avail(l, o) < 1 ? ` (${t('soldOutOpt')})` : ''}</option>)}</select></label>
              <label>{t('qtyLbl')}<select value={l.qty} onChange={e => upd(k, x => ({ ...x, qty: Number(e.target.value) }))}>{Array.from({ length: Math.max(1, Math.min(10, avail(l, c))) }, (_, i) => i + 1).map(n => <option key={n}>{n}</option>)}</select></label>
              <span style={{ marginInlineStart: 'auto' }}>{fmt(l.unitPrice * l.qty)}</span></div>}
          </div>); })}
        {msg && <p className="msg bad" role="alert">{msg}</p>}
        <div className="row"><button className="btn" onClick={save} disabled={busy || !lines?.length || lines.some(l => l.gone)}>{t('saveChanges')} · {fmt(total)}</button><button type="button" className="btn o" onClick={onClose}>{t('closeLbl')}</button></div>
      </div>
    </dialog>
  );
}
