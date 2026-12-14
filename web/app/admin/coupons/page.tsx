'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { aerr } from '@/lib/adminText';
import { fmt, toCents, fromCents } from '@/lib/money';
type Coupon = { id: string; code: string; kind: 'PERCENT' | 'FIXED'; value: number; minSubtotal: number; maxUses: number | null; used: number; active: boolean; endsAt: string | null };
export default function Coupons() {
  const [list, setList] = useState<Coupon[]>([]), [msg, setMsg] = useState('');
  const [f, setF] = useState({ code: '', kind: 'PERCENT', value: '10', min: '0', maxUses: '', endsAt: '' });
  const load = () => api<Coupon[]>('/admin/coupons').then(setList).catch(e => setMsg(aerr(e)));
  useEffect(() => { load(); }, []);
  const add = async (e: React.FormEvent) => { e.preventDefault(); setMsg('');
    try { await api('/admin/coupons', { body: { code: f.code.toUpperCase(), kind: f.kind, value: f.kind === 'PERCENT' ? parseInt(f.value) : toCents(f.value), minSubtotal: toCents(f.min), maxUses: f.maxUses ? parseInt(f.maxUses) : null, endsAt: f.endsAt ? new Date(f.endsAt).toISOString() : null, active: true } }); setF({ ...f, code: '' }); load(); } catch (x) { setMsg(aerr(x)); } };
  const toggle = async (c: Coupon) => { try { await api(`/admin/coupons/${c.id}`, { method: 'PUT', body: { code: c.code, kind: c.kind, value: c.value, minSubtotal: c.minSubtotal, maxUses: c.maxUses, endsAt: c.endsAt, active: !c.active } }); load(); } catch (x) { setMsg(aerr(x)); } };
  const del = async (c: Coupon) => { if (confirm(`حذف ${c.code}؟`)) try { await api(`/admin/coupons/${c.id}`, { method: 'DELETE' }); load(); } catch (x) { setMsg(aerr(x)); } };
  return (<>
    <h1 className="serif">الكوبونات</h1>
    <form className="row" style={{ margin: '16px 0', alignItems: 'end' }} onSubmit={add}>
      <label>الكود<input required pattern="[A-Za-z0-9_-]{3,30}" value={f.code} onChange={e => setF({ ...f, code: e.target.value })} dir="ltr" style={{ width: 130 }} /></label>
      <label>النوع<select value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}><option value="PERCENT">نسبة %</option><option value="FIXED">مبلغ ثابت</option></select></label>
      <label>القيمة<input required inputMode="decimal" value={f.value} onChange={e => setF({ ...f, value: e.target.value })} style={{ width: 80 }} dir="ltr" /></label>
      <label>حد أدنى للطلب<input inputMode="decimal" value={f.min} onChange={e => setF({ ...f, min: e.target.value })} style={{ width: 90 }} dir="ltr" /></label>
      <label>أقصى استخدام<input type="number" min={1} value={f.maxUses} onChange={e => setF({ ...f, maxUses: e.target.value })} style={{ width: 90 }} /></label>
      <label>ينتهي<input type="date" value={f.endsAt} onChange={e => setF({ ...f, endsAt: e.target.value })} dir="ltr" /></label>
      <button className="btn">إضافة</button></form>
    {msg && <p className="msg bad" role="alert">{msg}</p>}
    <div className="tbl"><table><thead><tr><th>الكود</th><th>الخصم</th><th>الحد الأدنى</th><th>الاستخدام</th><th>الحالة</th><th></th></tr></thead><tbody>
      {list.map(c => <tr key={c.id}><td dir="ltr" style={{ textAlign: 'end' }}><b>{c.code}</b></td><td>{c.kind === 'PERCENT' ? c.value + '%' : fmt(c.value)}</td><td>{c.minSubtotal ? fmt(c.minSubtotal) : '—'}</td><td>{c.used}{c.maxUses ? ` / ${c.maxUses}` : ''}</td><td><span className="stat">{c.active ? 'فعّال' : 'موقوف'}</span></td>
        <td className="row"><button className="btn o sm" onClick={() => toggle(c)}>{c.active ? 'إيقاف' : 'تفعيل'}</button><button className="btn bad sm" onClick={() => del(c)}>حذف</button></td></tr>)}
      {!list.length && <tr><td colSpan={6} className="mu">لا توجد كوبونات</td></tr>}</tbody></table></div>
  </>);
}
