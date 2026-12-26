// test/results-hud.mjs — bead 95: browser proof of the results screen +
// play again. Practice room (size 1): pass until the bot's fire ends the
// match (bounded loop); #results shows the winner + both buttons; Play
// again hides the results and returns to a live match.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/results-hud.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v95/', import.meta.url));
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
  await page.evaluate(() => { document.getElementById('nameInput').value = 'ResultsTester'; });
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
  await sleep(300);

  console.log('\n--- results screen + play again (practice, one bot) ---');

  // pass until the bot's fire ends the match (bounded)
  const shown = () => page.evaluate(() => !document.getElementById('results').classList.contains('hidden'));
  let turns = 0;
  while (turns < 120 && !(await shown())) {
    await page.click('#btnSkipTurn');
    await sleep(1200);
    turns++;
  }
  const seen = await shown();
  const txt = await page.evaluate(() => document.getElementById('results').textContent);
  if (seen && /Marlo Tick|Bot /.test(txt) && /Play again/.test(txt) && /Back to rooms|rooms/.test(txt))
    ok(`results screen after ${turns} turns: winner line + both buttons ("${txt.slice(0, 60)}…")`);
  else bad(`results: seen=${seen} txt="${txt.slice(0, 80)}"`);
  await page.screenshot({ path: OUT + '00-results.png' });

  // Play again → results hidden, live match
  await page.click('#btnPlayAgain');
  await sleep(400);
  { const s = await page.evaluate(() => ({
      resultsHidden: document.getElementById('results').classList.contains('hidden'),
      gameVisible: !document.getElementById('game').classList.contains('hidden'),
    }));
    if (s.resultsHidden && s.gameVisible) ok('Play again hides results and returns to a live match');
    else bad(`play again: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '01-again.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ RESULTS-HUD: ${checks - fails}/${checks} checks passed` : `\n✅ RESULTS-HUD: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);