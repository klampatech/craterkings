// test/results-buttons-ui.mjs — bead 104: deterministic proof of BOTH results
// buttons. Practice room (size 1): send the test-only `forceGameover` hook
// -> #results shows with winner + reason -> **Back to rooms** -> #room;
// reload -> practice -> forceGameover -> **Play again** -> #game.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/results-buttons-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v104/', import.meta.url));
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
await page.evaluateOnNewDocument(() => { const Real = window.WebSocket; window.WebSocket = function (...a) { const ws = new Real(...a); window.__ws = ws; return ws; }; window.WebSocket.prototype = Real.prototype; });
page.on('console', m => { if (m.type() === 'error') pageErrors.push(m.text()); });
page.on('pageerror', e => pageErrors.push(String(e)));

const toMatch = async () => {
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
  await sleep(300);
};
const resultsShown = () => page.evaluate(() => !document.getElementById('results').classList.contains('hidden'));

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'BtnTester'; });
  await page.select('#quickSize', '1');

  console.log('\n--- results buttons (test-only forceGameover) ---');

  // flow 1: Back to rooms
  await toMatch();
  await page.evaluate(() => window.__ws.send(JSON.stringify({ t: 'forceGameover' })));
  await page.waitForFunction(() => !document.getElementById('results').classList.contains('hidden'), { timeout: 8000 });
  { const t = await page.evaluate(() => document.getElementById('results').textContent);
    if (/wins!/.test(t) && /test-hook/.test(t)) ok(`results shows winner + reason ("${t.slice(0, 50)}…")`);
    else bad(`results text: "${t.slice(0, 80)}"`);
  }
  // bead 137: per-player stats rows render with dmg + KO/RO and the winner
  // team bar is marked
  { const rows = await page.evaluate(() => [...document.querySelectorAll('#results .res-row')].map((r) => ({ cls: r.querySelector('.res-teambar')?.className || '', text: r.textContent })));
    const bars = rows.filter((r) => /res-teambar/.test(r.cls));
    const good = bars.length === 2 && bars.every((r) => /dmg/.test(r.text) && /KOs/.test(r.text)) && bars.some((r) => /red/.test(r.cls));
    if (good) ok(`results stats rows: ${bars.length} per-player rows with dmg + KO/RO, winner bar marked`);
    else bad(`stats rows: ${JSON.stringify(rows).slice(0, 140)}`);
  }
  await page.screenshot({ path: OUT + '00-results.png' });
  await page.click('#btnBackToRooms');
  await sleep(400);
  // bead 127: the handoff is asserted, not skipped — results gone, the
  // room browser (#menu) up, and exactly one screen overlay visible (no
  // stacking). Practice size 1: leaving deletes the room, so #menu is the
  // landing, not #room.
  { const st = await page.evaluate(() => {
      const ids = ['menu', 'room', 'select', 'loadout', 'results', 'game'];
      const vis = ids.filter((i) => !document.getElementById(i).classList.contains('hidden'));
      return { vis, resultsHidden: document.getElementById('results').classList.contains('hidden') };
    });
    if (st.resultsHidden && st.vis.length === 1 && st.vis[0] === 'menu') ok('Back to rooms lands on the room browser (#menu): results hidden, no stacked overlay');
    else bad(`handoff defect: visible=[${st.vis}] resultsHidden=${st.resultsHidden}`);
  }

  // flow 2: Play again
  await page.reload({ waitUntil: 'networkidle0' });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'BtnTester2'; });
  await page.select('#quickSize', '1');
  await toMatch();
  await page.evaluate(() => window.__ws.send(JSON.stringify({ t: 'forceGameover' })));
  await page.waitForFunction(() => !document.getElementById('results').classList.contains('hidden'), { timeout: 8000 });
  await page.click('#btnPlayAgain');
  await sleep(400);
  { const s = await page.evaluate(() => ({ resultsHidden: document.getElementById('results').classList.contains('hidden'), game: !document.getElementById('game').classList.contains('hidden') }));
    if (s.resultsHidden && s.game) ok('Play again hides results and returns to a live #game');
    else bad(`play again: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '02-again.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ RESULTS-BUTTONS: ${checks - fails}/${checks} checks passed` : `\n✅ RESULTS-BUTTONS: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);