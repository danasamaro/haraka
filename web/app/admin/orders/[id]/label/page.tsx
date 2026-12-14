'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { api } from '@/lib/api';
import { aerr } from '@/lib/adminText';
import { fmt } from '@/lib/money';
import type { FullOrder } from '../page';
import type { Settings } from '@/lib/types';

// Shipping label: Code 128 barcode of the order number (any scanner reads it) + a QR holding the whole order as plain text,
// so the courier can scan once and see name, phone, address, amount to collect and the items.
const qrText = (o: FullOrder) => [
  o.number, o.name, o.phone ?? '', [o.zone, o.city].filter(Boolean).join(' - '), o.address, `COD: ${fmt(o.total)}`,
  o.items.map(i => `${i.qty}x ${i.name} ${i.color} ${i.size === 'ONE' ? '' : i.size}`.trim()).join('; '),
].join('\n').slice(0, 900);

export default function Label() {
  const { id } = useParams<{ id: string }>();
  const [o, setO] = useState<FullOrder | null>(null), [msg, setMsg] = useState(''), [qr, setQr] = useState(''), [brand, setBrand] = useState('');
  useEffect(() => { api<Settings>('/settings').then(x => setBrand(x.storeNameAr && x.storeNameAr !== x.storeName ? `${x.storeNameAr} · ${x.storeName}` : x.storeName)).catch(() => {}); }, []);
  const bc = useRef<SVGSVGElement>(null);
  useEffect(() => { api<FullOrder>(`/admin/orders/${id}`).then(setO).catch(e => setMsg(aerr(e))); }, [id]);
  useEffect(() => {
    if (!o) return;
    if (bc.current) JsBarcode(bc.current, o.number, { format: 'CODE128', height: 64, width: 2, margin: 0, fontSize: 16, displayValue: true });
    QRCode.toDataURL(qrText(o), { margin: 1, width: 240, errorCorrectionLevel: 'M' }).then(setQr).catch(() => setQr(''));
  }, [o]);
  if (!o) return <>{msg ? <p className="msg bad" role="alert">{msg}</p> : <p className="mu">…</p>}</>;
  const pieces = o.items.reduce((a, i) => a + i.qty, 0);
  return (<>
    <style>{`@media print{@page{size:100mm 150mm;margin:4mm}.adm{display:block}.adm nav,.noprint{display:none!important}.adm main{padding:0;overflow:visible}body{background:#fff}.lbl{border:0!important;width:100%!important;padding:0!important}}`}</style>
    <div className="row noprint" style={{ marginBottom: 14 }}><Link href={`/admin/orders/${o.id}`} className="mu">← الطلب</Link><button className="btn" onClick={() => window.print()}>🖨 طباعة</button><span className="mu">مقاس الملصق 10×15 سم (ممكن تغيّره من إعدادات الطباعة)</span></div>
    <div className="lbl" dir="rtl" style={{ width: '100mm', border: '1px dashed var(--ln)', padding: '4mm', background: '#fff', color: '#000', fontSize: 13, lineHeight: 1.45 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '2px solid #000', paddingBottom: 4 }}><b style={{ fontSize: 18 }}>{brand}</b><span>{pieces} قطعة</span></div>
      <div dir="ltr" style={{ textAlign: 'center', margin: '8px 0 4px' }}><svg ref={bc} style={{ maxWidth: '100%' }} /></div>
      <div style={{ borderTop: '1px solid #000', borderBottom: '1px solid #000', padding: '6px 0', margin: '6px 0' }}>
        <div style={{ fontSize: 17 }}><b>{o.name}</b></div><div dir="ltr" style={{ textAlign: 'right', fontSize: 17, fontWeight: 700 }}>{o.phone}</div>
        <div>{[o.zone, o.city].filter(Boolean).join(' · ')}</div><div>{o.address}</div></div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div><div>المطلوب تحصيله (دفع عند الاستلام)</div><b style={{ fontSize: 24 }}>{fmt(o.total)}</b></div>
        {qr && <img src={qr} alt="QR" width={96} height={96} />}</div>
      <div style={{ marginTop: 6, fontSize: 11, borderTop: '1px solid #000', paddingTop: 4 }}>{o.items.map(i => `${i.qty}× ${i.nameAr || i.name} (${i.colorAr || i.color}${i.size === 'ONE' ? '' : ' / ' + i.size})`).join(' · ')}</div>
    </div>
  </>);
}
