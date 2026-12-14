'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { aerr, dt, STATUS_AR } from '@/lib/adminText';
import { fmt } from '@/lib/money';
type Order = { id: string; number: string; status: string; name: string; email: string; phone: string | null; address: string; city: string; zone: string; total: number; couponCode: string | null; createdAt: string; items: { id: string; name: string; size: string; color: string; qty: number }[] };
export default function Orders() {
  const [list, setList] = useState<Order[]>([]), [status, setStatus] = useState(''), [q, setQ] = useState(''), [ready, setReady] = useState(false), [page, setPage] = useState(1), [msg, setMsg] = useState(''), [more, setMore] = useState(false);
  const load = async (p = 1, reset = true) => { try { const r = await api<Order[]>(`/admin/orders?page=${p}${status ? '&status=' + status : ''}${q.trim() ? '&q=' + encodeURIComponent(q.trim()) : ''}`); setList(l => (reset ? r : [...l, ...r])); setMore(r.length === 50); setPage(p); setMsg(''); } catch (e) { setMsg(aerr(e)); } };
  useEffect(() => { setQ(new URLSearchParams(location.search).get('q') ?? ''); setReady(true); }, []);
  useEffect(() => { if (!ready) return; const id = setTimeout(() => load(1), 250); return () => clearTimeout(id); }, [status, q, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const [notes, setNotes] = useState<Record<string, string>>({});
  const change = async (o: Order, s: string) => {
    if ((s === 'CANCELLED' || s === 'RETURNED') && !confirm('إلغاء/إرجاع الطلب بيرجّع القطع للمخزون ولا يمكن التراجع. متأكد؟')) return;
    try { await api(`/admin/orders/${o.id}/status`, { method: 'PATCH', body: { status: s, from: o.status, note: notes[o.id]?.trim() || '' } }); setNotes(n => ({ ...n, [o.id]: '' })); load(1); } catch (e) { setMsg(aerr(e)); load(1); }
  };
  return (<>
    <div className="row" style={{ justifyContent: 'space-between' }}><h1 className="serif">الطلبات</h1><span className="row"><input style={{ width: 220 }} placeholder="بحث: رقم، إيميل، اسم، هاتف" value={q} onChange={e => setQ(e.target.value)} aria-label="بحث" /><select style={{ width: 'auto' }} value={status} onChange={e => setStatus(e.target.value)} aria-label="فلتر الحالة"><option value="">كل الحالات</option>{Object.entries(STATUS_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></span></div>
    <div className="row" style={{ gap: 8, margin: '12px 0', flexWrap: 'wrap' }} role="tablist" aria-label="تصفية الطلبات">{[['', 'الكل'], ['PENDING', 'جديد'], ['CONFIRMED', 'مؤكد'], ['PROCESSING', 'قيد التجهيز'], ['SHIPPED', 'تم الشحن']].map(([k, v]) => <button key={k} role="tab" aria-selected={status === k} className={'chip' + (status === k ? ' on' : '')} onClick={() => setStatus(k)}>{v}</button>)}</div>
    {msg && <p className="msg bad" role="alert">{msg}</p>}
    <div className="tbl"><table><thead><tr><th>الطلب</th><th>الزبون</th><th>القطع</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>
      {list.map(o => { const closed = o.status === 'CANCELLED' || o.status === 'RETURNED'; return <tr key={o.id}>
        <td><Link href={`/admin/orders/${o.id}`} style={{ textDecoration: 'underline' }}><b dir="ltr">{o.number}</b></Link><div className="mu">{dt(o.createdAt)}</div><div className="row" style={{ marginTop: 6, gap: 6 }}><Link className="btn o sm" href={`/admin/orders/${o.id}`}>فتح الطلب</Link><Link className="btn o sm" href={`/admin/orders/${o.id}/label`}>🏷 باركود</Link></div></td>
        <td>{o.name}<div className="mu" dir="ltr" style={{ textAlign: 'end' }}>{o.phone}<br />{o.email}</div><div className="mu">{o.zone ? o.zone + ' · ' : ''}{o.city} · {o.address}</div></td>
        <td>{o.items.map(i => <div key={i.id}>{i.name} · {i.color} · {i.size} × {i.qty}</div>)}{o.couponCode && <div className="mu">كوبون: {o.couponCode}</div>}</td>
        <td>{fmt(o.total)}<div className="mu">دفع عند الاستلام</div></td>
        <td><input placeholder="ملاحظة للزبون (مثلاً: مع شركة التوصيل)" maxLength={200} value={notes[o.id] ?? ''} onChange={e => setNotes(n => ({ ...n, [o.id]: e.target.value }))} disabled={closed} style={{ marginBottom: 6, minWidth: 190 }} aria-label="ملاحظة للزبون" />{(notes[o.id] ?? '').trim() && !closed && <button className="btn o sm" style={{ margin: '0 0 6px 6px' }} onClick={() => change(o, o.status)}>حفظ الملاحظة</button>}<select value={o.status} disabled={closed} onChange={e => change(o, e.target.value)} aria-label="حالة الطلب">{Object.entries(STATUS_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td></tr>; })}
      {!list.length && <tr><td colSpan={5} className="mu">لا توجد طلبات</td></tr>}</tbody></table></div>
    {more && <button className="btn o" style={{ marginTop: 16 }} onClick={() => load(page + 1, false)}>عرض المزيد</button>}
  </>);
}
