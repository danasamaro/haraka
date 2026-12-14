'use client';
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
const KEY = 'hk_wish_v1', MAX = 24;
type Ctx = { slugs: string[]; has: (s: string) => boolean; toggle: (s: string) => void };
const W = createContext<Ctx>(null as any);
export const useWish = () => useContext(W);
export function WishProvider({ children }: { children: ReactNode }) {
  const [slugs, setSlugs] = useState<string[]>([]); const [ready, setReady] = useState(false);
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(s)) setSlugs(s.filter(x => typeof x === 'string').slice(0, MAX)); } catch { /* ignore */ } setReady(true); }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(slugs)); } catch { /* private mode */ } }, [slugs, ready]);
  const toggle = useCallback((s: string) => setSlugs(l => (l.includes(s) ? l.filter(x => x !== s) : [s, ...l].slice(0, MAX))), []);
  return <W.Provider value={{ slugs, has: s => slugs.includes(s), toggle }}>{children}</W.Provider>;
}
