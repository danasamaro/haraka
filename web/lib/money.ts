// The currency symbol comes from the store settings (admin > Settings). The shells set it once per render; every price goes through fmt().
let cfg = { sym: '$', after: false };
export const setMoney = (sym: string | undefined, after: boolean | undefined) => { cfg = { sym: sym?.trim() || '$', after: !!after }; };
/** Prices are integers in the smallest unit (cents) everywhere in the API. */
export const fmt = (cents: number) => {
  const n = cents / 100;
  const s = Number.isInteger(n) ? String(n) : n.toFixed(2);
  return cfg.after ? `${s} ${cfg.sym}` : `${cfg.sym}${s}`;
};
/** Admin inputs are typed as 12.50 and sent as 1250. */
export const toCents = (v: string | number) => Math.round(parseFloat(String(v).replace(',', '.')) * 100) || 0;
export const fromCents = (c: number) => (c / 100).toString();
