'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { aerr } from '@/lib/adminText';
import type { Category } from '@/lib/types';
import { thumb } from '@/lib/art';
import { compressImage } from '@/lib/compress';

const ART: [string, string][] = [['tee', 'تيشيرت'], ['tank', 'تانك'], ['hoodie', 'هودي'], ['jacket', 'جاكيت'], ['shorts', 'شورت'], ['leggings', 'ليقنز'], ['shoes', 'حذاء'], ['accessory', 'إكسسوار']];
const PRESETS: [string, string][] = [['ملابس S–XL', 'S,M,L,XL'], ['أحذية 36–45', '36,37,38,39,40,41,42,43,44,45'], ['أحذية أطفال 24–35', '24,25,26,27,28,29,30,31,32,33,34,35'], ['مقاس واحد', 'ONE']];
const blank = (): Category => ({ slug: '', name: '', nameAr: '', description: '', descriptionAr: '', art: 'tee', sizes: 'S,M,L,XL', sort: 0, active: true });

export default function Categories() {
  const [list, setList] = useState<Category[]>([]), [f, setF] = useState<(Category & { id?: string }) | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const load = () => api<Category[]>('/admin/categories').then(setList).catch(e => setMsg(aerr(e)));
  useEffect(() => { load(); }, []);
  useEffect(() => { if (f) dlg.current?.showModal(); else dlg.current?.close(); }, [f]);
  const set = <K extends keyof Category>(k: K, v: Category[K]) => setF(x => x && { ...x, [k]: v });
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (!f) return; setBusy(true); setMsg('');
    const body = { name: f.name, nameAr: f.nameAr, description: f.description, descriptionAr: f.descriptionAr, art: f.art, sizes: f.sizes, sort: Number(f.sort) || 0, active: f.active ?? true };
    try { await api(f.id ? `/admin/categories/${f.id}` : '/admin/categories', { method: f.id ? 'PUT' : 'POST', body }); setF(null); await load(); } catch (x) { setMsg(aerr(x)); }
    setBusy(false);
  };
  const pic = async (files: FileList | null, clear = false) => { // upload (or remove) the category picture; it is saved straight away
    if (!f?.id) return; setMsg(''); setBusy(true);
    try {
      let url = '';
      if (!clear && files?.[0]) { const file = await compressImage(files[0]); if (file.size > 3.8 * 1024 * 1024) throw new Error('big'); const fd = new FormData(); fd.append('file', file); url = (await api<{ url: string }>('/admin/upload', { form: fd })).url; }
      else if (!clear) { setBusy(false); return; }
      await api(`/admin/categories/${f.id}/image`, { method: 'PUT', body: { url } }); setF(x => x && { ...x, image: url }); await load();
    } catch (x) { setMsg(x instanceof Error && x.message === 'big' ? 'الصورة كبيرة كتير، جرّبي صورة أصغر' : aerr(x)); }
    setBusy(false);
  };
  const del = async (c: Category) => { if (!confirm(`حذف الكاتيجوري "${c.nameAr || c.name}"؟`)) return; try { await api(`/admin/categories/${c.id}`, { method: 'DELETE' }); load(); } catch (e) { setMsg(aerr(e)); } };
  return (<>
    <div className="row" style={{ justifyContent: 'space-between' }}><h1 className="serif">الكاتيجوري</h1><button className="btn" onClick={() => { setMsg(''); setF(blank()); }}>+ كاتيجوري جديدة</button></div>
    <p className="mu" style={{ margin: '8px 0 14px' }}>مثلاً "أحذية": بتحدد لها المقاسات (36–45)، وبعدين لما تضيف منتج بتختارها وبتطلع لك مقاساتها جاهزة.</p>
    {msg && !f && <p className="msg bad" role="alert">{msg}</p>}
    <div className="tbl"><table><thead><tr><th>الاسم</th><th>المقاسات</th><th>المنتجات</th><th>الحالة</th><th></th></tr></thead><tbody>
      {list.map(c => <tr key={c.id}><td>{c.nameAr || c.name}<div className="mu" dir="ltr" style={{ textAlign: 'end' }}>{c.name}</div>{(c.descriptionAr || c.description) && <div className="mu">{c.descriptionAr || c.description}</div>}</td>
        <td dir="ltr" style={{ textAlign: 'end' }}>{c.sizes.split(',').join(' · ')}</td><td>{c._count?.products ?? 0}</td><td><span className="stat">{c.active ? 'ظاهرة' : 'مخفية'}</span></td>
        <td className="row"><button className="btn o sm" onClick={() => { setMsg(''); setF(c); }}>تعديل</button><button className="btn bad sm" onClick={() => del(c)}>حذف</button></td></tr>)}
      {!list.length && <tr><td colSpan={5} className="mu">لا توجد كاتيجوري</td></tr>}</tbody></table></div>
    <dialog ref={dlg} className="m" onClose={() => setF(null)} dir="rtl">{f && <form className="form" style={{ maxWidth: 'none' }} onSubmit={save}>
      <h2>{f.id ? 'تعديل كاتيجوري' : 'كاتيجوري جديدة'}</h2>
      <div className="two"><label>الاسم (عربي)<input required value={f.nameAr} onChange={e => set('nameAr', e.target.value)} /></label><label>الاسم (إنجليزي)<input required value={f.name} onChange={e => set('name', e.target.value)} dir="ltr" /></label></div>
      <div className="two"><label>معلومات عن الكاتيجوري (عربي)<textarea rows={3} value={f.descriptionAr} onChange={e => set('descriptionAr', e.target.value)} /></label><label>Info (English)<textarea rows={3} value={f.description} onChange={e => set('description', e.target.value)} dir="ltr" /></label></div>
      <label>المقاسات (مفصولة بفاصلة)<input required value={f.sizes} onChange={e => set('sizes', e.target.value)} dir="ltr" placeholder="36,37,38,39,40" /></label>
      <div className="row">{PRESETS.map(([l, v]) => <button key={v} type="button" className="btn o sm" onClick={() => set('sizes', v)}>{l}</button>)}</div>
      <div><div style={{ marginBottom: 6 }}>صورة الكاتيجوري (بتظهر بالصفحة الرئيسية، وبالضغط عليها الزبون بيروح للكاتيجوري)</div>
        {f.id ? <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          {f.image ? <img src={thumb(f.image)} alt="" style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 12, border: '1px solid var(--ln)' }} /> : <span className="mu">ما في صورة (بتظهر صورة أول منتج)</span>}
          <label className="btn o sm" style={{ cursor: 'pointer' }}>{f.image ? 'تغيير' : '+ رفع صورة'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => { pic(e.target.files); e.target.value = ''; }} /></label>
          {f.image && <button type="button" className="btn bad sm" onClick={() => pic(null, true)}>حذف الصورة</button>}</div>
          : <p className="mu">احفظي الكاتيجوري أولاً، وبعدين افتحي "تعديل" وارفعي الصورة.</p>}</div>
      <div className="two"><label>الرسمة المؤقتة (لما ما في صورة)<select value={f.art} onChange={e => set('art', e.target.value)}>{ART.map(a => <option key={a[0]} value={a[0]}>{a[1]}</option>)}</select></label><label>الترتيب<input type="number" min={0} value={f.sort ?? 0} onChange={e => set('sort', Number(e.target.value))} dir="ltr" /></label></div>
      <label className="row" style={{ flexDirection: 'row' }}><input type="checkbox" style={{ width: 'auto' }} checked={f.active ?? true} onChange={e => set('active', e.target.checked)} /> ظاهرة بالمتجر</label>
      {msg && <p className="msg bad" role="alert">{msg}</p>}
      <div className="row"><button className="btn" disabled={busy}>{busy ? 'جاري الحفظ…' : 'حفظ'}</button><button type="button" className="btn o" onClick={() => setF(null)}>إلغاء</button></div>
    </form>}</dialog>
  </>);
}
