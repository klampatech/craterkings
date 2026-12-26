// test/timeline-deltas-ui.mjs — bead 101: browser proof of the turn-timeline
// signed deltas (bead 17: own row absolute, others signed +/-). Practice
// room (size 1): on our turn and on the bot's turn the own row prints a
// plain integer and the bot's row prints a signed delta.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/timeline-deltas-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v101/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const pageErrors = [];
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});
const page = await browser.newPage();
page.on('console', m => { if (m.type() === 'error') pageErrors.push(m.text()); });
page.on('pageerror', e => pageErrors.push(String(e)));

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'DeltaTester'; });
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click()); });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  await sleep(400);

  const rows = () => page.evaluate(() => [...document.querySelectorAll('#turnTimeline .tt-row')]
    .map(r => ({ me: r.classList.contains('me'), cur: r.classList.contains('current'), v: r.querySelector('b').textContent })));

  console.log('\n--- turn-timeline signed deltas (practice, one bot) ---');

  const check = (tag) => page.evaluate(() => {
    const rows = [...document.querySelectorAll('#turnTimeline .tt-row')]
      .map(r => ({ me: r.classList.contains('me'), cur: r.classList.contains('current'), v: r.querySelector('b').textContent }));
    const me = rows.find(r => r.me), other = rows.find(r => !r.me);
    return { ok: !!me && /^\d+$/.test(me.v) && !!other && /^[+-]\d+$/.test(other.v), rows };
  }).then(s => { if (s.ok) ok(`${tag}: own row "${s.rows.find(r => r.me).v}" absolute, other "${s.rows.find(r => !r.me).v}" signed`); else bad(`${tag}: ${JSON.stringify(s.rows)}`); });

  await check('our turn');
  await page.screenshot({ path: OUT + '00-our.png' });

  await page.click('#btnSkipTurn');
  await sleep(1200);
  await check('bot turn');
  await page.screenshot({ path: OUT + '01-bot.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ TIMELINE-DELTAS: ${checks - fails}/${checks} checks passed` : `\n✅ TIMELINE-DELTAS: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);