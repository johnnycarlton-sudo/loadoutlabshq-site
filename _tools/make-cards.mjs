// Builds the home page's "Our products" card images at exactly the 474 x 232
// size the cards show at, so the browser shows them pixel for pixel. Each is a tighter crop of the same plain screenshot the app's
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

const W = 474;
const H = 232;
const PAD = 12; // tint visible around the screenshot card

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
  const innerH = H - PAD * 2 - 3; // leave room for the bottom bar
  // Fit the crop inside the card, keeping its shape.
  // Never enlarge: a 1:1 capture is the sharpest it can be.
  const scale = Math.min(1, innerW / width, innerH / height);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const shot = await sharp(path.join(SCREENS, source))
    .extract({ left, top, width, height })
    .resize(w, h, { kernel: 'lanczos3' })
    .sharpen({ sigma: 0.6 })
    .png()
    .toBuffer();
  const x = Math.round((W - w) / 2);
  const y = Math.round((H - 3 - h) / 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="${c.bg}"/>
    <rect x="0" y="${H - 3}" width="${W}" height="3" fill="${c.bar}"/>
    <rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h + 2}" rx="4" fill="#FFFFFF" stroke="${c.edge}" stroke-width="1"/>
  </svg>`;
  await sharp(Buffer.from(svg)).composite([{ input: shot, left: x, top: y }]).png().toFile(path.join(SCREENS, out));
  console.log('wrote', out, `(screenshot at ${Math.round(scale * 100)}%)`);
};

// Close-up crops: a card is small, so each shows one telling part of the
// app at about 75% of real size rather than a whole screen too small to read.
await card({ product: 'paceline', source: 'portfolio.png', crop: [40, 165, 600, 270], out: 'paceline-card.png' });
await card({ product: 'readyline', source: 'readyline-backlog.png', crop: [40, 445, 1180, 452], out: 'readyline-card.png' });
await card({ product: 'crossline', source: 'crossline-proof-panel-source.png', crop: [36, 84, 640, 292], out: 'crossline-card.png' });
await card({ product: 'keydate', source: 'keydate-milestones-source.png', crop: [36, 306, 640, 292], out: 'keydate-card.png' });
