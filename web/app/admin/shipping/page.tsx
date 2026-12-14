'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { aerr } from '@/lib/adminText';
import { fmt, toCents, fromCents } from '@/lib/money';
type Z = { id: string; name: string; nameAr: string; fee: number; freeAbove: number | null; active: boolean; sort: number };
type F = { id?: string; name: string; nameAr: string; fee: string; freeAbove: string; sort: string; active: boolean };
const blank: F = { name: '', nameAr: '', fee: '', freeAbove: '', sort: '0', active: true };
export default function Shipping() {
  const [list, setList] = useState<Z[]>([]), [f, setF] = useState<F>(blank), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const load = () => api<Z[]>('/admin/shipping-zones').then(setList).catch(e => setMsg(aerr(e)));
  useEffect(() => { load(); }, []);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('');
    const body = { name: f.name, nameAr: f.nameAr, fee: toCents(f.fee), freeAbove: f.freeAbove.trim() ? toCents(f.freeAbove) : null, sort: parseInt(f.sort) || 0, active: f.active };
    try { await api(f.id ? `/admin/shipping-zones/${f.id}` : '/admin/shipping-zones', { method: f.id ? 'PUT' : 'POST', body }); setF(blank); await load(); } catch (x) { setMsg(aerr(x)); }
    setBusy(false);
  };
  const del = async (z: Z) => { if (confirm(`حذف "${z.nameAr || z.name}"؟ الطلبات القديمة بتحتفظ باسم المنطقة.`)) try { await api(`/admin/shipping-zones/${z.id}`, { method: 'DELETE' }); load(); } catch (x) { setMsg(aerr(x)); } };
  return (<>
    <h1 className="serif">مناطق الشحن</h1>
    <p className="mu" style={{ margin: '8px 0 16px' }}>إذا ضفتي منطقة وحدة أو أكثر، الزبون لازم يختار منطقته بالدفع وبينحسب عليه سعرها. إذا ما في ولا منطقة فعّالة، بيُستخدم سعر الشحن الواحد من صفحة الإعدادات.</p>
    <form className="row" style={{ alignItems: 'end', marginBottom: 20 }} onSubmit={save}>
      <label>الاسم (إنجليزي)<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} dir="ltr" style={{ width: 150 }} /></label>
      <label>الاسم (عربي)<input value={f.nameAr} onChange={e => setF({ ...f, nameAr: e.target.value })} style={{ width: 150 }} /></label>
      <label>سعر الشحن<input required inputMode="decimal" value={f.fee} onChange={e => setF({ ...f, fee: e.target.value })} dir="ltr" style={{ width: 90 }} /></label>
      <label>مجاني فوق (اختياري)<input inputMode="decimal" value={f.freeAbove} onChange={e => setF({ ...f, freeAbove: e.target.value })} dir="ltr" style={{ width: 110 }} /></label>
      <label>الترتيب<input type="number" min={0} value={f.sort} onChange={e => setF({ ...f, sort: e.target.value })} style={{ width: 70 }} /></label>
      <label className="row" style={{ flexDirection: 'row' }}><input type="checkbox" style={{ width: 'auto' }} checked={f.active} onChange={e => setF({ ...f, active: e.target.checked })} /> فعّالة</label>
      <button className="btn" disabled={busy}>{f.id ? 'حفظ التعديل' : 'إضافة'}</button>{f.id && <button type="button" className="btn o" onClick={() => setF(blank)}>إلغاء</button>}
    </form>
    {msg && <p className="msg bad" role="alert">{msg}</p>}
    <div className="tbl"><table><thead><tr><th>المنطقة</th><th>السعر</th><th>مجاني فوق</th><th>الحالة</th><th></th></tr></thead><tbody>
      {list.map(z => <tr key={z.id}><td>{z.nameAr || z.name}<div className="mu" dir="ltr" style={{ textAlign: 'end' }}>{z.name}</div></td><td>{fmt(z.fee)}</td><td>{z.freeAbove != null ? fmt(z.freeAbove) : 'أبداً'}</td><td><span className="stat">{z.active ? 'فعّالة' : 'موقوفة'}</span></td>
        <td className="row"><button className="btn o sm" onClick={() => setF({ id: z.id, name: z.name, nameAr: z.nameAr, fee: fromCents(z.fee), freeAbove: z.freeAbove != null ? fromCents(z.freeAbove) : '', sort: String(z.sort), active: z.active })}>تعديل</button><button className="btn bad sm" onClick={() => del(z)}>حذف</button></td></tr>)}
      {!list.length && <tr><td colSpan={5} className="mu">ما في مناطق: بيُستخدم سعر الشحن الواحد</td></tr>}</tbody></table></div>
  </>);
}
