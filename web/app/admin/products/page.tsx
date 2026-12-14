'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { aerr } from '@/lib/adminText';
import { fmt, toCents, fromCents } from '@/lib/money';
import { thumb } from '@/lib/art';
import { compressImage, kb } from '@/lib/compress';
import type { Category, ColorPreset, Product } from '@/lib/types';

const ACTS: [string, string][] = [['Running', 'ركض'], ['Gym', 'جيم'], ['Tennis', 'تنس'], ['Yoga', 'يوغا']];
// One group per colour; inside it one cell per size of the category. A size with an empty cell is simply not sold in that colour.
type Grp = { color: string; colorAr: string; hex: string; cells: Record<string, { stock: string; sku: string; was?: number }> };
type Form = { id?: string; version?: number; name: string; nameAr: string; description: string; descriptionAr: string; categoryId: string; activity: string; fabric: string; fabricAr: string; price: string; compareAt: string; images: string[]; published: boolean; publishAt: string; groups: Grp[] };
const blank = (categoryId = ''): Form => ({ name: '', nameAr: '', description: '', descriptionAr: '', categoryId, activity: 'Gym', fabric: '', fabricAr: '', price: '', compareAt: '', images: [], published: true, publishAt: '', groups: [] });
const toForm = (p: Product): Form => {
  const g = new Map<string, Grp>();
  for (const v of p.variants) { const k = v.color.toLowerCase() + v.hex; if (!g.has(k)) g.set(k, { color: v.color, colorAr: v.colorAr, hex: v.hex, cells: {} }); g.get(k)!.cells[v.size] = { stock: String(v.stock), sku: v.sku ?? '', was: v.stock }; }
  return { id: p.id, version: p.version, name: p.name, nameAr: p.nameAr, description: p.description, descriptionAr: p.descriptionAr, categoryId: p.categoryId ?? '', activity: p.activity, fabric: p.fabric, fabricAr: p.fabricAr, price: fromCents(p.price), compareAt: p.compareAt ? fromCents(p.compareAt) : '', images: p.images, published: p.published, publishAt: p.publishAt ? p.publishAt.slice(0, 16) : '', groups: [...g.values()] };
};
const slugPart = (s: string) => s.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase();

