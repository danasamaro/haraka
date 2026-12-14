/** Default homepage wording (general clothing store). The owner can replace any of these from the admin: Settings. */
export const HERO = {
  kicker: 'New collection', kickerAr: 'المجموعة الجديدة',
  a: 'Style that feels like you.', aAr: 'ستايل بيشبهك.',
  b: 'Pieces for every day.', bAr: 'قطع لكل يوم.',
  p: 'Fresh pieces in colours and fits you will love. Spin the cards, tap a piece, or search the shop.', pAr: 'قطع جديدة بألوان وقصّات بتحبيها. لفّي الكاردس، اضغطي على قطعة، أو ابحثي بالمتجر.',
};
export type HeroText = Partial<Record<keyof typeof HERO, string>>;
export type TrustText = { t?: string; tAr?: string; s?: string; sAr?: string };
