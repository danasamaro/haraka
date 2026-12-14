// Small, defensive helpers for things we remember on the visitor's device (nothing here is trusted: every read is validated).
const read = <T,>(key: string, ok: (x: unknown) => x is T): T[] => { try { const a = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(a) ? a.filter(ok) : []; } catch { return []; } };
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } };

export type SavedOrder = { number: string; email: string };
const isSaved = (x: unknown): x is SavedOrder => !!x && typeof (x as any).number === 'string' && typeof (x as any).email === 'string';
export const savedOrders = () => read('hk_orders_v1', isSaved).slice(0, 20);
export const saveOrder = (o: SavedOrder) => write('hk_orders_v1', [o, ...savedOrders().filter(x => x.number !== o.number)].slice(0, 20));
export const forgetOrder = (number: string) => write('hk_orders_v1', savedOrders().filter(x => x.number !== number));

const isStr = (x: unknown): x is string => typeof x === 'string' && x.length < 120;
export const recentSlugs = () => read('hk_recent_v1', isStr).slice(0, 8);
export const pushRecent = (slug: string) => write('hk_recent_v1', [slug, ...recentSlugs().filter(x => x !== slug)].slice(0, 8));

// Share a bag as a link: the variant ids and quantities, base64url encoded. The server re-checks everything when the link is opened.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const encodeBag = (lines: { variantId: string; qty: number }[]) => btoa(JSON.stringify(lines.map(l => [l.variantId, l.qty]))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function decodeBag(c: string | null): { variantId: string; qty: number }[] | null {
  try {
    if (!c || c.length > 4000) return null;
    const a = JSON.parse(atob(c.replace(/-/g, '+').replace(/_/g, '/')));
    if (!Array.isArray(a) || a.length === 0 || a.length > 30) return null;
    const out = a.map(p => ({ variantId: String(p?.[0]), qty: Number(p?.[1]) }));
    return out.every(o => UUID.test(o.variantId) && Number.isInteger(o.qty) && o.qty >= 1 && o.qty <= 10) ? out : null;
  } catch { return null; }
}
