/** wa.me link from the number the owner typed in the admin. Digits only, so nothing else can end up in the URL. */
export function waLink(number: string | undefined, text: string): string | null {
  const d = (number ?? '').replace(/\D/g, '');
  return /^[1-9]\d{7,14}$/.test(d) ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : null;
}
