'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { aerr, dt } from '@/lib/adminText';
import { fmt } from '@/lib/money';
type C = { email: string; name: string; phone: string; city: string; orders: number; total: number; last: string };
export default function Customers() {
  const [list, setList] = useState<C[] | null>(null), [q, setQ] = useState(''), [msg, setMsg] = useState('');
  useEffect(() => { api<C[]>('/admin/customers').then(setList).catch(e => setMsg(aerr(e))); }, []);
  const shown = (list ?? []).filter(c => (c.name + c.email + c.phone + c.city).toLowerCase().includes(q.toLowerCase()));
  const spent = (list ?? []).reduce((a, c) => a + c.total, 0);
  return (<>
    <h1 className="serif">العملاء</h1>
    <p className="mu" style={{ margin: '6px 0 14px' }}>مجمّعين حسب الإيميل. الطلبات الملغية والمرتجعة ما بتنحسب. {list && `${list.length} عميل · ${fmt(spent)}`}</p>
    <input style={{ maxWidth: 300, marginBottom: 14 }} placeholder="بحث بالاسم أو الإيميل أو الهاتف" value={q} onChange={e => setQ(e.target.value)} aria-label="بحث" />
    {msg && <p className="msg bad" role="alert">{msg}</p>}
    <div className="tbl"><table><thead><tr><th>العميل</th><th>الهاتف</th><th>المدينة</th><th>الطلبات</th><th>إجمالي الشراء</th><th>آخر طلب</th></tr></thead><tbody>
      {shown.map(c => <tr key={c.email}><td>{c.name}<div className="mu" dir="ltr" style={{ textAlign: 'end' }}>{c.email}</div></td><td dir="ltr" style={{ textAlign: 'end' }}>{c.phone || '—'}</td><td>{c.city}</td>
        <td><Link href={`/admin/orders?q=${encodeURIComponent(c.email)}`} style={{ textDecoration: 'underline' }}>{c.orders}</Link></td><td>{fmt(c.total)}</td><td>{dt(c.last)}</td></tr>)}
      {list && !shown.length && <tr><td colSpan={6} className="mu">لا يوجد عملاء</td></tr>}</tbody></table></div>
  </>);
}
