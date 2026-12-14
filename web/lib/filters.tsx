'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';

type Patch = { q?: string; activity?: string; cat?: string };
type F = { q: string; activity: string; cat: string; setQ: (v: string) => void; setActivity: (v: string) => void; setCat: (v: string) => void; go: (p: Patch) => void };
const C = createContext<F>(null as any);
export const useFilters = () => useContext(C);

/** Shared by the hero search, the collection tiles and the shop grid, so a tap on "Yoga" filters the shop below. */
export function FilterProvider({ children, cat: startCat = '' }: { children: ReactNode; cat?: string }) {
  const [q, setQ] = useState(''), [activity, setActivity] = useState(''), [cat, setCat] = useState(startCat);
  const go = (p: Patch) => {
    setQ(p.q ?? ''); setActivity(p.activity ?? ''); setCat(p.cat ?? '');
    requestAnimationFrame(() => document.getElementById('shop')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }));
  };
  return <C.Provider value={{ q, activity, cat, setQ, setActivity, setCat, go }}>{children}</C.Provider>;
}
