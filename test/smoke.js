// Browser smoke test: load the game, play a practice match through the UI.
import puppeteer from 'puppeteer-core';

const URL = process.env.CK_URL || 'http://localhost:3702';
const errors = [];
const log = (...a) => console.log(...a);

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});
const page = await browser.newPage();
page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.log('PAGE ERROR:', m.text()); } });
page.on('pageerror', e => { errors.push(String(e)); console.log('PAGE EXCEPTION:', String(e).slice(0, 300)); });

async function shot(name) { await page.screenshot({ path: `/tmp/ck-${name}.png` }); }

try {
  log('1. loading', URL);
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.waitForSelector('#title:not(.hidden)');
  await page.keyboard.press('Enter'); // dismiss title screen
  await page.waitForSelector('#menu:not(.hidden)');
  log('   menu visible ✓');
  await shot('1-menu');

  log('2. setting name + practice');
  await page.type('#nameInput', 'SmokeTester');
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  log('   room lobby visible ✓');
  await shot('2-room');

  log('3. opening character select');
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.tc-action')].find(b => /Choose fighter|Change fighter/.test(b.textContent));
    if (btn) btn.click();
  });
  await page.waitForSelector('#select:not(.hidden)', { timeout: 5000 });
  const cards = await page.$$('.char-card');
  log(`   ${cards.length} character cards ✓`);
  await shot('3-select');

  log('4. picking Mirelle + loadout');
  // click the mirelle card
  await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.char-card')];
    const c = cards.find(c => c.textContent.includes('Mirelle'));
    c.click();
  });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 5000 });
  const poolItems = await page.$$('.pool-item');
  log(`   ${poolItems.length} pool items shown`);
  // pick first 6 enabled
  await page.evaluate(() => {
    [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click());
  });
  await page.click('#btnSubmitLoadout');
  log('   loadout submitted ✓');
  await shot('4-loadout');

  log('5. waiting for match to auto-start (practice)...');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  log('   game screen visible ✓');
  await new Promise(r => setTimeout(r, 2500));
  await shot('5-game-start');

  log('6. playing a few turns via canvas clicks...');
  // wait until it's our turn (banner shows YOUR TURN) then click to fire
  for (let turn = 0; turn < 3; turn++) {
    // wait for our turn: poll the aim hint text
    const t0 = Date.now();
    let myTurn = false;
    while (Date.now() - t0 < 40000) {
      myTurn = await page.evaluate(() => {
        const h = document.getElementById('aimHint');
        return h && (h.textContent.includes('charge') || h.textContent.includes('Click a target'));
      });
      if (myTurn) break;
      await new Promise(r => setTimeout(r, 400));
    }
    if (!myTurn) { log('   (never got turn', turn, ')'); break; }
    log(`   turn ${turn}: it's our turn — firing`);
    // aim at upper right of canvas and charge-fire
    await page.mouse.move(1000, 300);
    await new Promise(r => setTimeout(r, 200));
    await page.mouse.down();
    await new Promise(r => setTimeout(r, 550));
    await shot(`6-turn${turn}-charge`);
    await page.mouse.up();
    await new Promise(r => setTimeout(r, 3500)); // watch replay
    await shot(`6-turn${turn}-after`);
  }

  log('7. checking HUD state');
  const hud = await page.evaluate(() => ({
    timeline: document.getElementById('turnTimeline').children.length,
    weapons: document.getElementById('weaponBar').children.length,
    wind: !!document.getElementById('windArrowSvg'),
    stats: document.getElementById('redTotal').textContent,
    round: document.getElementById('roundBox').textContent,
  }));
  log('   HUD:', JSON.stringify(hud));
  if (hud.timeline === 0) throw new Error('turn timeline empty');
  if (hud.weapons < 3) throw new Error('weapon bar too small');

  log('8. letting match run 20s more for bot turns...');
  await new Promise(r => setTimeout(r, 20000));
  await shot('7-late');
  const state = await page.evaluate(() => document.getElementById('roundBox').textContent);
  log('   still running, round:', state);

  const realErrors = errors.filter(e => !e.includes('favicon'));
  if (realErrors.length) throw new Error('page errors: ' + realErrors.join(' | '));
  log('\nSMOKE TEST PASSED ✓ (no page errors)');
} catch (e) {
  await shot('FAIL');
  console.error('SMOKE TEST FAILED:', e.message);
  console.error('collected page errors:', errors.slice(0, 5));
  process.exitCode = 1;
} finally {
  await browser.close();
}