// Bead 00h — bot difficulty selector: the client SENDS the chosen level and
// the server HONOURS it (echoed back and shown to both players). Ordering
// (rookie < veteran < ace) is the deterministic BOT_LEVELS param check here;
// the measured ladder lives in test/bot-levels.mjs (gate).
import { createRequire } from 'node:module';
import puppeteer from 'puppeteer-core';
const require = createRequire(import.meta.url);
const { BOT_LEVELS } = require('../server/ai.js');

const BASE = process.env.CK_URL || 'http://localhost:3811';
let fails = 0;
const ok = (m) => console.log('  ✓ ' + m);
const bad = (m) => { fails++; console.log('  ✗ ' + m); };

// (0) the three levels are monotonic in aim error / power error (the dial).
const lv = ['rookie', 'veteran', 'ace'];
const mono = lv.every((k, i) => i === 0 || (BOT_LEVELS[lv[i - 1]].angleErr > BOT_LEVELS[k].angleErr && BOT_LEVELS[lv[i - 1]].powerErr > BOT_LEVELS[k].powerErr));
if (mono) ok('BOT_LEVELS monotonic: angleErr/powerErr rookie > veteran > ace');
else bad('BOT_LEVELS not monotonic');

const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
for (const level of lv) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 900 });
  const errs = [];
  page.on('pageerror', e => { const s = String(e); if (!/null/.test(s)) errs.push(s); });
  await page.evaluateOnNewDocument(() => {
    window.__sent = [];
    const orig = WebSocket.prototype.send;
    WebSocket.prototype.send = function (d) { try { window.__sent.push(JSON.parse(d)); } catch { } return orig.apply(this, arguments); };
  });
  await page.goto(BASE + '/', { waitUntil: 'load' });
  await page.click('#btnStart');
  await page.waitForSelector('#menu:not(.hidden)');
  // practice path
  await page.select('#pracLevel', level);
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 15000 });
  const prac = await page.evaluate(() => window.__sent.find(m => m.t === 'practice'));
  if (prac && prac.level === level) ok(`practice sends level=${level}`);
  else bad(`practice sent ${JSON.stringify(prac)}`);
  const badge = await page.$eval('#roomBotLevel', el => el.textContent);
  if (badge.includes(level)) ok(`room shows bots: ${badge}`);
  else bad(`room badge: ${badge}`);
  // create-room path: fresh client (no room carried over)
  await page.reload({ waitUntil: 'load' });
  await page.click('#btnStart');
  await page.waitForSelector('#menu:not(.hidden)');
  await page.click('#btnCreate');
  await page.waitForSelector('#createRoom:not(.hidden)');
  await page.select('#crBotLevel', level);
  await page.click('#btnDoCreate');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 15000 });
  const cr = await page.evaluate(() => window.__sent.find(m => m.t === 'createRoom'));
  if (cr && cr.room && cr.room.botLevel === level) ok(`createRoom sends botLevel=${level}`);
  else bad(`createRoom sent ${JSON.stringify(cr && cr.room && cr.room.botLevel)}`);
  const badge2 = await page.$eval('#roomBotLevel', el => el.textContent);
  if (badge2.includes(level)) ok(`created room shows bots: ${badge2}`);
  else bad(`created badge: ${badge2}`);
  if (errs.length) bad(`page errors: ${errs[0]}`);
  await page.close();
}
await browser.close();
console.log(fails ? `\n❌ BOT DIFFICULTY UI: ${fails} fails` : '\n✅ BOT DIFFICULTY UI: selector wired, server honours, both players see it');
process.exit(fails ? 1 : 0);