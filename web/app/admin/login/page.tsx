'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { aerr } from '@/lib/adminText';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [code, setCode] = useState(''), [needCode, setNeedCode] = useState(false), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('');
    try { await api('/auth/login', { body: { email, password, ...(needCode ? { code } : {}) } }); router.replace('/admin'); }
    catch (x) { if (x instanceof ApiError && x.code === 'NEED_CODE') setNeedCode(true); else setMsg(aerr(x)); }
    setBusy(false);
  };
  return (
    <div style={{ maxWidth: 360, margin: '14vh auto', padding: 16 }}>
      <h1 className="serif" style={{ fontSize: '2rem', marginBottom: 16 }}>تسجيل دخول الإدارة</h1>
      <form className="form" onSubmit={submit}>
        <label>الإيميل<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} dir="ltr" disabled={needCode} /></label>
        <label>كلمة السر<input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} dir="ltr" disabled={needCode} /></label>
        {needCode && <label>كود التحقق (6 أرقام) من تطبيق المصادقة<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoFocus autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value)} dir="ltr" /></label>}
        {msg && <p className="msg bad" role="alert">{msg}</p>}
        <button className="btn" disabled={busy}>{needCode ? 'تأكيد' : 'دخول'}</button>
      </form>
    </div>
  );
}
