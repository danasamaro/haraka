import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import './globals.css';
import { Providers } from '@/components/Providers';
import type { Lang } from '@/lib/i18n';
import { getSettings } from '@/lib/server';
import { fontHref, themeCss } from '@/lib/theme';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings(), en = s.storeName, ar = s.storeNameAr;
  return { title: { default: ar && ar !== en ? `${ar} · ${en}` : en, template: `%s · ${en}` }, description: 'Online clothing store. متجر ملابس أونلاين.' };
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  const lang: Lang = (await cookies()).get('hk_lang')?.value === 'en' ? 'en' : 'ar'; // Arabic by default; change here if you prefer English
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss(settings.theme, settings.accent, settings.font, lang) }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {fontHref(settings.font) && <link rel="stylesheet" href={fontHref(settings.font)} />}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500&family=Inter:wght@300;400;500;600&family=Readex+Pro:wght@300;400;500;600&display=swap" />
      </head>
      <body><Providers lang={lang}>{children}</Providers></body>
    </html>
  );
}
