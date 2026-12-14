import type { Settings } from './types';
export type Font = { name: string; nameAr: string; ar: [string, string]; en: [string, string]; gf: string }; // [heading, body]
export type Preset = { name: string; nameAr: string; bg: string; sf: string; ink: string; mu: string; ac: string; ln: string };
/** Colour themes the owner can pick in the admin (Settings). The optional accent colour overrides the preset's accent. */
export const THEMES: Record<string, Preset> = {
  burgundy: { name: 'Burgundy', nameAr: 'عنابي', bg: '#FBF7F3', sf: '#F4EAE3', ink: '#2A1215', mu: '#7A6A68', ac: '#5C1D26', ln: '#E7DAD2' },
  sand: { name: 'Sand & mauve', nameAr: 'رملي وموف', bg: '#FAF7F4', sf: '#F1E9E4', ink: '#231C1D', mu: '#7C706D', ac: '#7A5560', ln: '#E6DCD5' },
  forest: { name: 'Forest', nameAr: 'أخضر غامق', bg: '#F7F8F4', sf: '#E9EDE3', ink: '#1B2A22', mu: '#67716A', ac: '#2F5D46', ln: '#DCE2D6' },
  navy: { name: 'Navy', nameAr: 'كحلي', bg: '#F6F8FB', sf: '#E8EEF5', ink: '#14213D', mu: '#627088', ac: '#1F3A68', ln: '#D9E1EC' },
  mono: { name: 'Black & white', nameAr: 'أبيض وأسود', bg: '#FAFAFA', sf: '#EFEFEF', ink: '#111111', mu: '#707070', ac: '#111111', ln: '#E2E2E2' },
};
const HEX = /^#[0-9a-f]{6}$/i;
const readable = (hex: string) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? '#1A1A1A' : '#FBF7F3'; }; // text colour that stays readable on the accent
/** CSS variables for a theme. Only known preset names and a strict #rrggbb hex ever reach the stylesheet. */
export function themeVars(theme?: string, accent?: string): Record<string, string> {
  const p = THEMES[theme ?? ''] ?? THEMES.burgundy, ac = accent && HEX.test(accent) ? accent : p.ac;
  return { '--bg': p.bg, '--sf': p.sf, '--ink': p.ink, '--mu': p.mu, '--ac': ac, '--aci': readable(ac), '--ln': p.ln };
}
export const themeCss = (theme?: string, accent?: string, font?: string, lang: 'ar' | 'en' = 'ar') => ':root{' + Object.entries({ ...themeVars(theme, accent), ...fontVars(font, lang) }).map(([k, v]) => `${k}:${v}`).join(';') + '}';
export const storeName = (s: Pick<Settings, 'storeName' | 'storeNameAr'>, lang: 'ar' | 'en') => (lang === 'ar' ? s.storeNameAr || s.storeName : s.storeName || s.storeNameAr) || 'Store';

/** Font presets. `gf` is the Google Fonts query added to the page (empty = already loaded). */
export const FONTS: Record<string, Font> = {
  readex: { name: 'Modern', nameAr: 'عصري', ar: ['Readex Pro', 'Readex Pro'], en: ['Inter', 'Inter'], gf: '' },
  elegant: { name: 'Elegant', nameAr: 'أنيق', ar: ['El Messiri', 'Readex Pro'], en: ['Playfair Display', 'Inter'], gf: 'El+Messiri:wght@500;600;700' },
  cairo: { name: 'Cairo', nameAr: 'القاهرة', ar: ['Cairo', 'Cairo'], en: ['Poppins', 'Poppins'], gf: 'Cairo:wght@400;600;700&family=Poppins:wght@400;500;600;700' },
  tajawal: { name: 'Tajawal', nameAr: 'تجوّل', ar: ['Tajawal', 'Tajawal'], en: ['Montserrat', 'Montserrat'], gf: 'Tajawal:wght@400;500;700&family=Montserrat:wght@400;500;600;700' },
  soft: { name: 'Soft', nameAr: 'ناعم', ar: ['IBM Plex Sans Arabic', 'IBM Plex Sans Arabic'], en: ['DM Sans', 'DM Sans'], gf: 'IBM+Plex+Sans+Arabic:wght@400;500;600&family=DM+Sans:wght@400;500;700' },
};
export const fontOf = (k?: string) => FONTS[k ?? ''] ?? FONTS.readex;
/** CSS variables for the chosen font in the current language (names come only from the table above). */
export const fontVars = (k: string | undefined, lang: 'ar' | 'en') => { const f = fontOf(k)[lang]; return { '--fh': `"${f[0]}"`, '--fb': `"${f[1]}"` } as Record<string, string>; };
export const fontHref = (k?: string) => { const g = fontOf(k).gf; return g ? `https://fonts.googleapis.com/css2?family=${g}&display=swap` : ''; };
