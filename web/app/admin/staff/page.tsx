'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { aerr, dt, ROLE_AR } from '@/lib/adminText';
type U = { id: string; email: string; name: string; role: string; disabled: boolean; totpEnabled: boolean; createdAt: string };
export default function Staff() {
  const [list, setList] = useState<U[]>([]), [msg, setMsg] = useState(''), [f, setF] = useState({ email: '', name: '', role: 'FULFILLMENT', password: '' });
  const load = () => api<U[]>('/admin/staff').then(setList).catch(e => setMsg(aerr(e)));
  useEffect(() => { load(); }, []);
  const add = async (e: React.FormEvent) => { e.preventDefault(); setMsg(''); try { await api('/admin/staff', { body: f }); setF({ email: '', name: '', role: 'FULFILLMENT', password: '' }); load(); } catch (x) { setMsg(aerr(x)); } };
  const patch = async (u: U, body: object) => { setMsg(''); try { await api(`/admin/staff/${u.id}`, { method: 'PATCH', body }); load(); } catch (x) { setMsg(aerr(x)); } };
  return (<>
    <h1 className="serif">الموظفين</h1>
    <form className="row" style={{ margin: '16px 0', alignItems: 'end' }} onSubmit={add}>
      <label>الاسم<input required minLength={2} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      <label>الإيميل<input required type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} dir="ltr" /></label>
      <label>الدور<select value={f.role} onChange={e => setF({ ...f, role: e.target.value })}>{Object.entries(ROLE_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>كلمة سر مؤقتة (12+ حرف)<input required minLength={12} type="password" autoComplete="new-password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} dir="ltr" /></label>
      <button className="btn">إضافة</button></form>
    {msg && <p className="msg bad" role="alert">{msg}</p>}
    <div className="tbl"><table><thead><tr><th>الاسم</th><th>الدور</th><th>2FA</th><th>أُضيف</th><th></th></tr></thead><tbody>
      {list.map(u => <tr key={u.id}><td>{u.name}<div className="mu" dir="ltr" style={{ textAlign: 'end' }}>{u.email}</div></td>
        <td><select value={u.role} onChange={e => patch(u, { role: e.target.value })} aria-label="الدور">{Object.entries(ROLE_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
        <td>{u.totpEnabled ? '✓' : <span style={{ color: 'var(--bad)' }}>غير مفعّل</span>}</td><td>{dt(u.createdAt)}</td>
        <td><button className={'btn sm ' + (u.disabled ? '' : 'bad')} onClick={() => patch(u, { disabled: !u.disabled })}>{u.disabled ? 'تفعيل الحساب' : 'تعطيل الحساب'}</button></td></tr>)}</tbody></table></div>
  </>);
}
