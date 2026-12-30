// Builds the website's "highlight" images for Paceline and Readyline
// (1840 x 900): a headline and a short line of detail on the left, and the
// important part of a product screenshot on a white card on the right.
// They match Crossline's website images (made by Crossline's own
// make-highlights.mjs with WEB=1): no product logo in the image, because
// the page around it already shows the logo.
//
// Sources: the plain screenshots in assets/screens/ (portfolio.png,
// team-timeline.png and so on), captured from the development apps on the
// test site with the placeholder name "Alex Morgan". They are kept so the
// images can be rebuilt; the pages now show the *-highlight.png files.
//
// The folder starts with "_" so GitHub Pages (Jekyll) does not publish it.
// Not part of any app. Uses sharp, opentype.js and the Sora / IBM Plex
// fonts already installed beside Paceline's image script, so nothing new is
// installed. Run from anywhere:  node _tools/make-highlights.mjs
import path from 'node:path';
import { createRequire } from 'node:module';

// The app's repo folder keeps its old name (C:/Dev/loadline); only the product is now Paceline.
const PACELINE_IMAGES = 'C:/Dev/loadline/docs/marketplace/images';
const require = createRequire(path.join(PACELINE_IMAGES, 'make-images.mjs'));
const sharp = require('sharp');
const opentype = require('opentype.js');

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const SCREENS = path.join(HERE, '..', 'assets', 'screens');
const font = (pkg, file) => opentype.loadSync(path.join(PACELINE_IMAGES, 'node_modules', '@fontsource', pkg, 'files', file));
const SORA_BOLD = font('sora', 'sora-latin-700-normal.woff');
const PLEX = font('ibm-plex-sans', 'ibm-plex-sans-latin-400-normal.woff');

// Layout is drawn in 1840 x 900 "design units", then rendered straight to
// OUT_W x OUT_H, the size the product pages show the image at on a wide
// screen (see .shots / .float in styles.css). The text is vector, so it is
// sharp at any size; the app screenshot is resized only once, straight to
// its final pixels, and never enlarged (a 1:1 capture is the sharpest it
// can be). Rendering at 1840 and letting the browser shrink it to ~1086 px
// shrank the app twice and made it look soft.
const W = 1840;
const H = 900;
const OUT_W = 1440;
const OUT_H = Math.round((H * OUT_W) / W); // 704
const S = OUT_W / W; // design units -> output pixels
const INK = '#1E1E24';
const SOFT = '#55556A';
const CORAL = '#FF6B4A'; // the Loadout Labs line under every headline

// Each product keeps its own colour: a pale page tint and a bottom bar.
const PRODUCTS = {
  paceline: { bg: '#F2F5FF', bar: '#2F5BEA', edge: '#DCE3FB', shadow: '#2F5BEA' },
  readyline: { bg: '#EEFAF5', bar: '#0E9F6E', edge: '#D3EFE3', shadow: '#0E9F6E' },
  crossline: { bg: '#F6F2FF', bar: '#7C3AED', edge: '#E4DAFB', shadow: '#7C3AED' },
  keydate: { bg: '#FBF6EA', bar: '#C98A0B', edge: '#F0E3C4', shadow: '#C98A0B' },
};

