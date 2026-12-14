'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { aerr, dt } from '@/lib/adminText';
type L = { id: string; actor: string; action: string; entity: string; detail: string; createdAt: string };
export default function Audit() {
  const [list, setList] = useState<L[]>([]), [msg, setMsg] = useState('');
  useEffect(() => { api<L[]>('/admin/audit').then(setList).catch(e => setMsg(aerr(e))); }, []);
  return (<><h1 className="serif">السجل</h1>{msg && <p className="msg bad">{msg}</p>}
    <div className="tbl"><table><thead><tr><th>الوقت</th><th>المستخدم</th><th>الإجراء</th><th>التفاصيل</th></tr></thead><tbody>{list.map(l => <tr key={l.id}><td>{dt(l.createdAt)}</td><td dir="ltr" style={{ textAlign: 'end' }}>{l.actor}</td><td>{l.action} · {l.entity}</td><td>{l.detail}</td></tr>)}</tbody></table></div></>);
}
