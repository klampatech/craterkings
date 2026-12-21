// Regression test: the title screen's start button must work with the mouse.
//
// Two bugs are covered:
//   A. duplicate element id — the lobby's "Start match" button shared id="btnStart"
//      with the title button, so getElementById() resolved to the title button and the
//      lobby's handler overwrote the title's handler. Clicking did nothing.
//   B. the global `button:hover { transform: translateY(-2px) }` rule clobbered
//      `.title-press { transform: translateX(-50%) }`, so the button jumped right on
//      hover; on mousedown the :active rule restored the centring translate, the button
//      snapped back, and a mouseup in the right third of the old box landed outside the
//      button — so no click event fired.
//
// Run:  node test/ui-title.mjs
// Exits non-zero on the first failure.
import puppeteer from 'puppeteer-core';

const URL = process.env.CK_URL || 'http://localhost:3702';
const failures = [];
const ok = (m) => console.log('  ✓ ' + m);
const bad = (m) => { failures.push(m); console.log('  ✗ ' + m); };

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});

try {
  const page = await browser.newPage();
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.waitForSelector('#title:not(.hidden)');

  console.log('\n1. no duplicate element ids');
  const dupes = await page.evaluate(() => {
    const seen = new Map();
    for (const el of document.querySelectorAll('[id]')) {
      seen.set(el.id, (seen.get(el.id) || 0) + 1);
    }
    return [...seen.entries()].filter(([, n]) => n > 1).map(([id, n]) => `${id} ×${n}`);
  });
  if (dupes.length) bad(`duplicate ids on the title screen: ${dupes.join(', ')}`);
  else ok('no duplicate ids');

  console.log('\n2. hovering must not move the button');
  const before = await page.$eval('#btnStart', el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.hover('#btnStart');
  await new Promise(r => setTimeout(r, 300));
  const after = await page.$eval('#btnStart', el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  if (Math.abs(after.x - before.x) > 1 || Math.abs(after.y - before.y) > 1) {
    bad(`the button moved on hover: x ${before.x} → ${after.x}, y ${before.y} → ${after.y}`);
  } else {
    ok(`the button stayed put at x=${after.x}`);
  }

  console.log('\n3. clicking anywhere on the button opens the menu');
  for (const frac of [0.05, 0.5, 0.95]) {
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 20000 });
    await page.waitForSelector('#title:not(.hidden)');
    // Hover first, then measure the box the player SEES. If the button shifts on hover,
    // the visible box moves and the click has to land where the button appears to be.
    await page.hover('#btnStart');
    await new Promise(r => setTimeout(r, 250));
    const b = await page.$eval('#btnStart', el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    await page.mouse.move(b.x + b.w * frac, b.y + b.h / 2);
    await new Promise(r => setTimeout(r, 200));
    await page.mouse.down();
    await new Promise(r => setTimeout(r, 60));
    await page.mouse.up();
    await new Promise(r => setTimeout(r, 500));
    const menu = await page.$eval('#menu', el => !el.classList.contains('hidden'));
    const title = await page.$eval('#title', el => !el.classList.contains('hidden'));
    if (menu && !title) ok(`a click at ${Math.round(frac * 100)}% of the visible button opened the menu`);
    else bad(`a click at ${Math.round(frac * 100)}% of the visible button did NOT open the menu (title still up: ${title})`);
  }

  console.log('\n4. the keyboard still works');
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.waitForSelector('#title:not(.hidden)');
  await page.keyboard.press('Enter');
  await new Promise(r => setTimeout(r, 400));
  const kbMenu = await page.$eval('#menu', el => !el.classList.contains('hidden'));
  if (kbMenu) ok('Enter opened the menu');
  else bad('Enter did not open the menu');
} finally {
  await browser.close();
}

console.log('');
if (failures.length) {
  console.log(`❌ ${failures.length} FAILURE(S)`);
  for (const f of failures) console.log('  • ' + f);
  process.exit(1);
}
console.log('✅ title screen OK');
