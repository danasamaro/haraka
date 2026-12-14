'use client';
import Link from 'next/link';
import type { Settings } from '@/lib/types';
import { useLang } from '@/lib/i18n';
import { fmt } from '@/lib/money';
import { waLink } from '@/lib/whatsapp';
import { Icon } from './Icons';

/** Four short promises, all taken from what the store really does (settings, 10%-off-3 rule, cash on delivery, WhatsApp). */
export function Trust({ s, hasZones }: { s: Settings; hasZones: boolean }) {
  const { t, lang } = useLang(); const ar = lang === 'ar';
  // o(): the owner's text from the admin, else the default
  const o = (i: number, k: 't' | 's', d: string) => { const x = s.trust?.[i]; return ((ar ? x?.[k === 't' ? 'tAr' : 'sAr'] : x?.[k]) ?? '').trim() || d; }; const wa = waLink(s.whatsapp, t('waHello'));
  const ship = hasZones || !(s.freeShipping > 0) ? { a: o(0, 't', t('trustShipZones')), b: o(0, 's', t('trustShipSub')) } : { a: o(0, 't', t('freeFrom', { n: fmt(s.freeShipping) })), b: o(0, 's', t('trustShipSub')) };
  const last = wa ? <a className="tr" href={wa} target="_blank" rel="noopener noreferrer"><Icon n="chat" size={22} /><span><b>{o(3, 't', t('trustSupport'))}</b><small>{o(3, 's', t('trustSupportSub'))}</small></span></a>
    : <Link className="tr" href="/track"><Icon n="pin" size={22} /><span><b>{o(3, 't', t('trustTrack'))}</b><small>{o(3, 's', t('trustTrackSub'))}</small></span></Link>;
  return (
    <section className="trust" aria-label="Store promises">
      <div className="tr"><Icon n="truck" size={22} /><span><b>{ship.a}</b><small>{ship.b}</small></span></div>
      <div className="tr"><Icon n="tag" size={22} /><span><b>{o(1, 't', t('trustMix'))}</b><small>{o(1, 's', t('trustMixSub'))}</small></span></div>
      <div className="tr"><Icon n="cash" size={22} /><span><b>{o(2, 't', t('cod'))}</b><small>{o(2, 's', t('trustCodSub'))}</small></span></div>
      {last}
    </section>
  );
}
