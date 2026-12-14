'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { aerr, dt, STATUS_AR } from '@/lib/adminText';
import { fmt } from '@/lib/money';
import { thumb } from '@/lib/art';

type CV = { id: string; size: string; color: string; colorAr: string; hex: string; stock: number; sku: string };
type CP = { id: string; name: string; nameAr: string; price: number; images: string[]; variants: CV[] };
type Ln = { variantId: string; qty: number };

type Item = { variantId: string; id: string; name: string; nameAr: string; size: string; color: string; colorAr: string; hex: string; qty: number; unitPrice: number; sku: string; image: string | null; gone: boolean };
export type FullOrder = { editable?: boolean; version: number; id: string; number: string; status: string; name: string; email: string; phone: string | null; address: string; city: string; zone: string; payMethod: string; subtotal: number; discount: number; shipping: number; total: number; couponCode: string | null; createdAt: string; items: Item[]; events: { id: string; status: string; note: string; createdAt: string }[] };

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const [o, setO] = useState<FullOrder | null>(null), [msg, setMsg] = useState(''), [note, setNote] = useState(''), [picked, setPicked] = useState<Record<string, boolean>>({});
  const [ed, setEd] = useState<{ lines: Ln[]; name: string; phone: string; address: string; city: string } | null>(null), [cat, setCat] = useState<CP[]>([]), [busy, setBusy] = useState(false), [addP, setAddP] = useState('');
  const load = () => api<FullOrder>(`/admin/orders/${id}`).then(setO).catch(e => setMsg(aerr(e)));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = async (s: string) => {
    if ((s === 'CANCELLED' || s === 'RETURNED') && !confirm('إلغاء/إرجاع الطلب بيرجّع القطع للمخزون ولا يمكن التراجع. متأكد؟')) return;
    try { await api(`/admin/orders/${id}/status`, { method: 'PATCH', body: { status: s, from: o?.status, note: note.trim() } }); setNote(''); load(); } catch (e) { setMsg(aerr(e)); load(); }
  };
  const startEdit = async () => {
    if (!o) return; setMsg('');
    try { setCat(await api<CP[]>('/admin/catalog')); } catch (e) { setMsg(aerr(e)); return; }
    setEd({ lines: o.items.map(i => ({ variantId: i.variantId, qty: i.qty })), name: o.name, phone: o.phone ?? '', address: o.address, city: o.city });
  };
  const saveEdit = async () => {
    if (!ed) return; setBusy(true); setMsg('');
    try { await api(`/admin/orders/${id}/edit`, { method: 'PUT', body: { version: o?.version, items: ed.lines, name: ed.name, phone: ed.phone, address: ed.address, city: ed.city } }); setEd(null); await load(); } catch (e) { setMsg(aerr(e)); setEd(null); await load(); }
    setBusy(false);
  };
  if (!o) return <>{msg ? <p className="msg bad" role="alert">{msg}</p> : <p className="mu">…</p>}<Link href="/admin/orders" className="mu">← الطلبات</Link></>;
  const closed = o.status === 'CANCELLED' || o.status === 'RETURNED';
  const pieces = o.items.reduce((a, i) => a + i.qty, 0), done = o.items.filter(i => picked[i.id]).length;
  return (<>
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <span><Link href="/admin/orders" className="mu">← الطلبات</Link><h1 className="serif" dir="ltr" style={{ textAlign: 'start' }}>{o.number}</h1><span className="mu">{dt(o.createdAt)}</span></span>
      <span className="row"><span className="stat">{STATUS_AR[o.status]}</span><Link className="btn" href={`/admin/orders/${o.id}/label`}>🏷 طباعة الباركود</Link></span>
    </div>
    {msg && <p className="msg bad" role="alert" style={{ margin: '10px 0' }}>{msg}</p>}

    {o.editable && !ed && <div className="msg" style={{ margin: '14px 0' }}>الطلب لسا "جديد": بتقدري تعدّلي القطع والمقاسات والألوان والكميات وبيانات التوصيل بعد ما تتواصلي مع الزبون. <button className="btn sm" style={{ marginInlineStart: 8 }} onClick={startEdit}>✏️ تعديل الطلب</button></div>}
    {!o.editable && !closed && <p className="mu" style={{ margin: '10px 0' }}>الطلب مؤكد: ما بينعدّل (التعديل متاح بس وهو "جديد").</p>}
    {ed && <EditPanel o={o} ed={ed} setEd={setEd} cat={cat} addP={addP} setAddP={setAddP} busy={busy} onSave={saveEdit} />}

    <h3 style={{ marginTop: 22 }}>القطع للتجهيز ({pieces} قطعة · تم تجهيز {done}/{o.items.length})</h3>
    <div className="tbl"><table><thead><tr><th>✓</th><th>الصورة</th><th>المنتج</th><th>اللون</th><th>المقاس</th><th>الكمية</th><th>SKU</th><th>السعر</th></tr></thead><tbody>
      {o.items.map(i => <tr key={i.id} style={picked[i.id] ? { opacity: .5 } : undefined}>
        <td><input type="checkbox" style={{ width: 22, height: 22 }} checked={!!picked[i.id]} onChange={e => setPicked(p => ({ ...p, [i.id]: e.target.checked }))} aria-label="تم تجهيزها" /></td>
        <td>{i.image ? <img src={thumb(i.image)} alt="" style={{ width: 56, height: 70, objectFit: 'cover', border: '1px solid var(--ln)' }} /> : <span className="mu">—</span>}</td>
        <td>{i.nameAr || i.name}<div className="mu" dir="ltr" style={{ textAlign: 'end' }}>{i.name}</div>{i.gone && <div style={{ color: 'var(--bad)', fontSize: 12 }}>المنتج انحذف من المتجر</div>}</td>
        <td><span className="row" style={{ gap: 6 }}><span style={{ width: 16, height: 16, background: i.hex, border: '1px solid var(--ln)', display: 'inline-block' }} />{i.colorAr || i.color}</span></td>
        <td><b dir="ltr" style={{ fontSize: '1.15rem' }}>{i.size === 'ONE' ? '—' : i.size}</b></td>
        <td><b style={{ fontSize: '1.15rem' }}>× {i.qty}</b></td>
        <td dir="ltr" style={{ textAlign: 'end' }}>{i.sku || '—'}</td><td>{fmt(i.unitPrice * i.qty)}<div className="mu">{fmt(i.unitPrice)} للقطعة</div></td></tr>)}
    </tbody></table></div>

    <div className="two" style={{ marginTop: 22, alignItems: 'start' }}>
      <div className="ocard"><h3>الزبون والتوصيل</h3>
        <p style={{ marginTop: 8 }}><b>{o.name}</b></p><p dir="ltr" style={{ textAlign: 'end' }}>{o.phone}</p><p dir="ltr" style={{ textAlign: 'end' }} className="mu">{o.email}</p>
        <p style={{ marginTop: 8 }}>{o.zone ? o.zone + ' · ' : ''}{o.city}</p><p>{o.address}</p></div>
      <div className="ocard"><h3>الحساب</h3><div className="sum">
        <div><span>المجموع الفرعي</span><span>{fmt(o.subtotal)}</span></div>
        {o.discount > 0 && <div><span>الخصم{o.couponCode ? ` (${o.couponCode})` : ''}</span><span>−{fmt(o.discount)}</span></div>}
        <div><span>الشحن</span><span>{o.shipping ? fmt(o.shipping) : 'مجاني'}</span></div>
        <div className="t"><span>المطلوب من الزبون (دفع عند الاستلام)</span><span>{fmt(o.total)}</span></div></div></div>
    </div>

    <div className="ocard"><h3>الحالة</h3>
      <div className="row" style={{ marginTop: 10 }}>
        <input placeholder="ملاحظة للزبون (مثلاً: مع شركة التوصيل)" maxLength={200} value={note} onChange={e => setNote(e.target.value)} disabled={closed} style={{ flex: 1, minWidth: 220 }} aria-label="ملاحظة للزبون" />
        {note.trim() && !closed && <button className="btn o sm" onClick={() => change(o.status)}>حفظ الملاحظة</button>}
        <select style={{ width: 'auto' }} value={o.status} disabled={closed} onChange={e => change(e.target.value)} aria-label="حالة الطلب">{Object.entries(STATUS_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <ul className="otl" style={{ marginTop: 14 }}>{o.events.map((e, k) => <li key={e.id} className={k === o.events.length - 1 ? 'last' : ''}>{STATUS_AR[e.status]}{e.note ? ` · ${e.note}` : ''}<div className="mu" style={{ fontSize: 12 }}>{dt(e.createdAt)}</div></li>)}</ul></div>
  </>);
}

type Ed = { lines: Ln[]; name: string; phone: string; address: string; city: string };
function EditPanel({ o, ed, setEd, cat, addP, setAddP, busy, onSave }: { o: FullOrder; ed: Ed; setEd: (e: Ed | null) => void; cat: CP[]; addP: string; setAddP: (s: string) => void; busy: boolean; onSave: () => void }) {
  const vmap = new Map<string, { p: CP; v: CV }>(); for (const p of cat) for (const v of p.variants) vmap.set(v.id, { p, v });
  const was = new Map<string, number>(); for (const i of o.items) was.set(i.variantId, (was.get(i.variantId) || 0) + i.qty);
  const avail = (v: CV) => v.stock + (was.get(v.id) || 0); // what this order may hold of that variant
  const setL = (k: number, f: (l: Ln) => Ln) => setEd({ ...ed, lines: ed.lines.map((l, i) => (i === k ? f(l) : l)) });
  const pick = (k: number, id: string) => setL(k, l => ({ variantId: id, qty: Math.max(1, Math.min(l.qty, avail(vmap.get(id)!.v), 10)) }));
  const oi = (id: string) => o.items.find(i => i.variantId === id);
  const total = ed.lines.reduce((a, l) => a + (vmap.get(l.variantId)?.p.price ?? oi(l.variantId)?.unitPrice ?? 0) * l.qty, 0);
  const field = (k: 'name' | 'phone' | 'address' | 'city', label: string, ltr = false) => <label>{label}<input value={ed[k]} onChange={e => setEd({ ...ed, [k]: e.target.value })} dir={ltr ? 'ltr' : undefined} /></label>;
  return (<div className="ocard" style={{ border: '2px solid var(--ink)', margin: '14px 0' }}>
    <h3>تعديل الطلب (المخزون بينتعدل لحاله)</h3>
    <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
      {ed.lines.map((l, k) => { const x = vmap.get(l.variantId), old = oi(l.variantId); const colors = x ? [...new Map(x.p.variants.map(v => [v.color, v])).values()] : [];
        return (<div key={k} style={{ border: '1px solid var(--ln)', padding: 10 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><span className="row">{(x?.p.images[0] ?? old?.image) && <img src={thumb((x?.p.images[0] ?? old?.image)!)} alt="" style={{ width: 44, height: 56, objectFit: 'cover' }} />}<b>{x ? x.p.nameAr || x.p.name : old?.nameAr || old?.name}</b></span>
            <button type="button" className="btn bad sm" onClick={() => setEd({ ...ed, lines: ed.lines.filter((_, i) => i !== k) })}>حذف القطعة</button></div>
          {x ? <div className="row" style={{ marginTop: 8, alignItems: 'end' }}>
            <label>اللون<select value={x.v.color} onChange={e => { const same = x.p.variants.filter(v => v.color === e.target.value); pick(k, (same.find(v => v.size === x.v.size && avail(v) > 0) ?? same.find(v => avail(v) > 0) ?? same[0]).id); }}>{colors.map(c => <option key={c.color} value={c.color}>{c.colorAr || c.color}</option>)}</select></label>
            <label>المقاس<select value={x.v.id} onChange={e => pick(k, e.target.value)}>{x.p.variants.filter(v => v.color === x.v.color).map(v => <option key={v.id} value={v.id} disabled={avail(v) < 1}>{v.size === 'ONE' ? '—' : v.size} (المتوفر {avail(v)})</option>)}</select></label>
            <label>الكمية<input type="number" min={1} max={Math.min(10, avail(x.v))} value={l.qty} onChange={e => setL(k, v => ({ ...v, qty: Math.max(1, Math.min(10, Number(e.target.value) || 1)) }))} style={{ width: 80 }} /></label>
            <span className="mu">{fmt(x.p.price)} للقطعة{old && old.unitPrice !== x.p.price ? ` (السعر بالطلب ${fmt(old.unitPrice)})` : ''}</span></div>
            : <p className="mu" style={{ marginTop: 8 }}>هالمنتج ما عاد معروض بالمتجر: ما بينعدّل، بس بتقدري تحذفيه. ({old?.color} / {old?.size} × {l.qty})</p>}
        </div>); })}
      <div className="row"><select value={addP} onChange={e => { const p = cat.find(c => c.id === e.target.value); setAddP(''); const v = p?.variants.find(v => avail(v) > 0 && !ed.lines.some(l => l.variantId === v.id)); if (v) setEd({ ...ed, lines: [...ed.lines, { variantId: v.id, qty: 1 }] }); }} style={{ width: 'auto', minWidth: 220 }} aria-label="إضافة منتج"><option value="">+ إضافة منتج للطلب…</option>{cat.map(p => <option key={p.id} value={p.id}>{p.nameAr || p.name}</option>)}</select></div>
    </div>
    <div className="two" style={{ marginTop: 14 }}>{field('name', 'اسم الزبون')}{field('phone', 'الهاتف', true)}{field('city', 'المدينة')}{field('address', 'العنوان')}</div>
    <p className="mu" style={{ marginTop: 8, fontSize: 13 }}>مجموع القطع قبل الخصم والشحن: {fmt(total)}. الخصم والشحن بينحسبوا من جديد لما تحفظي.</p>
    <div className="row" style={{ marginTop: 10 }}><button className="btn" onClick={onSave} disabled={busy || !ed.lines.length}>{busy ? 'جاري الحفظ…' : 'حفظ التعديلات'}</button><button className="btn o" onClick={() => setEd(null)}>إلغاء</button></div>
  </div>);
}
