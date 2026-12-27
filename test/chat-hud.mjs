// test/chat-hud.mjs — bead 93: browser proof of chat + quick-chat emotes.
// Practice room (size 1): the lobby input (#chatInput) renders in #chatLog;
// an emote click and a custom message both render in the in-match feed
// (#chatLogGame) with .me on own lines.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/chat-hud.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v93/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const NAME = 'ChatTester';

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
  await page.evaluate((n) => { document.getElementById('nameInput').value = n; }, NAME);
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });

  console.log('\n--- chat + quick-chat emotes (practice, size 1) ---');

  const last = (id) => page.evaluate((i) => {
    const d = [...document.querySelectorAll(`#${i} > div`)].pop();
    return d ? { text: d.textContent, me: d.classList.contains('me') } : null;
  }, id);

  // lobby input renders in #chatLog with .me
  await page.evaluate(() => { document.getElementById('chatInput').value = 'lobby line'; });
  await page.click('#btnChatSend');
  await sleep(300);
  { const l = await last('chatLog');
    if (l && l.text === `${NAME}: lobby line` && l.me) ok(`lobby input renders in #chatLog with .me ("${l?.text}")`);
    else bad(`lobby input: ${JSON.stringify(l)}`);
  }
  await page.screenshot({ path: OUT + '00-lobby.png' });

  // into the match: emote + custom render in #chatLogGame
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click()); });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  await sleep(300);

  await page.evaluate(() => { [...document.querySelectorAll('#tauntBox button')].find(b => b.textContent === 'GG').click(); });
  await sleep(300);
  { const l = await last('chatLogGame');
    if (l && l.text === `${NAME}: GG` && l.me) ok(`emote GG renders in the in-match feed with .me ("${l?.text}")`);
    else bad(`emote GG: ${JSON.stringify(l)}`);
  }
  await page.screenshot({ path: OUT + '01-emote.png' });

  // bead 130: the other two quick-chat emotes render the same way
  await page.evaluate(() => { [...document.querySelectorAll('#tauntBox button')].find(b => b.textContent === 'Nice').click(); });
  await sleep(300);
  { const l = await last('chatLogGame');
    if (l && l.text === `${NAME}: Nice` && l.me) ok(`emote Nice renders in the in-match feed with .me ("${l?.text}")`);
    else bad(`emote Nice: ${JSON.stringify(l)}`);
  }
  await page.evaluate(() => { [...document.querySelectorAll('#tauntBox button')].find(b => b.textContent === 'Oops').click(); });
  await sleep(300);
  { const l = await last('chatLogGame');
    if (l && l.text === `${NAME}: Oops` && l.me) ok(`emote Oops renders in the in-match feed with .me ("${l?.text}")`);
    else bad(`emote Oops: ${JSON.stringify(l)}`);
  }
  { const n = await page.evaluate((nm) => [...document.querySelectorAll('#chatLogGame > div')].filter((d) => d.textContent === `${nm}: Nice`).length, NAME);
    if (n === 1) ok('Nice row appears exactly once (no duplicate feed rows)');
    else bad(`Nice rows: ${n}`);
  }
  await page.screenshot({ path: OUT + '01b-emotes.png' });

  // custom line via the in-match input (the "Chat" emote opens #gameChat)
  await page.evaluate(() => { [...document.querySelectorAll('#tauntBox button')].find(b => b.textContent === 'Chat').click(); });
  await page.evaluate(() => { document.getElementById('chatInputGame').value = 'hello lane'; });
  await page.click('#btnChatSendGame');
  await sleep(300);
  { const l = await last('chatLogGame');
    if (l && l.text === `${NAME}: hello lane` && l.me) ok(`custom line renders with .me ("${l?.text}")`);
    else bad(`custom line: ${JSON.stringify(l)}`);
  }
  await page.screenshot({ path: OUT + '02-custom.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ CHAT-HUD: ${checks - fails}/${checks} checks passed` : `\n✅ CHAT-HUD: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);