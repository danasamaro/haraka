'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { Me, Role } from '@/lib/types';
import { ROLE_AR } from '@/lib/adminText';
import { setMoney } from '@/lib/money';
import type { Settings } from '@/lib/types';

const MeCtx = createContext<Me>(null as any);
export const useMe = () => useContext(MeCtx);
const NAV: { href: string; label: string; roles: Role[] | 'all' }[] = [
  { href: '/admin', label: 'لوحة المعلومات', roles: ['SUPER_ADMIN'] }, { href: '/admin/products', label: 'المنتجات', roles: ['CONTENT'] }, { href: '/admin/categories', label: 'الكاتيجوري', roles: ['CONTENT'] }, { href: '/admin/colors', label: 'الألوان', roles: ['CONTENT'] },
  { href: '/admin/orders', label: 'الطلبات', roles: ['FULFILLMENT', 'CONTENT'] }, { href: '/admin/coupons', label: 'الكوبونات', roles: ['CONTENT'] },
  { href: '/admin/settings', label: 'الإعدادات', roles: ['SUPER_ADMIN'] }, { href: '/admin/shipping', label: 'الشحن', roles: ['SUPER_ADMIN'] }, { href: '/admin/customers', label: 'العملاء', roles: ['SUPER_ADMIN'] }, { href: '/admin/staff', label: 'الموظفين', roles: ['SUPER_ADMIN'] },
  { href: '/admin/audit', label: 'السجل', roles: ['SUPER_ADMIN'] }, { href: '/admin/security', label: 'حسابي والأمان', roles: 'all' },
];
export const can = (me: Me, roles: Role[] | 'all') => roles === 'all' || me.role === 'SUPER_ADMIN' || roles.includes(me.role);

export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter(); const [brand, setBrand] = useState('');
  useEffect(() => { api<Settings>('/settings').then(x => setBrand(x.storeNameAr || x.storeName)).catch(() => {}); }, []);
  const [me, setMe] = useState<Me | null>(null), [checked, setChecked] = useState(false);
  const login = path === '/admin/login';
  useEffect(() => {
    api<Me>('/auth/me').then(async m => { try { const st = await api<Settings>('/settings'); setMoney(st.currency, st.currencyAfter); } catch { /* keep the default */ } setMe(m); setChecked(true); if (login) router.replace('/admin'); }).catch(() => { setMe(null); setChecked(true); if (!login) router.replace('/admin/login'); });
  }, [login]); // eslint-disable-line react-hooks/exhaustive-deps
  if (login) return <div dir="rtl" lang="ar">{children}</div>;
  if (!checked || !me) return <div dir="rtl" className="sec mu">…</div>;
  const items = NAV.filter(n => can(me, n.roles));
  const here = NAV.find(n => (n.href === '/admin' ? path === '/admin' : path.startsWith(n.href)));
  if (here && !can(me, here.roles)) { router.replace(items[0]?.href ?? '/admin/security'); return null; }
  return (
    <MeCtx.Provider value={me}>
      <div className="adm" dir="rtl" lang="ar">
        <nav aria-label="القائمة">
          <div className="serif" style={{ fontSize: '1.4rem', padding: '4px 12px 14px' }}>{brand ? brand + ' · ' : ''}الإدارة</div>
          {items.map(n => <Link key={n.href} href={n.href} className={n.href === '/admin' ? (path === '/admin' ? 'on' : '') : path.startsWith(n.href) ? 'on' : ''}>{n.label}</Link>)}
          <div style={{ marginTop: 'auto', padding: 12, fontSize: 13 }} className="mu">{me.name}<br />{ROLE_AR[me.role]}<br />
            <button style={{ marginTop: 8, textDecoration: 'underline' }} onClick={async () => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); router.replace('/admin/login'); }}>تسجيل الخروج</button>
            <br /><Link href="/" style={{ textDecoration: 'underline' }}>عرض المتجر</Link></div>
        </nav>
        <main>{children}</main>
      </div>
    </MeCtx.Provider>
  );
}
