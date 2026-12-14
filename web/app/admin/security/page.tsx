'use client';
import { useState } from 'react';
import QRCode from 'qrcode';
import { api } from '@/lib/api';
import { aerr } from '@/lib/adminText';
import { useMe } from '@/components/AdminShell';

export default function Security() {
  const me = useMe();
  const [on, setOn] = useState(me.totp), [pw, setPw] = useState(''), [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null), [code, setCode] = useState(''), [msg, setMsg] = useState(''), [ok, setOk] = useState('');
  const [cur, setCur] = useState(''), [nw, setNw] = useState('');
  const run = async (f: () => Promise<void>) => { setMsg(''); setOk(''); try { await f(); } catch (e) { setMsg(aerr(e)); } };
  const start = () => run(async () => { const r = await api<{ otpauth: string; secret: string }>('/auth/2fa/setup', { body: { password: pw } }); setSetup({ secret: r.secret, qr: await QRCode.toDataURL(r.otpauth, { margin: 1, width: 200 }) }); setPw(''); });
  const enable = () => run(async () => { await api('/auth/2fa/enable', { body: { code } }); setOn(true); setSetup(null); setCode(''); setOk('تم تفعيل التحقق بخطوتين'); });
  const disable = () => run(async () => { await api('/auth/2fa/disable', { body: { password: pw, code } }); setOn(false); setPw(''); setCode(''); setOk('تم إيقاف التحقق بخطوتين'); });
  const change = (e: React.FormEvent) => { e.preventDefault(); run(async () => { await api('/auth/password', { body: { current: cur, next: nw } }); setCur(''); setNw(''); setOk('تم تغيير كلمة السر وتسجيل الخروج من الأجهزة الثانية'); }); };
  return (<>
    <h1 className="serif">حسابي والأمان</h1>
    {msg && <p className="msg bad" role="alert" style={{ margin: '12px 0' }}>{msg}</p>}{ok && <p className="msg ok" style={{ margin: '12px 0' }}>{ok}</p>}
    <h3 style={{ marginTop: 20 }}>التحقق بخطوتين (2FA) {on ? '✓ مفعّل' : '✗ غير مفعّل'}</h3>
    {!on && !setup && <div className="form"><p className="mu">فعّليه فوراً. بيحمي الحساب حتى لو انسرقت كلمة السر.</p><label>كلمة السر الحالية<input type="password" value={pw} onChange={e => setPw(e.target.value)} dir="ltr" autoComplete="current-password" /></label><button className="btn" disabled={!pw} onClick={start}>بدء التفعيل</button></div>}
    {setup && <div className="form"><p>1) امسحي الرمز بتطبيق مصادقة (Google Authenticator / Authy). 2) اكتبي الكود المكوّن من 6 أرقام.</p><img src={setup.qr} alt="QR" width={200} height={200} /><p className="mu" dir="ltr">{setup.secret}</p>
      <label>الكود<input inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value)} dir="ltr" autoComplete="one-time-code" /></label><button className="btn" disabled={code.length !== 6} onClick={enable}>تأكيد وتفعيل</button></div>}
    {on && <div className="form"><label>كلمة السر<input type="password" value={pw} onChange={e => setPw(e.target.value)} dir="ltr" /></label><label>كود التحقق<input inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value)} dir="ltr" /></label><button className="btn bad" disabled={!pw || code.length !== 6} onClick={disable}>إيقاف التحقق بخطوتين</button></div>}
    <h3 style={{ marginTop: 32 }}>تغيير كلمة السر</h3>
    <form className="form" onSubmit={change}><label>الحالية<input required type="password" value={cur} onChange={e => setCur(e.target.value)} dir="ltr" autoComplete="current-password" /></label><label>الجديدة (12+ حرف)<input required minLength={12} type="password" value={nw} onChange={e => setNw(e.target.value)} dir="ltr" autoComplete="new-password" /></label><button className="btn">تغيير</button></form>
  </>);
}
