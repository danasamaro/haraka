'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { aerr } from '@/lib/adminText';
import { fmt } from '@/lib/money';
type Stats = { revenue: number; orders: number; aov: number; newOrders: number; top: { name: string; _sum: { qty: number } }[]; low: { id: string; size: string; color: string; stock: number; product: { name: string } }[]; byDay: Record<string, number> };
export default function Dash() {
  const [s, setS] = useState<Stats | null>(null), [e, setE] = useState('');
  useEffect(() => { api<Stats>('/admin/stats').then(setS).catch(x => setE(aerr(x))); }, []);
  if (e) return <p className="msg bad">{e}</p>; if (!s) return <p className="mu">…</p>;
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10));
  const max = Math.max(1, ...days.map(d => s.byDay[d] ?? 0));
  return (<>
    <h1 className="serif">لوحة المعلومات</h1>
    <div className="kpis"><div className="kpi"><span className="mu">الإيرادات</span><b>{fmt(s.revenue)}</b></div><div className="kpi"><span className="mu">الطلبات</span><b>{s.orders}</b></div><div className="kpi"><span className="mu">متوسط الطلب</span><b>{fmt(s.aov)}</b></div><div className="kpi"><span className="mu">طلبات جديدة</span><b>{s.newOrders}</b></div></div>
    <h3>آخر 7 أيام</h3><div className="bars" aria-label="الإيراد اليومي">{days.map(d => <div key={d} title={fmt(s.byDay[d] ?? 0)} style={{ height: `${((s.byDay[d] ?? 0) / max) * 100}%` }}><small>{d.slice(5)}</small></div>)}</div>
    <div className="two" style={{ marginTop: 40 }}>
      <div><h3>الأكثر مبيعاً</h3><table><tbody>{s.top.map(t => <tr key={t.name}><td>{t.name}</td><td>{t._sum.qty}</td></tr>)}{!s.top.length && <tr><td className="mu">لا يوجد بعد</td></tr>}</tbody></table></div>
      <div><h3>مخزون منخفض</h3><table><tbody>{s.low.map(v => <tr key={v.id}><td>{v.product.name} · {v.color} · {v.size}</td><td>{v.stock}</td></tr>)}{!s.low.length && <tr><td className="mu">كل شي تمام</td></tr>}</tbody></table></div>
    </div>
  </>);
}
