// Bead 10 — contact sheet of the 34 weapon tiles (one per catalogue item).
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const DIR = new URL('./screenshots/v3/weapons/', import.meta.url).pathname;
const files = fs.readdirSync(DIR).filter(f => f.endsWith('.png')).sort();
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: { width: 1200, height: 900 } });
const page = await browser.newPage();
await page.setContent(`<body style="margin:0;background:#14182B;font-family:sans-serif">
<div style="display:grid;grid-template-columns:repeat(6,220px);gap:6px;padding:10px">
${files.map(f => `<div style="width:220px"><img src="data:image/png;base64,${fs.readFileSync(DIR + f).toString('base64')}" style="width:220px;height:120px;display:block"><div style="color:#8b93a8;font-size:9px">${f.replace('.png','')}</div></div>`).join('')}
</div></body>`);
await new Promise(r => setTimeout(r, 800));
await page.screenshot({ path: new URL('./screenshots/v3/16-weapon-captures.png', import.meta.url).pathname, fullPage: true });
await browser.close();
console.log('sheet:', files.length, 'tiles');
