import sharp from 'sharp';

// Every shopper download counts against the free hosting credits, so photos are kept small but sharp.
// Full photo: 1200 px wide (2x what a phone shows), <= ~150 KB.  Thumbnail for lists/cards: 640 px wide, <= ~40 KB.
const encode = async (input, width, budget, steps) => {
  const base = sharp(input, { limitInputPixels: 100e6 }).rotate().resize({ width, withoutEnlargement: true }); // re-encode also strips hidden payloads
  let out;
  for (const quality of steps) { out = await base.clone().webp({ quality, effort: 5, smartSubsample: true }).toBuffer(); if (out.length <= budget) break; }
  return out;
};
export const makeFull = input => encode(input, 1200, 150 * 1024, [80, 74, 68, 62, 56]);
export const makeThumb = input => encode(input, 640, 40 * 1024, [72, 66, 60, 54]);
