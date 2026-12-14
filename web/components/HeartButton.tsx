'use client';
import { useWish } from '@/lib/wishlist';
import { useLang } from '@/lib/i18n';
export function HeartButton({ slug, className = '' }: { slug: string; className?: string }) {
  const w = useWish(); const { t } = useLang(); const on = w.has(slug);
  return <button type="button" className={'heart ' + className} aria-pressed={on} aria-label={on ? t('unsave') : t('save')} title={on ? t('unsave') : t('save')} onClick={e => { e.preventDefault(); e.stopPropagation(); w.toggle(slug); }}>{on ? '♥' : '♡'}</button>;
}