export default function Products() {
  const [list, setList] = useState<Product[]>([]), [cats, setCats] = useState<Category[]>([]), [palette, setPalette] = useState<ColorPreset[]>([]);
  const [f, setF] = useState<Form | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [q, setQ] = useState(''), [note, setNote] = useState(''), [nc, setNc] = useState({ nameAr: '', name: '', hex: '#7a2e3a' }), [showNc, setShowNc] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null), code = useRef('');
  const load = () => api<Product[]>('/admin/products').then(setList).catch(e => setMsg(aerr(e)));
  useEffect(() => { load(); api<Category[]>('/admin/categories').then(setCats).catch(() => {}); api<ColorPreset[]>('/admin/colors').then(setPalette).catch(() => {}); }, []);
  useEffect(() => { if (f) dlg.current?.showModal(); else dlg.current?.close(); }, [f]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF(x => x && { ...x, [k]: v });
  const cat = cats.find(c => c.id === f?.categoryId);
  // the category's sizes, plus any old size this product already has that the category no longer lists (so nothing disappears silently)
  const sizes = useMemo(() => { const s = (cat?.sizes ?? '').split(',').filter(Boolean); for (const g of f?.groups ?? []) for (const k of Object.keys(g.cells)) if (!s.includes(k)) s.push(k); return s; }, [cat, f?.groups]);
  const setCell = (gi: number, size: string, stock: string) => setF(x => x && { ...x, groups: x.groups.map((g, i) => { if (i !== gi) return g; const cells = { ...g.cells }; if (stock === '') delete cells[size]; else cells[size] = { stock, sku: cells[size]?.sku ?? '', was: cells[size]?.was }; return { ...g, cells }; }) });
  const [fillQty, setFillQty] = useState('');
  const fillEmpty = () => setF(x => x && { ...x, groups: x.groups.map(g => ({ ...g, cells: Object.fromEntries(sizes.map(sz => [sz, { stock: g.cells[sz]?.stock || fillQty, sku: g.cells[sz]?.sku ?? '', was: g.cells[sz]?.was }])) })) });
  const addColor = (c: { name: string; nameAr: string; hex: string }) => setF(x => { if (!x || x.groups.some(g => g.hex.toLowerCase() === c.hex.toLowerCase() || g.color.toLowerCase() === c.name.toLowerCase())) return x; return { ...x, groups: [...x.groups, { color: c.name, colorAr: c.nameAr || c.name, hex: c.hex, cells: {} }] }; });
  const newColor = async () => {
    const name = nc.name.trim() || nc.nameAr.trim(); if (!name) return;
    const body = { name, nameAr: nc.nameAr.trim() || name, hex: nc.hex };
    try { const c = await api<ColorPreset>('/admin/colors', { body }); setPalette(p => [...p, c]); addColor(c); } catch { addColor(body); } // already in the palette: just use it
    setNc({ nameAr: '', name: '', hex: nc.hex }); setShowNc(false);
  };
  const upload = async (files: FileList | null) => {
    if (!files) return; setMsg(''); setNote('');
    for (const orig of Array.from(files)) {
      const file = await compressImage(orig); // shrink in the browser first, so even big phone photos upload fast
      if (file.size > 3.8 * 1024 * 1024) { setMsg(`الصورة ${orig.name} كبيرة كتير ولا قدرنا نضغطها. جرّبي صورة JPG أو PNG أصغر`); continue; }
      try { const fd = new FormData(); fd.append('file', file); const r = await api<{ url: string; bytes: number }>('/admin/upload', { form: fd }); setF(x => x && { ...x, images: [...x.images, r.url] }); setNote(`تم ضغط الصورة من ${kb(orig.size)} إلى ${kb(r.bytes)} مع الحفاظ على الوضوح`); } catch (e) { setMsg(aerr(e)); }
    }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (!f) return; setMsg('');
    const base = (f.name || 'ITEM').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'ITEM';
    const used = new Set<string>(), variants: any[] = [];
    f.groups.forEach((g, gi) => Object.entries(g.cells).forEach(([size, c]) => {
      let sku = c.sku; // existing SKUs are kept; new ones are made for you
      if (!sku) { const stem = `${base}-${code.current}-${slugPart(g.color) || slugPart(g.hex) || 'C'}${gi + 1}-${size}`.slice(0, 40); sku = stem; }
      while (used.has(sku)) sku += 'X'; used.add(sku);
      variants.push({ size, color: g.color, colorAr: g.colorAr, hex: g.hex, sku, stock: parseInt(c.stock) || 0, ...(c.sku && c.was !== undefined && { stockWas: c.was }) });
    }));
    if (!variants.length) { setMsg('اختاري لون واحد على الأقل واكتبي كمية لمقاس واحد على الأقل'); return; }
    setBusy(true);
    const body = { version: f.version, name: f.name, nameAr: f.nameAr, description: f.description, descriptionAr: f.descriptionAr, categoryId: f.categoryId, activity: f.activity, fabric: f.fabric, fabricAr: f.fabricAr,
      price: toCents(f.price), compareAt: f.compareAt ? toCents(f.compareAt) : null, images: f.images, published: f.published, publishAt: f.publishAt ? new Date(f.publishAt).toISOString() : null, variants };
    try { await api(f.id ? `/admin/products/${f.id}` : '/admin/products', { method: f.id ? 'PUT' : 'POST', body }); setF(null); await load(); } catch (x) { setMsg(aerr(x)); load(); }
    setBusy(false);
  };
  const open = (p?: Product) => { setMsg(''); setShowNc(false); code.current = Math.random().toString(36).slice(2, 6).toUpperCase(); setF(p ? toForm(p) : blank(cats[0]?.id ?? '')); };
  const del = async (p: Product) => { if (!confirm(`حذف "${p.name}" نهائياً؟ الأفضل إخفاؤه بدل الحذف.`)) return; try { await api(`/admin/products/${p.id}`, { method: 'DELETE' }); load(); } catch (e) { setMsg(aerr(e)); } };
  const shown = list.filter(p => (p.name + p.nameAr).toLowerCase().includes(q.toLowerCase()));
  return (<>
    <div className="row" style={{ justifyContent: 'space-between' }}><h1 className="serif">المنتجات</h1><button className="btn" onClick={() => open()} disabled={!cats.length}>+ منتج جديد</button></div>
    {!cats.length && <p className="msg" style={{ margin: '10px 0' }}>أضيفي كاتيجوري أول (مثلاً أحذية) من <Link href="/admin/categories" style={{ textDecoration: 'underline' }}>صفحة الكاتيجوري</Link>، وبعدين ضيفي المنتجات.</p>}
    <input style={{ maxWidth: 280, margin: '12px 0' }} placeholder="بحث" value={q} onChange={e => setQ(e.target.value)} />
    {msg && !f && <p className="msg bad" role="alert">{msg}</p>}
    <div className="tbl"><table><thead><tr><th>المنتج</th><th>الكاتيجوري</th><th>السعر</th><th>المخزون</th><th>الحالة</th><th></th></tr></thead><tbody>
      {shown.map(p => <tr key={p.id}><td>{p.name}<div className="mu" dir="ltr" style={{ textAlign: 'end' }}>{p.slug}</div></td><td>{cats.find(c => c.id === p.categoryId)?.nameAr || p.category}</td><td>{fmt(p.price)}</td><td>{p.variants.reduce((a, v) => a + v.stock, 0)}</td>
        <td><span className="stat">{!p.published ? 'مخفي' : p.publishAt && new Date(p.publishAt) > new Date() ? 'مجدول' : 'ظاهر'}</span></td>
        <td className="row"><button className="btn o sm" onClick={() => open(p)}>تعديل</button><button className="btn bad sm" onClick={() => del(p)}>حذف</button></td></tr>)}
      {!shown.length && <tr><td colSpan={6} className="mu">لا توجد منتجات</td></tr>}</tbody></table></div>
    <dialog ref={dlg} className="m" onClose={() => setF(null)} dir="rtl">{f && <form className="form" style={{ maxWidth: 'none' }} onSubmit={save}>
      <h2>{f.id ? 'تعديل منتج' : 'منتج جديد'}</h2>
      <div className="two"><label>الكاتيجوري<select required value={f.categoryId} onChange={e => set('categoryId', e.target.value)}><option value="" disabled>اختاري…</option>{cats.map(c => <option key={c.id} value={c.id}>{c.nameAr || c.name}</option>)}</select></label><label>النشاط<select value={f.activity} onChange={e => set('activity', e.target.value)}>{ACTS.map(a => <option key={a[0]} value={a[0]}>{a[1]}</option>)}</select></label></div>
      {cat && (cat.descriptionAr || cat.description) && <p className="mu" style={{ fontSize: 13 }}>{cat.descriptionAr || cat.description}</p>}
      <div className="two"><label>الاسم (إنجليزي)<input required value={f.name} onChange={e => set('name', e.target.value)} dir="ltr" /></label><label>الاسم (عربي)<input value={f.nameAr} onChange={e => set('nameAr', e.target.value)} /></label></div>
      <div className="two"><label>الوصف (إنجليزي)<textarea rows={3} value={f.description} onChange={e => set('description', e.target.value)} dir="ltr" /></label><label>الوصف (عربي)<textarea rows={3} value={f.descriptionAr} onChange={e => set('descriptionAr', e.target.value)} /></label></div>
      <div className="two"><label>القماش / الخامة (إنجليزي)<input value={f.fabric} onChange={e => set('fabric', e.target.value)} dir="ltr" /></label><label>القماش / الخامة (عربي)<input value={f.fabricAr} onChange={e => set('fabricAr', e.target.value)} /></label></div>
      <div className="two"><label>السعر<input required inputMode="decimal" value={f.price} onChange={e => set('price', e.target.value)} dir="ltr" /></label><label>السعر قبل التخفيض (اختياري)<input inputMode="decimal" value={f.compareAt} onChange={e => set('compareAt', e.target.value)} dir="ltr" /></label></div>
      <div><div className="mu" style={{ marginBottom: 6 }}>الصور (ارفعي أي حجم، بتنضغط لحالها وبتضل واضحة)</div>
        <div className="row">{f.images.map((u, i) => <div key={u} style={{ position: 'relative' }}><img src={thumb(u)} alt="" style={{ width: 76, height: 95, objectFit: 'cover', border: '1px solid var(--ln)' }} /><button type="button" aria-label="حذف الصورة" style={{ position: 'absolute', top: 0, insetInlineEnd: 0, background: 'var(--bad)', color: '#fff', width: 20, height: 20 }} onClick={() => set('images', f.images.filter((_, j) => j !== i))}>✕</button></div>)}
          <label style={{ cursor: 'pointer' }} className="btn o sm">+ رفع<input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={e => { upload(e.target.files); e.target.value = ''; }} /></label></div></div>

      <div>
        <b>الألوان والمقاسات والمخزون</b>
        <div className="mu" style={{ margin: '4px 0 8px', fontSize: 13 }}>الخطوة 1: اضغطي على الألوان اللي بتنباع. الخطوة 2: بالجدول اللي بيطلع، اكتبي الكمية لكل مقاس بكل لون (مثلاً أسود/42 = 5، أسود/43 = 2).</div>
        <div className="row" style={{ gap: 6 }}>
          {palette.map(c => { const on = f.groups.some(g => g.hex.toLowerCase() === c.hex.toLowerCase() || g.color.toLowerCase() === c.name.toLowerCase()); return <button key={c.id} type="button" className="chip" disabled={on} onClick={() => addColor(c)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, opacity: on ? .45 : 1 }}><span style={{ width: 14, height: 14, background: c.hex, border: '1px solid var(--ln)', display: 'inline-block' }} />{c.nameAr || c.name}</button>; })}
          <button type="button" className="chip" onClick={() => setShowNc(s => !s)}>+ لون جديد</button>
        </div>
        {showNc && <div className="row" style={{ margin: '10px 0', alignItems: 'end' }}>
          <label>عربي<input value={nc.nameAr} onChange={e => setNc({ ...nc, nameAr: e.target.value })} style={{ width: 130 }} /></label>
          <label>English (اختياري)<input value={nc.name} onChange={e => setNc({ ...nc, name: e.target.value })} dir="ltr" style={{ width: 130 }} /></label>
          <label>الدرجة<input type="color" value={nc.hex} onChange={e => setNc({ ...nc, hex: e.target.value })} style={{ padding: 2, width: 52 }} /></label>
          <button type="button" className="btn sm" disabled={!nc.nameAr.trim() && !nc.name.trim()} onClick={newColor}>إضافة وحفظ بالألوان</button></div>}
        {!f.categoryId && <p className="msg" style={{ marginTop: 10 }}>اختاري الكاتيجوري أول حتى تطلع المقاسات.</p>}
        {f.groups.length > 0 && sizes.length > 0 && <>
          <div className="tbl" style={{ marginTop: 12 }}><table style={{ textAlign: 'center' }}>
            <thead><tr><th style={{ textAlign: 'start' }}>اللون</th>{sizes.map(sz => <th key={sz} dir="ltr">{sz === 'ONE' ? 'مقاس واحد' : sz}</th>)}<th>المجموع</th><th></th></tr>
              <tr><th className="mu" style={{ fontWeight: 400, textAlign: 'start' }}>الكمية بالمخزون ↓</th>{sizes.map(sz => <th key={sz} />)}<th /><th /></tr></thead>
            <tbody>{f.groups.map((g, gi) => <tr key={gi}>
              <td style={{ textAlign: 'start', whiteSpace: 'nowrap' }}><span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><span style={{ width: 18, height: 18, background: g.hex, border: '1px solid var(--ln)', display: 'inline-block', flex: 'none' }} /><b>{g.colorAr || g.color}</b></span></td>
              {sizes.map(sz => <td key={sz}><input type="number" min={0} inputMode="numeric" placeholder="—" value={g.cells[sz]?.stock ?? ''} onChange={e => setCell(gi, sz, e.target.value)} style={{ width: 64, padding: '6px 4px', textAlign: 'center' }} aria-label={`${g.colorAr || g.color} مقاس ${sz}`} /></td>)}
              <td><b>{Object.values(g.cells).reduce((a, c) => a + (parseInt(c.stock) || 0), 0)}</b></td>
              <td><button type="button" className="btn bad sm" onClick={() => set('groups', f.groups.filter((_, j) => j !== gi))} aria-label="إزالة اللون">✕</button></td></tr>)}</tbody></table></div>
          <div className="row" style={{ marginTop: 8 }}><span className="mu" style={{ fontSize: 13 }}>الخانة الفاضية = المقاس مش متوفر بهاللون.</span>
            <input type="number" min={0} placeholder="كمية" value={fillQty} onChange={e => setFillQty(e.target.value)} style={{ width: 80, padding: '6px 4px' }} aria-label="كمية للتعبئة" /><button type="button" className="btn o sm" disabled={fillQty === ''} onClick={fillEmpty}>عبّي الخانات الفاضية بهالكمية</button></div></>}
        {!f.groups.length && <p className="mu" style={{ marginTop: 10 }}>ما أضفتي ألوان لسا.</p>}
      </div>

      <div className="two"><label className="row" style={{ flexDirection: 'row' }}><input type="checkbox" style={{ width: 'auto' }} checked={f.published} onChange={e => set('published', e.target.checked)} /> ظاهر بالمتجر</label><label>جدولة النشر (اختياري)<input type="datetime-local" value={f.publishAt} onChange={e => set('publishAt', e.target.value)} dir="ltr" /></label></div>
      {note && <p className="msg ok">{note}</p>}
      {msg && <p className="msg bad" role="alert">{msg}</p>}
      <div className="row"><button className="btn" disabled={busy || !f.groups.length || !f.categoryId}>{busy ? 'جاري الحفظ…' : 'حفظ'}</button><button type="button" className="btn o" onClick={() => setF(null)}>إلغاء</button></div>
    </form>}</dialog>
  </>);
}
