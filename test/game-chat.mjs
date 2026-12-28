// test/game-chat.mjs — bead 160: custom in-game chat send renders.
// Type → send → the line renders in #chatLogGame with .me.
//
// Usage: CK_URL=http://localhost:38xx node test/game-chat.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v160/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };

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

const flow = async () => {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'GameChatTester'; });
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
  // the match chat input is collapsed until the "Chat" quick-chat button
  // toggles #gameChat open
  await page.evaluate(() => { [...document.querySelectorAll('#game button')].find((b) => b.textContent.trim() === 'Chat').click(); });
  await page.waitForSelector('#gameChat:not(.hidden)', { timeout: 8000 });
};

try {
  await flow();
  await page.evaluate(() => { document.getElementById('chatInputGame').value = 'gl hf all'; });
  await page.click('#btnChatSendGame');
  const rendered = await page.waitForFunction(() => {
    const el = [...document.querySelectorAll('#chatLogGame > div')].find((l) => l.classList.contains('me') && l.textContent.includes('gl hf all'));
    return !!el;
  }, { timeout: 8000 }).then(() => true).catch(() => false);
  if (rendered) ok('custom line renders in #chatLogGame with .me');
  else bad('custom line never rendered');

  { const v = await page.evaluate(() => document.getElementById('chatInputGame').value);
    if (v === '') ok('input cleared after send');
    else bad(`input value: "${v}"`);
  }
  await page.screenshot({ path: OUT + '00-game-chat.png' });
  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ GAME-CHAT: ${checks - fails}/${checks} checks passed` : `\n✅ GAME-CHAT: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);