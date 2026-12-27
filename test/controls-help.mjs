// test/controls-help.mjs — bead 129: the controls cheat sheet (?) overlay.
// Asserts: ? opens it, ? closes it, and a focused text field eats the key
// (types it, no toggle) — the key handler must never steal keys from inputs.
//
// Usage: CK_URL=http://localhost:38xx node test/controls-help.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v129/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pageErrors = [];
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
page.on('pageerror', (e) => pageErrors.push(String(e)));

const overlay = () => page.evaluate(() => {
  const ov = document.getElementById('controlsOverlay');
  return ov ? { hidden: ov.classList.contains('hidden'), text: ov.textContent } : null;
});

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'HelpTester'; });
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find((c) => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter((b) => !b.classList.contains('disabled')).slice(0, 6).forEach((b) => b.click()); });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  ok('practice flow reaches an in-match frame');

  { const o = await overlay();
    if (o === null) ok('no cheat sheet before ? (created on first toggle)');
    else bad(`overlay pre-exists: ${JSON.stringify(o)}`);
  }

  await page.keyboard.press('?');
  await sleep(150);
  { const o = await overlay();
    if (o && !o.hidden && /Controls/.test(o.text) && /again to close/.test(o.text)) ok('? opens the cheat sheet ("Controls" … "again to close")');
    else bad(`? did not open: ${JSON.stringify(o)}`);
  }
  await page.screenshot({ path: OUT + '00-sheet.png' });

  await page.keyboard.press('?');
  await sleep(150);
  { const o = await overlay();
    if (o && o.hidden) ok('? again closes the cheat sheet');
    else bad(`? did not close: ${JSON.stringify(o)}`);
  }

  // input-focus guard: open the chat panel (the "Chat" emote), then a focused
  // text field eats the key — types it, no toggle.
  await page.evaluate(() => { [...document.querySelectorAll('#tauntBox button')].find((b) => b.textContent === 'Chat').click(); });
  await sleep(200);
  await page.evaluate(() => document.getElementById('chatInputGame').focus());
  await page.keyboard.type('?');
  await sleep(150);
  { const v = await page.evaluate(() => document.getElementById('chatInputGame').value);
    const o = await overlay();
    if (v.includes('?') && (!o || o.hidden)) ok('focused chat input eats "?" (types it, sheet stays closed)');
    else bad(`focus guard: value="${v}" overlay=${JSON.stringify(o)}`);
  }
  await page.evaluate(() => document.getElementById('chatInputGame').blur());

  // off-turn availability: open once more, then close
  await page.keyboard.press('?');
  await sleep(150);
  { const o = await overlay();
    if (o && !o.hidden) ok('sheet toggles again after the focus-guard press');
    else bad(`toggle after guard: ${JSON.stringify(o)}`);
  }
  await page.keyboard.press('?');
  await sleep(150);
  { const o = await overlay();
    if (o && o.hidden) ok('sheet closes; state clean');
    else bad(`final close: ${JSON.stringify(o)}`);
  }

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ CONTROLS-HELP: ${checks - fails}/${checks} checks passed` : `\n✅ CONTROLS-HELP: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);