// Placeholder garment drawings, so the shop and the 3D rack look right BEFORE you upload photos.
// Once a product has an uploaded image, that image is used instead.
const P: Record<string, string> = {
  tee: 'M30 18 L48 10 Q60 22 72 10 L90 18 L108 40 L92 50 L86 42 L86 112 L34 112 L34 42 L28 50 L12 40 Z',
  tank: 'M40 10 Q60 30 80 10 L88 14 L84 50 L88 112 L32 112 L36 50 L32 14 Z',
  hoodie: 'M34 20 Q60 4 86 20 L110 44 L96 58 L88 50 L88 112 L32 112 L32 50 L24 58 L10 44 Z',
  jacket: 'M32 16 L52 8 L60 20 L68 8 L88 16 L112 44 L98 60 L90 52 L90 114 L30 114 L30 52 L22 60 L8 44 Z',
  shorts: 'M30 20 L90 20 L96 78 L66 78 L60 52 L54 78 L24 78 Z',
  leggings: 'M32 12 L88 12 L92 60 L78 116 L64 116 L60 50 L56 116 L42 116 L28 60 Z',
  shoes: 'M10 70 Q10 56 24 54 L52 52 L66 40 Q76 52 96 58 Q112 62 112 76 L112 82 L10 82 Z',
  accessory: 'M30 40 Q60 8 90 40 L90 96 L30 96 Z',
};
export const artSrc = (type: string, hex: string) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130" width="480" height="520"><path d="${P[type] ?? P.tee}" fill="${hex}" stroke="rgba(0,0,0,.18)" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
};
export const productImage = (p: { images: string[]; type: string; variants: { hex: string }[] }) => p.images[0] ?? artSrc(p.type, p.variants[0]?.hex ?? '#BDBDB8');
/** Small copy of an uploaded photo for cards, lists and cart rows (the full photo is for the product page). Anything else passes through. */
export const thumb = (u: string) => u.replace(/^(\/uploads\/[0-9a-f-]{36})\.webp$/, '$1-s.webp');
