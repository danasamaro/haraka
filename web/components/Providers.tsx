'use client';
import { LangProvider, type Lang } from '@/lib/i18n';
import { CartProvider } from '@/lib/cart';
import { WishProvider } from '@/lib/wishlist';
export function Providers({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangProvider initial={lang}><CartProvider><WishProvider>{children}</WishProvider></CartProvider></LangProvider>;
}
