'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { aerr } from '@/lib/adminText';
import { toCents, fromCents } from '@/lib/money';
import type { Settings } from '@/lib/types';
import { THEMES, FONTS, themeVars } from '@/lib/theme';
import { HERO } from '@/lib/defaults';
const PRESETS = ['$', '₪', 'د.أ', '€', '£', 'ر.س', 'د.إ'];
export default function SettingsPage() {
  const [f, setF] = useState<{ font: string; hero: Record<string, string>; trust: { t: string; tAr: string; s: string; sAr: string }[]; storeName: string; storeNameAr: string; theme: string; accent: string; currency: string; currencyAfter: boolean; whatsapp: string; announcement: string; announcementAr: string; freeShipping: string; shippingFee: string; lowStock: string } | null>(null), [msg, setMsg] = useState(''), [ok, setOk] = useState(false);
  useEffect(() => { api<Settings>('/settings').then(s => setF({ font: s.font || 'readex', hero: { ...Object.fromEntries(Object.keys(HERO).map(k => [k, ''])), ...(s.hero ?? {}) } as Record<string, string>, trust: [0, 1, 2, 3].map(i => ({ t: '', tAr: '', s: '', sAr: '', ...(s.trust?.[i] ?? {}) })), storeName: s.storeName, storeNameAr: s.storeNameAr, theme: s.theme || 'burgundy', accent: s.accent || '', currency: s.currency ?? '$', currencyAfter: !!s.currencyAfter, whatsapp: s.whatsapp ?? '', announcement: s.announcement, announcementAr: s.announcementAr, freeShipping: fromCents(s.freeShipping), shippingFee: fromCents(s.shippingFee), lowStock: String(s.lowStock) })).catch(e => setMsg(aerr(e))); }, []);
  useEffect(() => { // preview the chosen colours right away; they only become public after saving
    if (!f) return; const root = document.documentElement, v = themeVars(f.theme, f.accent);
    Object.entries(v).forEach(([k, x]) => root.style.setProperty(k, x)); return () => { Object.keys(v).forEach(k => root.style.removeProperty(k)); };
  }, [f?.theme, f?.accent]);
  const hs = (k: string, v: string) => f && setF({ ...f, hero: { ...f.hero, [k]: v } });
  const ts = (i: number, k: string, v: string) => f && setF({ ...f, trust: f.trust.map((x, j) => j === i ? { ...x, [k]: v } : x) }); // eslint-disable-line react-hooks/exhaustive-deps
  if (!f) return <p className="mu">{msg || '…'}</p>;
  const save = async (e: React.FormEvent) => { e.preventDefault(); setMsg(''); setOk(false);
    try { await api('/admin/settings', { method: 'PUT', body: { font: f.font, hero: f.hero, trust: f.trust, storeName: f.storeName, storeNameAr: f.storeNameAr, theme: f.theme, accent: f.accent, currency: f.currency, currencyAfter: f.currencyAfter, whatsapp: f.whatsapp, announcement: f.announcement, announcementAr: f.announcementAr, freeShipping: toCents(f.freeShipping), shippingFee: toCents(f.shippingFee), lowStock: parseInt(f.lowStock) || 0 } }); setOk(true); } catch (x) { setMsg(aerr(x)); } };
  return (<>
    <h1 className="serif">الإعدادات</h1>
    <form className="form" style={{ marginTop: 16 }} onSubmit={save}>
      <h2 style={{ fontSize: '1.15rem' }}>هوية المتجر</h2>
      <div className="two"><label>اسم المتجر (إنجليزي)<input required maxLength={40} value={f.storeName} onChange={e => setF({ ...f, storeName: e.target.value })} dir="ltr" /></label>
        <label>اسم المتجر (عربي)<input required maxLength={40} value={f.storeNameAr} onChange={e => setF({ ...f, storeNameAr: e.target.value })} /></label></div>
      <p className="mu" style={{ fontSize: 13, marginTop: -6 }}>بيظهر باللوغو والفوتر وعنوان التبويب وملصق الشحن وتطبيق 2FA.</p>
      <div><div style={{ marginBottom: 6 }}>ثيم الألوان</div>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }} role="radiogroup" aria-label="ثيم الألوان">{Object.entries(THEMES).map(([k, p]) => <button type="button" key={k} role="radio" aria-checked={f.theme === k} className={'chip' + (f.theme === k ? ' on' : '')} onClick={() => setF({ ...f, theme: k })} style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
          <span aria-hidden="true" style={{ display: 'inline-flex' }}>{[p.bg, p.sf, p.ac].map((c, i) => <i key={i} style={{ width: 14, height: 14, borderRadius: '50%', background: c, border: '1px solid #0002', marginInlineStart: i ? -4 : 0 }} />)}</span>{p.nameAr}</button>)}</div></div>
      <label>لون مميز خاص (اختياري)<span className="row" style={{ gap: 10 }}><input type="color" value={f.accent || THEMES[f.theme]?.ac || '#5C1D26'} onChange={e => setF({ ...f, accent: e.target.value })} style={{ width: 56, padding: 2, height: 40 }} aria-label="اللون المميز" />{f.accent ? <button type="button" className="btn o" onClick={() => setF({ ...f, accent: '' })}>رجوع للون الثيم</button> : <span className="mu" style={{ fontSize: 13 }}>لون الثيم الحالي</span>}</span></label>
      <p className="mu" style={{ fontSize: 13, marginTop: -6 }}>الألوان بتتغير قدامك مباشرة للمعاينة، وبتظهر للزبائن بعد الحفظ (خلال دقيقة).</p>
      <h2 style={{ fontSize: '1.15rem', marginTop: 8 }}>الخط</h2>
      <div className="row" style={{ gap: 10, flexWrap: 'wrap' }} role="radiogroup" aria-label="الخط">{Object.entries(FONTS).map(([k, p]) => <button type="button" key={k} role="radio" aria-checked={f.font === k} className={'chip' + (f.font === k ? ' on' : '')} onClick={() => setF({ ...f, font: k })}>{p.nameAr} · {p.ar[0]}</button>)}</div>
      <p className="mu" style={{ fontSize: 13, marginTop: -6 }}>بيغيّر خط العناوين والنصوص بكل المتجر (العربي والإنجليزي). بيظهر للزبائن بعد الحفظ.</p>
      <h2 style={{ fontSize: '1.15rem', marginTop: 8 }}>نص أول الصفحة الرئيسية</h2>
      <p className="mu" style={{ fontSize: 13, marginTop: -6 }}>اتركي أي خانة فاضية وبينكتب النص الافتراضي (الظاهر باللون الخفيف).</p>
      {([['kicker', 'kickerAr', 'السطر الصغير فوق العنوان'], ['a', 'aAr', 'العنوان: السطر الأول'], ['b', 'bAr', 'العنوان: السطر الثاني'], ['p', 'pAr', 'الوصف تحت العنوان']] as const).map(([en, ar, label]) => <div className="two" key={en}>
        <label>{label} (إنجليزي)<input maxLength={en === 'p' ? 300 : 80} dir="ltr" value={f.hero[en] ?? ''} placeholder={HERO[en]} onChange={e => hs(en, e.target.value)} /></label>
        <label>{label} (عربي)<input maxLength={en === 'p' ? 300 : 80} value={f.hero[ar] ?? ''} placeholder={HERO[ar]} onChange={e => hs(ar, e.target.value)} /></label></div>)}
      <h2 style={{ fontSize: '1.15rem', marginTop: 8 }}>المربعات الأربعة تحت الهيرو</h2>
      <p className="mu" style={{ fontSize: 13, marginTop: -6 }}>كل مربع إله عنوان وسطر تحته. الفاضي = النص الافتراضي (مثلاً مربع الشحن بيعرض حد الشحن المجاني تلقائياً).</p>
      {['المربع 1 (الشحن)', 'المربع 2 (الخصم)', 'المربع 3 (الدفع)', 'المربع 4 (واتساب أو التتبع)'].map((label, i) => <fieldset key={i} style={{ border: '1px solid var(--ln)', borderRadius: 14, padding: 12, display: 'grid', gap: 8 }}><legend style={{ padding: '0 6px' }}>{label}</legend>
        <div className="two"><label>العنوان (إنجليزي)<input maxLength={80} dir="ltr" value={f.trust[i].t} onChange={e => ts(i, 't', e.target.value)} /></label><label>العنوان (عربي)<input maxLength={80} value={f.trust[i].tAr} onChange={e => ts(i, 'tAr', e.target.value)} /></label></div>
        <div className="two"><label>السطر تحته (إنجليزي)<input maxLength={80} dir="ltr" value={f.trust[i].s} onChange={e => ts(i, 's', e.target.value)} /></label><label>السطر تحته (عربي)<input maxLength={80} value={f.trust[i].sAr} onChange={e => ts(i, 'sAr', e.target.value)} /></label></div></fieldset>)}
      <h2 style={{ fontSize: '1.15rem', marginTop: 8 }}>المتجر</h2>
      <div className="two"><label>عملة المتجر<select value={PRESETS.includes(f.currency) ? f.currency : '__other'} onChange={e => setF({ ...f, currency: e.target.value === '__other' ? '' : e.target.value })}>{PRESETS.map(c => <option key={c} value={c}>{c}</option>)}<option value="__other">أخرى…</option></select></label>
        <label>مكان الرمز<select value={f.currencyAfter ? 'after' : 'before'} onChange={e => setF({ ...f, currencyAfter: e.target.value === 'after' })}><option value="before">قبل الرقم ({f.currency || '$'}12.50)</option><option value="after">بعد الرقم (12.50 {f.currency || '$'})</option></select></label></div>
      {!PRESETS.includes(f.currency) && <label>الرمز (حتى 6 أحرف)<input required maxLength={6} value={f.currency} onChange={e => setF({ ...f, currency: e.target.value })} /></label>}
      <p className="mu" style={{ fontSize: 13, marginTop: -6 }}>بيتغير بكل الأسعار بالمتجر واللوحة. الأسعار المخزّنة ما بتتحوّل (المبالغ نفسها، بس الرمز بيتغير).</p>
      <label>رقم واتساب للمساعدة<input inputMode="tel" value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} dir="ltr" placeholder="970599123456" /></label>
      <p className="mu" style={{ fontSize: 13, marginTop: -6 }}>اكتبيه مع مفتاح الدولة وبدون صفر البداية (فلسطين 970، مثال: 970599123456). بيظهر زر واتساب بالمتجر وصفحة المنتج وبعد الطلب. اتركيه فاضي لإخفاء الزر. {f.whatsapp.replace(/\D/g, '').length >= 8 && <a href={`https://wa.me/${f.whatsapp.replace(/\D/g, '').replace(/^00/, '')}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>جرّبي الرابط</a>}</p>
      <label>الشريط العلوي (إنجليزي)<input value={f.announcement} onChange={e => setF({ ...f, announcement: e.target.value })} dir="ltr" /></label>
      <label>الشريط العلوي (عربي)<input value={f.announcementAr} onChange={e => setF({ ...f, announcementAr: e.target.value })} /></label>
      <div className="two"><label>شحن مجاني فوق<input required inputMode="decimal" value={f.freeShipping} onChange={e => setF({ ...f, freeShipping: e.target.value })} dir="ltr" /></label><label>سعر الشحن<input required inputMode="decimal" value={f.shippingFee} onChange={e => setF({ ...f, shippingFee: e.target.value })} dir="ltr" /></label></div>
      <label>تنبيه مخزون منخفض عند<input type="number" min={0} value={f.lowStock} onChange={e => setF({ ...f, lowStock: e.target.value })} /></label>
      {msg && <p className="msg bad" role="alert">{msg}</p>}{ok && <p className="msg ok">انحفظت التعديلات (بتظهر بالمتجر خلال دقيقة، وباللوحة بعد تحديث الصفحة)</p>}
      <button className="btn">حفظ</button></form>
  </>);
}
