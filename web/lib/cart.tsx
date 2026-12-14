'use client';
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { CartLine, Product, Variant } from './types';

type Ctx = { lines: CartLine[]; count: number; subtotal: number; open: boolean; setOpen: (b: boolean) => void; add: (p: Product, v: Variant) => void; setQty: (id: string, q: number) => void; remove: (id: string) => void; clear: () => void; replace: (l: CartLine[]) => void };
const C = createContext<Ctx>(null as any);
export const useCart = () => useContext(C);
const KEY = 'hk_cart_v1';

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(s)) setLines(s); } catch { /* ignore */ } setReady(true); }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private mode */ } }, [lines, ready]);
  const add = useCallback((p: Product, v: Variant) => {
    setLines(ls => {
      const i = ls.findIndex(l => l.variantId === v.id);
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, qty: Math.min(l.qty + 1, 10, v.stock) } : l));
      return [...ls, { variantId: v.id, qty: 1, slug: p.slug, name: p.name, nameAr: p.nameAr, size: v.size, color: v.color, colorAr: v.colorAr, hex: v.hex, price: p.price, type: p.type, image: p.images[0] ?? null, stock: v.stock }];
    });
    setOpen(true);
  }, []);
  const setQty = useCallback((id: string, q: number) => setLines(ls => ls.map(l => (l.variantId === id ? { ...l, qty: Math.max(1, Math.min(q, 10, l.stock || 10)) } : l))), []);
  const remove = useCallback((id: string) => setLines(ls => ls.filter(l => l.variantId !== id)), []);
  const clear = useCallback(() => setLines([]), []);
  const count = lines.reduce((a, l) => a + l.qty, 0);
  const subtotal = lines.reduce((a, l) => a + l.qty * l.price, 0);
  return <C.Provider value={{ lines, count, subtotal, open, setOpen, add, setQty, remove, clear, replace: setLines }}>{children}</C.Provider>;
}
