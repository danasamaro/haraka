'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { aerr } from '@/lib/adminText';
import type { ColorPreset } from '@/lib/types';

export default function Colors() {
  const [list, setList] = useState<ColorPreset[]>([]), [msg, setMsg] = useState('');
  const [n, setN] = useState({ name: '', nameAr: '', hex: '#7a2e3a' }), [edit, setEdit] = useState<ColorPreset | null>(null);
  const load = () => api<ColorPreset[]>('/admin/colors').then(setList).catch(e => setMsg(aerr(e)));
  useEffect(() => { load(); }, []);
  const add = async (e: React.FormEvent) => { e.preventDefault(); setMsg(''); try { await api('/admin/colors', { body: { name: n.name.trim() || n.nameAr.trim(), nameAr: n.nameAr.trim() || n.name.trim(), hex: n.hex } }); setN({ name: '', nameAr: '', hex: n.hex }); load(); } catch (x) { setMsg(aerr(x)); } };
  const saveEdit = async () => { if (!edit) return; try { await api(`/admin/colors/${edit.id}`, { method: 'PUT', body: { name: edit.name, nameAr: edit.nameAr, hex: edit.hex } }); setEdit(null); load(); } catch (x) { setMsg(aerr(x)); } };
  const del = async (c: ColorPreset) => { if (!confirm(`حذف اللون "${c.nameAr || c.name}" من القائمة؟ المنتجات اللي فيه ما بتتأثر.`)) return; try { await api(`/admin/colors/${c.id}`, { method: 'DELETE' }); load(); } catch (x) { setMsg(aerr(x)); } };
  return (<>
    <h1 className="serif">الألوان</h1>
    <p className="mu" style={{ margin: '8px 0 14px' }}>اكتب اللون مرة وحدة هون (أو من شاشة المنتج مباشرة)، وبعدين بتضغط عليه بس لما تضيف أي منتج. يكفي تكتب اسم واحد (عربي أو إنجليزي)، والثاني بينسخ منه.</p>
    {msg && <p className="msg bad" role="alert">{msg}</p>}
    <form className="row" onSubmit={add} style={{ margin: '12px 0 20px', alignItems: 'end' }}>
      <label>عربي<input value={n.nameAr} onChange={e => setN({ ...n, nameAr: e.target.value })} style={{ width: 150 }} /></label>
      <label>English<input value={n.name} onChange={e => setN({ ...n, name: e.target.value })} dir="ltr" style={{ width: 150 }} /></label>
      <label>الدرجة<input type="color" value={n.hex} onChange={e => setN({ ...n, hex: e.target.value })} style={{ padding: 2, width: 56 }} /></label>
      <button className="btn" disabled={!n.name.trim() && !n.nameAr.trim()}>+ إضافة لون</button>
    </form>
    <div className="tbl"><table><thead><tr><th>اللون</th><th>عربي</th><th>English</th><th></th></tr></thead><tbody>
      {list.map(c => edit?.id === c.id
        ? <tr key={c.id}><td><input type="color" value={edit.hex} onChange={e => setEdit({ ...edit, hex: e.target.value })} style={{ padding: 2, width: 56 }} /></td><td><input value={edit.nameAr} onChange={e => setEdit({ ...edit, nameAr: e.target.value })} /></td><td><input value={edit.name} dir="ltr" onChange={e => setEdit({ ...edit, name: e.target.value })} /></td><td className="row"><button className="btn sm" onClick={saveEdit}>حفظ</button><button className="btn o sm" onClick={() => setEdit(null)}>إلغاء</button></td></tr>
        : <tr key={c.id}><td><span className="sw" style={{ background: c.hex, width: 26, height: 26, display: 'inline-block' }} /></td><td>{c.nameAr}</td><td dir="ltr" style={{ textAlign: 'end' }}>{c.name}</td><td className="row"><button className="btn o sm" onClick={() => setEdit(c)}>تعديل</button><button className="btn bad sm" onClick={() => del(c)}>حذف</button></td></tr>)}
      {!list.length && <tr><td colSpan={4} className="mu">لا توجد ألوان</td></tr>}</tbody></table></div>
  </>);
}
