// Generates the captioned Play Store screenshots (1296x2304, 9:16).
//
// A script rather than hand-made images, like feature-graphic-source.js
// beside it: when a screen changes, retake the plain capture in
// images/screenshots/ and run this again.
//
// What Play asks for (Play Console Help, "Add preview assets", read
// 2026-12-23): 9:16 at 1080x1920 or larger to be eligible for
// recommendation, no alpha channel, real screens rather than a device
// frame, and a tagline under 20% of the image. So each one is the
// capture at its own pixel size (1080 of the 1296 wide, never scaled),
// with the status bar cut off the top and the rest running off the
// bottom edge, and one short line above it.
//
// Needs a Chromium and a Roboto font file (the app's own typeface on
// Android; fonts.google.com, or /system/fonts on an emulator), neither
// of them committed, and pngjs:
//   npm install pngjs
//   CHROME=/path/to/chrome ROBOTO=/path/to/Roboto-Regular.ttf \
//     node assets/store-screenshots-source.js assets/images/store

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { PNG } = require('pngjs');

const OUT = process.argv[2] || path.join(__dirname, 'images', 'store');
const SHOTS = path.join(__dirname, 'images', 'screenshots');
const { CHROME, ROBOTO } = process.env;
if (!CHROME || !ROBOTO) throw new Error('set CHROME and ROBOTO -- see the top of this file');

const W = 1296;
const H = 2304;
const STATUS_BAR = 63; // px of the capture, cut off the top
const CAPTION_H = 400; // 17% of the image; Play's limit for a tagline is 20%

// The same navy as the feature graphic and the icon.
const NAVY_TOP = '#1b3661';
const NAVY_BOTTOM = '#092144';

// In upload order. The first two or three are what most people see.
const SET = [
  ['01-dashboard', 'See where you stand,<br>and where you’re headed'],
  ['02-horizon-chart', 'Your net worth,<br>25 years out'],
  ['10-compare-scenarios', 'Ask “what if?”<br>and compare the answers'],
  ['05-goal', 'Plan for college,<br>retirement, or a cabin'],
  ['11-accounts-by-year', 'Every account,<br>every year'],
  ['03-year-by-section', 'See what moved<br>each balance'],
  ['04-recorded-vs-projected', 'What’s real, kept apart<br>from what’s projected'],
  ['12-dashboard-dark', 'No login. No cloud.<br>It stays on your phone'],
];

const url = (file) => 'file://' + path.resolve(file);
const page = (shot, caption) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: R; src: url("${url(ROBOTO)}"); font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; }
body { width: ${W}px; height: ${H}px; overflow: hidden; font-family: R;
  background: linear-gradient(160deg, ${NAVY_TOP}, ${NAVY_BOTTOM}); }
h1 { height: ${CAPTION_H}px; display: flex; align-items: center; justify-content: center;
  text-align: center; color: #fff; font-size: 92px; line-height: 1.18; font-weight: 600; letter-spacing: -1px; }
div { width: 1080px; height: ${H - CAPTION_H}px; margin: 0 auto; border-radius: 44px 44px 0 0;
  overflow: hidden; box-shadow: 0 0 0 2px rgba(255,255,255,.14), 0 24px 90px rgba(0,0,0,.45); }
img { display: block; margin-top: -${STATUS_BAR}px; }
</style><h1><span>${caption}</span></h1><div><img src="${url(path.join(SHOTS, shot + '.png'))}"></div>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'store-shots-'));
fs.mkdirSync(OUT, { recursive: true });
SET.forEach(([shot, caption], index) => {
  const html = path.join(tmp, `${shot}.html`);
  const raw = path.join(tmp, `${shot}.png`);
  fs.writeFileSync(html, page(shot, caption));
  execFileSync(CHROME, ['--headless', '--no-sandbox', '--hide-scrollbars', '--allow-file-access-from-files',
    `--user-data-dir=${path.join(tmp, 'profile')}`, `--window-size=${W},${H}`, `--screenshot=${raw}`, url(html)],
    { stdio: 'ignore' });
  const png = PNG.sync.read(fs.readFileSync(raw));
  if (png.width !== W || png.height !== H) throw new Error(`${shot}: got ${png.width}x${png.height}`);
  const name = `${index + 1}-${shot.replace(/^\d+-/, '')}.png`;
  // colorType 2 is RGB: Play rejects an alpha channel.
  fs.writeFileSync(path.join(OUT, name), PNG.sync.write(png, { colorType: 2, deflateLevel: 9 }));
  console.log(`wrote ${name}`);
});
fs.rmSync(tmp, { recursive: true });
