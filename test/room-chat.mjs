// test/room-chat.mjs — bead 159: room chat send renders in the room log.
// Type → Send → text renders in #chatLog.
//
// Usage: CK_URL=http://localhost:38xx node test/room-chat.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v159/', import.meta.url));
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

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'ChatTester'; });
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });

  await page.evaluate(() => { document.getElementById('chatInput').value = 'hello room'; });
  await page.click('#btnChatSend');
  const rendered = await page.waitForFunction(() => document.getElementById('chatLog').textContent.includes('hello room'), { timeout: 8000 }).then(() => true).catch(() => false);
  if (rendered) ok('sent message renders in the room chat log');
  else bad('message never rendered in #chatLog');

  { const v = await page.evaluate(() => document.getElementById('chatInput').value);
    if (v === '') ok('input cleared after send');
    else bad(`input value: "${v}"`);
  }
  await page.screenshot({ path: OUT + '00-room-chat.png' });
  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ ROOM-CHAT: ${checks - fails}/${checks} checks passed` : `\n✅ ROOM-CHAT: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);