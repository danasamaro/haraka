import type { Category, Product, Settings, Zone } from './types';
const API = process.env.API_URL || 'http://localhost:4000';
// Server-side fetches go straight to the API (not through the browser rewrite).
export async function getSettings(): Promise<Settings> {
  try { const r = await fetch(`${API}/api/settings`, { next: { revalidate: 60 } }); if (r.ok) return r.json(); } catch { /* API down: show the page anyway */ }
  return { hero: {}, trust: [], font: 'readex', storeName: 'Haraka', storeNameAr: 'حَرَكة', theme: 'burgundy', accent: '', currency: '$', currencyAfter: false, whatsapp: '', announcement: '', announcementAr: '', freeShipping: 10000, shippingFee: 800, lowStock: 3 };
}
export async function getProduct(slug: string): Promise<Product | null> {
  try { const r = await fetch(`${API}/api/products/${encodeURIComponent(slug)}`, { cache: 'no-store' }); return r.ok ? r.json() : null; } catch { return null; }
}
export async function getProducts(query = ''): Promise<{ items: Product[]; total: number; pageSize: number }> {
  try { const r = await fetch(`${API}/api/products${query ? '?' + query : ''}`, { cache: 'no-store' }); if (r.ok) return r.json(); } catch { /* API down */ }
  return { items: [], total: 0, pageSize: 24 };
}
export async function getCategories(): Promise<Category[]> {
  try { const r = await fetch(`${API}/api/categories`, { next: { revalidate: 60 } }); if (r.ok) return r.json(); } catch { /* API down */ }
  return [];
}
export async function getZones(): Promise<Zone[]> {
  try { const r = await fetch(`${API}/api/shipping-zones`, { next: { revalidate: 60 } }); if (r.ok) return r.json(); } catch { /* API down */ }
  return [];
}