/** Text as outline paths, wrapped to a width. */
const lines = (f, str, x, y, size, maxWidth, leading) => {
  const words = str.split(' ');
  const out = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (f.getAdvanceWidth(next, size) > maxWidth && line) {
      out.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  out.push(line);
  return { d: out.map((l, i) => f.getPath(l, x, y + i * leading, size).toPathData(2)).join(' '), count: out.length };
};

/** The left-hand text: coral line, headline and detail, centred vertically. */
const textColumn = (headline, detail, width) => {
  const headCount = lines(SORA_BOLD, headline, 0, 0, 52, width, 64).count;
  const subCount = lines(PLEX, detail, 0, 0, 26, width, 40).count;
  const blockHeight = 100 + (headCount - 1) * 64 + 36 + subCount * 40;
  const ruleY = Math.round((H - blockHeight) / 2);
  const head = lines(SORA_BOLD, headline, 80, ruleY + 100, 52, width, 64);
  const sub = lines(PLEX, detail, 80, ruleY + 100 + head.count * 64 + 36, 26, width, 40);
  return `<rect x="80" y="${ruleY}" width="72" height="8" rx="4" fill="${CORAL}"/>
    <path d="${head.d}" fill="${INK}"/>
    <path d="${sub.d}" fill="${SOFT}"/>`;
};

// Every card on every product page is the same size and shows the app at the
// same scale (owner 2026-12-10: consistent look and sizing across pages).
// Each card shows a window of the app VIEW_W x VIEW_H CSS pixels, so text in
// every screenshot appears the same size. A source captured at a different
// pixel density says so with `density` (source pixels per CSS pixel). If the
// source runs out before the window is full, the rest is page-white.
const VIEW_W = 1240; // CSS px of app shown across the card
const VIEW_H = 620; // CSS px of app shown down the card
const APP_SCALE = 0.76; // output px per CSS px (never above a source's density)
const CARD_PX_W = Math.round(VIEW_W * APP_SCALE); // 942
const CARD_PX_H = Math.round(VIEW_H * APP_SCALE); // 471
const CARD_W = CARD_PX_W / S; // design units
const CARD_H = CARD_PX_H / S;

/**
 * Builds one image.
 * @param {object} spec
 * @param {string} spec.product - paceline, readyline, crossline or keydate (colours)
 * @param {string} spec.source - screenshot file in assets/screens
 * @param {number[]} spec.view - [left, top] in source pixels of the window shown
 * @param {number} [spec.density=1] - source pixels per CSS pixel
 * @param {number} [spec.width] - narrower window (source px) for a panel that
 *   stands alone; it is centred on page-white at the same scale
 * @param {string} spec.out - file written to assets/screens
 */
const build = async ({ product, source, view, density = 1, width: narrow, headline, detail, out }) => {
  const colours = PRODUCTS[product];
  const file = path.join(SCREENS, source);
  const meta = await sharp(file).metadata();
  const [left, top] = view;
  // The window in source pixels, trimmed to what the source has.
  const wantW = Math.round(VIEW_W * density);
  const wantH = Math.round(VIEW_H * density);
  const width = Math.min(narrow || wantW, meta.width - left);
  const height = Math.min(wantH, meta.height - top);
  if (APP_SCALE > density) throw new Error(`${source}: would be enlarged`);
  const shown = {
    // Never a pixel over the card: a fractional density can round up.
    w: Math.min(CARD_PX_W, Math.round(width * APP_SCALE / density)),
    h: Math.min(CARD_PX_H, Math.round(height * APP_SCALE / density)),
  };
  const part = await sharp(file)
    .extract({ left, top, width, height })
    .resize(shown.w, shown.h, { kernel: 'lanczos3' })
    .sharpen({ sigma: 0.5 })
    .png()
    .toBuffer();
  // Fill the card: the app part top-left, page-white for any remainder.
  const shot = await sharp({ create: { width: CARD_PX_W, height: CARD_PX_H, channels: 3, background: '#FFFFFF' } })
    .composite([{ input: part, left: narrow ? Math.round((CARD_PX_W - shown.w) / 2) : 0, top: 0 }])
    .png()
    .toBuffer();
  const x = W - 72 - CARD_W;
  const y = (H - CARD_H) / 2;
  const px = { x: Math.round(x * S), y: Math.round(y * S) };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OUT_W}" height="${OUT_H}" viewBox="0 0 ${W} ${H}">
    <defs><filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="${colours.shadow}" flood-opacity="0.16"/></filter></defs>
    <rect width="${W}" height="${H}" fill="${colours.bg}"/>
    <rect x="0" y="${H - 10}" width="${W}" height="10" fill="${colours.bar}"/>
    ${textColumn(headline, detail, x - 80 - 70)}
    <rect x="${x - 14}" y="${y - 14}" width="${CARD_W + 28}" height="${CARD_H + 28}" rx="18" fill="#FFFFFF" stroke="${colours.edge}" stroke-width="2" filter="url(#s)"/>
  </svg>`;
  await sharp(Buffer.from(svg))
    .composite([{ input: shot, left: px.x, top: px.y }])
    .png()
    .toFile(path.join(SCREENS, out));
  const cut = [!narrow && wantW > width && 'right', wantH > height && 'bottom'].filter(Boolean);
  console.log('wrote', out, cut.length ? `(source ends at ${cut.join(' and ')}, filled white)` : '');
};

/* Paceline ------------------------------------------------------------------ */

await build({
  product: 'paceline',
  source: 'portfolio.png',
  view: [28, 4],
  density: 1.4375, // captured at 1280 CSS px wide, enlarged to 1840
  headline: 'Rank the portfolio and know why',
  detail: 'Projects ranked by an adjustable priority score, each with its status, expected finish and confidence, and what to watch out for.',
  out: 'portfolio-highlight.png',
});

await build({
  product: 'paceline',
  source: 'team-timeline.png',
  view: [28, 4],
  density: 1.4375, // captured at 1280 CSS px wide, enlarged to 1840
  headline: 'Start dates you can defend',
  detail: "When each team is free, from committed work in Jira and queued work in rank order, with the epic that decides each date.",
  out: 'team-timeline-highlight.png',
});

await build({
  product: 'paceline',
  source: 'team-view.png',
  view: [28, 4],
  density: 1.4375, // captured at 1280 CSS px wide, enlarged to 1840
  headline: 'Every team, one clear answer',
  detail: 'When the team is ready for new work, its next free time and what ends it, the specialists it relies on, and free days by month.',
  out: 'team-view-highlight.png',
});

await build({
  product: 'paceline',
  source: 'project-view.png',
  view: [28, 4],
  density: 1.4375, // captured at 1280 CSS px wide, enlarged to 1840
  headline: 'Status with evidence, not opinion',
  detail: 'Every epic in a project with its dates, confidence and status, and the evidence behind each rating.',
  out: 'project-view-highlight.png',
});

/* Readyline ----------------------------------------------------------------- */

await build({
  product: 'readyline',
  source: 'readyline-backlog.png',
  view: [28, 4],
  density: 1.4375, // captured at 1280 CSS px wide, enlarged to 1840
  headline: 'A backlog that is ready, or says why not',
  detail: 'Every feature and story shows whether it is ready, or the gaps and open questions that stop it, before it reaches Sprint Planning.',
  out: 'readyline-backlog-highlight.png',
});

await build({
  product: 'readyline',
  source: 'readyline-readiness-check.png',
  view: [930, 230],
  width: 885, // the Definition of Ready panel alone
  headline: "Your team's Definition of Ready, checked for you",
  detail: 'Each story is checked against the team\'s own rules. A gap is resolved, or waived by a named person with a reason.',
  out: 'readyline-readiness-check-highlight.png',
});

await build({
  product: 'readyline',
  source: 'readyline-review-and-push.png',
  view: [28, 4],
  density: 1.4375, // captured at 1280 CSS px wide, enlarged to 1840
  headline: 'Only ready work crosses the line',
  detail: "Work that isn't ready stays left of the line. The team's Readiness approvers approve what is ready, then push it to Jira as themselves.",
  out: 'readyline-review-and-push-highlight.png',
});

await build({
  product: 'readyline',
  source: 'readyline-ready-at-planning.png',
  view: [28, 4],
  density: 1.4375, // captured at 1280 CSS px wide, enlarged to 1840
  headline: 'Approved, pushed, then measured',
  detail: 'How much work was really ready when each sprint was planned, so the team can see whether readiness is improving.',
  out: 'readyline-ready-at-planning-highlight.png',
});

/* Crossline ----------------------------------------------------------------- */

await build({
  product: 'crossline',
  source: 'crossline-proof-panel-source.png',
  view: [30, 5],
  headline: 'Every acceptance criterion tied to its proof',
  detail: 'Test reports, linked tests, links someone vouches for and reviewer sign-offs sit beside each criterion, so the approver sees what was proved and by whom.',
  out: 'crossline-proof-panel.png',
});

await build({
  product: 'crossline',
  source: 'crossline-done-gate-source.png',
  view: [30, 275],
  headline: 'Nothing crosses the Done line until it is proved',
  detail: "Add Crossline's Done gate to a workflow and Jira refuses the move until the team's named Done approver has approved the work item.",
  out: 'crossline-done-gate.png',
});

await build({
  product: 'crossline',
  source: 'crossline-waiting-on-me-source.png',
  view: [30, 20],
  headline: 'A queue for approvers, not just a gate',
  detail: 'Waiting on me lists work items with all their proof in, approvals that went out of date, and anything moved to Done without proof, across every team.',
  out: 'crossline-waiting-on-me.png',
});

await build({
  product: 'crossline',
  source: 'crossline-hero-source.png',
  view: [30, 5],
  headline: 'Proof you can count, team by team',
  detail: 'How many acceptance criteria were proved, waived or still open each month, for every team using Crossline.',
  out: 'crossline-hero.png',
});

/* Keydate ------------------------------------------------------------------- */

await build({
  product: 'keydate',
  source: 'keydate-what-moved-source.png',
  view: [28, 4],
  density: 1.4375, // captured at 1280 CSS px wide, enlarged to 1840
  headline: "What moved, day by day",
  detail: "Every target and expected date that moved, newest first, with what each change did to the milestone.",
  out: 'keydate-hero.png',
});

await build({
  product: 'keydate',
  source: 'keydate-milestones-source.png',
  view: [20, 60],
  headline: "A date you can defend",
  detail: "Every cross-team milestone forecast from the dates already in Jira. Late, At risk and On track come with the items and dates that decide them.",
  out: 'keydate-milestones.png',
});

await build({
  product: 'keydate',
  source: 'keydate-blocker-source.png',
  view: [300, 0],
  headline: "See the blocker before it bites",
  detail: "Keydate follows \"Blocks\" links across the work. Each blocker shows how many working days late it is and what it holds up, with progress team by team below.",
  out: 'keydate-milestone-why.png',
});

await build({
  product: 'keydate',
  source: 'keydate-timeline-source.png',
  view: [28, 4],
  density: 1.4375, // captured at 1280 CSS px wide, enlarged to 1840
  headline: "One date for everyone",
  detail: "Every milestone on one timeline: the gold target, a bar to the forecast, and today, so every team works to the same date.",
  out: 'keydate-timeline.png',
});
