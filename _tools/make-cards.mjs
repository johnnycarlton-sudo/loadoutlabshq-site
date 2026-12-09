// Builds the home page's "Our products" card images (948 x 464, twice the
// 474 x 232 size the cards show at, so they stay sharp on high-density
// screens). Each is a tighter crop of the same plain screenshot the app's
// page uses, on the product's tint, with no headline: the card already
// names the product and says what it does. Resized once, with a sharp
// filter, so the browser does not have to shrink a 1840 px image to a
// quarter of its size (which made the cards look soft).
//
// Not part of any app. Run from anywhere:  node _tools/make-cards.mjs
import path from 'node:path';
import { createRequire } from 'node:module';

const PACELINE_IMAGES = 'C:/Dev/loadline/docs/marketplace/images';
const require = createRequire(path.join(PACELINE_IMAGES, 'make-images.mjs'));
const sharp = require('sharp');

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const SCREENS = path.join(HERE, '..', 'assets', 'screens');

const W = 948;
const H = 464;
const PAD = 22; // tint visible around the screenshot card

const PRODUCTS = {
  paceline: { bg: '#F2F5FF', bar: '#2F5BEA', edge: '#DCE3FB' },
  readyline: { bg: '#EEFAF5', bar: '#0E9F6E', edge: '#D3EFE3' },
  crossline: { bg: '#F6F2FF', bar: '#7C3AED', edge: '#E4DAFB' },
  keydate: { bg: '#FBF6EA', bar: '#C98A0B', edge: '#F0E3C4' },
};

/** One card image: the crop fills a white card inset on the product tint. */
const card = async ({ product, source, crop, out }) => {
  const c = PRODUCTS[product];
  const [left, top, width, height] = crop;
  const innerW = W - PAD * 2;
  const innerH = H - PAD * 2 - 6; // leave room for the bottom bar
  // Fit the crop inside the card, keeping its shape.
  const scale = Math.min(innerW / width, innerH / height);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const shot = await sharp(path.join(SCREENS, source))
    .extract({ left, top, width, height })
    .resize(w, h, { kernel: 'lanczos3' })
    .sharpen({ sigma: 0.6 })
    .png()
    .toBuffer();
  const x = Math.round((W - w) / 2);
  const y = Math.round((H - 6 - h) / 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="${c.bg}"/>
    <rect x="0" y="${H - 6}" width="${W}" height="6" fill="${c.bar}"/>
    <rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h + 2}" rx="6" fill="#FFFFFF" stroke="${c.edge}" stroke-width="2"/>
  </svg>`;
  await sharp(Buffer.from(svg)).composite([{ input: shot, left: x, top: y }]).png().toFile(path.join(SCREENS, out));
  console.log('wrote', out, `(screenshot at ${Math.round(scale * 100)}%)`);
};

await card({ product: 'paceline', source: 'portfolio.png', crop: [40, 225, 1310, 630], out: 'paceline-card.png' });
await card({ product: 'readyline', source: 'readyline-backlog.png', crop: [20, 160, 1300, 640], out: 'readyline-card.png' });
await card({ product: 'crossline', source: 'crossline-hero-source.png', crop: [30, 60, 1300, 640], out: 'crossline-card.png' });
await card({ product: 'keydate', source: 'keydate-timeline-source.png', crop: [30, 150, 1560, 680], out: 'keydate-card.png' });
