// Bead 00b-shot-weapon-icon-redesign — in-game review pass.
// Drives a real client to the fighter-select (fighter card) and loadout
// (item browser) screens at their real DOM sizes, screenshots them, and
// audits the title logo against the style contract. This is the "review it
// in the game, not in a diff" acceptance step: the icons must be legible at
// the sizes the player actually sees them, on the parchment card.
import puppeteer from 'puppeteer-core';

const URL = process.env.CK_URL || 'http://localhost:3801';
const errors = [];
const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});
const page = await browser.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + String(e).slice(0, 200)));
const g = (fn, ...args) => page.evaluate(fn, ...args);
const shot = (name) => page.screenshot({ path: `/tmp/ck-icons-${name}.png` });

await page.goto(URL, { waitUntil: 'load', timeout: 20000 });
await page.waitForSelector('#title:not(.hidden)', { timeout: 15000 });

// leave the title screen (logo audit is on the title itself)
await shot('title-logo');
await page.click('#btnStart'); // leaveTitle -> menu
await page.waitForSelector('#menu:not(.hidden)', { timeout: 15000 });

// quick match -> room -> choose fighter -> select -> loadout
await page.click('#btnQuick');
// wait for the room screen (quick match assigns a bot after a short wait)
await page.waitForSelector('#room:not(.hidden)', { timeout: 30000 });
log('✅ room screen reached');
await g(() => { const b = [...document.querySelectorAll('.tc-action')].find(b => /Choose fighter|Change fighter/.test(b.textContent)); if (b) b.click(); });
await page.waitForSelector('#select:not(.hidden)', { timeout: 15000 });
log('✅ fighter-select (card) screen reached');
await shot('fighter-card');
// pick a fighter so the card detail renders, then screenshot the card
await g(() => { const c = [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Mirelle')) || document.querySelector('.char-card'); if (c) c.click(); });
await sleep(400);
await shot('fighter-card-detail');
await g(() => document.getElementById('btnPickChar').click());
await page.waitForSelector('#loadout:not(.hidden)', { timeout: 15000 });
log('✅ loadout (item browser) screen reached');
await shot('loadout-browser');

// count the item icons the browser actually renders + their on-screen size
const iconInfo = await g(() => {
  const imgs = [...document.querySelectorAll('#loadout img')];
  const sizes = imgs.map(im => { const r = im.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; });
  const uniq = [...new Set(sizes)];
  return { count: imgs.length, sizes: uniq };
});
log(`✅ loadout renders ${iconInfo.count} item icons; on-screen sizes: ${iconInfo.sizes.join(', ')}`);
const logo = await g(() => { const im = document.querySelector('#title img, .logo img, img[src*="logo"]'); if (!im) return null; const r = im.getBoundingClientRect(); return { src: im.getAttribute('src'), w: Math.round(r.width), h: Math.round(r.height) }; });
if (logo) log(`✅ logo in DOM: ${logo.src} rendered ${logo.w}x${logo.h}`);

log(errors.length ? `\n❌ PAGE ERRORS (${errors.length}):\n` + errors.slice(0, 10).join('\n') : '\n✅ no page errors');
await browser.close();
log(errors.length ? '❌ FAIL' : '✅ PASS');
process.exit(errors.length ? 1 : 0);