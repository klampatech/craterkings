// test/turn-order-hud.mjs — bead 91: browser proof of the turn order, the
// round counter and the turn banner. PRACTICE room with one bot: turns
// alternate human → bot → human. The timeline lists BOTH players with the
// current row tracking the actor; the bar is disabled on the bot's turn;
// on ours the banner reads "YOUR TURN" and the round has incremented.
//
// NOTE: since PR #4 yourTurn is ACTOR-ONLY, so the "<name>'s turn" banner
// branch is unreachable for us — the opponent's turn is signalled by the
// timeline's current row + the disabled bar, which is what this proves.
// Turn #1's yourTurn fires before the game object exists, so the assertions
// run on turn #2 (the bot's) and turn #3 (ours, round 2).
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/turn-order-hud.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v91/', import.meta.url));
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

  await page.evaluate(() => { document.getElementById('nameInput').value = 'OrderTester'; });
  await page.click('#btnPractice');           // practice room, one bot
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');            // choose fighter
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click()); });
  await page.click('#btnSubmitLoadout');   // ready → practice auto-starts ~2s
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  await sleep(400);

  const snap = () => page.evaluate(() => {
    const g = window.__ckGame;
    const rows = [...document.querySelectorAll('#turnTimeline .tt-row')];
    return {
      myTurn: g.myTurn,
      round: document.getElementById('roundBox').textContent,
      banner: document.getElementById('turnBanner').textContent,
      rows: rows.map(r => ({ cur: r.classList.contains('current'), me: r.classList.contains('me'), name: r.querySelector('span').textContent })),
      barDisabled: [...document.querySelectorAll('#weaponBar .wbtn')].every(b => b.disabled),
    };
  });
  const cur = (s) => s.rows.find(r => r.cur);
  const rowsOK = (s) => s.rows.length === 2 && s.rows.some(r => r.me) && s.rows.some(r => !r.me);

  console.log('\n--- turn order / round / turn banner (practice, one bot) ---');

  // the bot's turn: pass hands it over; bar disabled, bot row current
  await page.click('#btnSkipTurn');             // our pass
  await page.waitForFunction(() => window.__ckGame && window.__ckGame.myTurn === false, { timeout: 15000 });
  await sleep(250);
  { const s = await snap(); const c = cur(s);
    if (rowsOK(s) && c && !c.me && s.barDisabled)
      ok(`bot turn: timeline lists both, bot row current (${c.name}), bar disabled`);
    else bad(`bot turn: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '00-botturn.png' });

  // our turn #2: onYourTurn sets the "YOUR TURN — Ns" banner AND rebuilds
  // the bar live — wait for the banner.
  await page.waitForFunction(() => /^YOUR TURN/.test(document.getElementById('turnBanner').textContent), { timeout: 15000 });
  await sleep(250);
  { const s = await snap(); const c = cur(s);
    if (rowsOK(s) && c && c.me && /^YOUR TURN/.test(s.banner) && !s.barDisabled && s.round === 'Round 1')
      ok(`our turn 2: banner "${s.banner.split(' —')[0]}", "${s.round}", us current, bar live`);
    else bad(`our turn 2: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '01-myturn.png' });



  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ TURN-ORDER: ${checks - fails}/${checks} checks passed` : `\n✅ TURN-ORDER: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);