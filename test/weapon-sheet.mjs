// test/weapon-sheet.mjs — bead 04 Part B: the contact sheet.
// Renders every item's and super shot's visual signature (shape + hue +
// particle) into one grid -> test/screenshots/weapon-contact-sheet.png.
// The agent reads the PNG with its own eyes and judges whether the 34 items
// (+12 supers) read differently at a glance.
import puppeteer from 'puppeteer-core';
import { writeFileSync, readFileSync } from 'fs';

const { ITEM_VISUALS, SS_VISUALS } = await import('../shared/data.js');

const all = [...Object.entries(ITEM_VISUALS), ...Object.entries(SS_VISUALS)];

const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#14121f;font-family:monospace">
<div id="grid" style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;padding:10px"></div>
<script>
const items = ${JSON.stringify(all)};
const hueCol = (h, s = 70, l = 55) => 'hsl(' + h + ',' + s + '%,' + l + '%)';
function glyph(c, shape, x, y, r, col) {
  c.save(); c.translate(x, y); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 3;
  const P = (pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
  switch (shape) {
    case 'rocket': P([[0,-r],[r*0.5,r*0.6],[0,r*0.3],[-r*0.5,r*0.6]]); c.fill(); break;
    case 'arc': c.beginPath(); c.arc(0,0,r,Math.PI,2*Math.PI); c.stroke(); break;
    case 'cluster': for (let i=0;i<5;i++){c.beginPath();c.arc(Math.cos(i*1.26)*r*0.6,Math.sin(i*1.26)*r*0.6,r*0.22,0,7);c.fill();} break;
    case 'peel': c.beginPath(); c.arc(0,0,r,0,7); c.fill(); c.globalCompositeOperation='destination-out'; c.beginPath(); c.arc(r*0.45,0,r*0.55,0,7); c.fill(); break;
    case 'flask': P([[-r*0.3,-r],[-r*0.3,-r*0.3],[-r,r],[r,r],[r*0.3,-r*0.3],[r*0.3,-r]]); c.fill(); break;
    case 'seeker': P([[0,-r],[r*0.6,0],[0,r],[-r*0.6,0]]); c.fill(); break;
    case 'charge': c.beginPath(); for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2, rr=i%2?r*0.45:r; c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);} c.closePath(); c.fill(); break;
    case 'spread': for (let i=-2;i<=2;i++){c.beginPath();c.arc(i*r*0.4,-Math.abs(i)*r*0.15,r*0.18,0,7);c.fill();} break;
    case 'cloud': c.beginPath(); c.arc(-r*0.4,0,r*0.5,0,7); c.arc(r*0.1,-r*0.2,r*0.55,0,7); c.arc(r*0.5,0,r*0.45,0,7); c.fill(); break;
    case 'fuse': c.fillRect(-r*0.15,-r*0.2,r*0.3,r*1.1); c.beginPath(); c.arc(0,-r*0.5,r*0.3,0,7); c.fill(); break;
    case 'mine': c.beginPath(); c.arc(0,0,r*0.6,0,7); c.fill(); for(let i=0;i<8;i++){const a=i*Math.PI/4; c.beginPath(); c.moveTo(Math.cos(a)*r*0.6,Math.sin(a)*r*0.6); c.lineTo(Math.cos(a)*r,Math.sin(a)*r); c.stroke();} break;
    case 'turret': c.fillRect(-r*0.6,-r*0.1,r*1.2,r*0.5); c.fillRect(-r*0.15,-r*0.7,r*0.3,r*0.6); break;
    case 'idol': P([[0,-r],[r*0.5,-r*0.2],[r*0.3,r],[-r*0.3,r],[-r*0.5,-r*0.2]]); c.fill(); break;
    case 'magnet': c.lineWidth=r*0.4; c.beginPath(); c.arc(0,0,r*0.7,Math.PI,0); c.stroke(); break;
    case 'walker': c.beginPath(); c.arc(0,-r*0.2,r*0.5,0,7); c.fill(); c.beginPath(); c.moveTo(-r*0.5,r*0.6); c.lineTo(-r*0.2,r*0.1); c.lineTo(r*0.2,r*0.1); c.lineTo(r*0.5,r*0.6); c.stroke(); break;
    case 'skywalker': c.beginPath(); c.arc(0,-r*0.2,r*0.5,0,7); c.fill(); c.beginPath(); c.ellipse(0,r*0.3,r*0.8,r*0.25,0,0,7); c.stroke(); break;
    case 'ferret': c.beginPath(); c.ellipse(0,0,r*0.9,r*0.35,0,0,7); c.fill(); c.beginPath(); c.arc(r*0.7,-r*0.2,r*0.25,0,7); c.fill(); break;
    case 'spider': c.beginPath(); c.arc(0,0,r*0.45,0,7); c.fill(); for(let i=0;i<8;i++){const a=i*Math.PI/4; c.beginPath(); c.moveTo(Math.cos(a)*r*0.45,Math.sin(a)*r*0.45); c.lineTo(Math.cos(a)*r,Math.sin(a)*r); c.stroke();} break;
    case 'beast': c.beginPath(); c.ellipse(0,0,r*0.9,r*0.55,0,0,7); c.fill(); c.beginPath(); c.arc(-r*0.5,-r*0.4,r*0.3,0,7); c.fill(); break;
    case 'barrage': for(let i=0;i<3;i++){c.beginPath();c.arc(-r*0.5+i*r*0.5,-i*r*0.2,r*0.25,0,7);c.fill();} break;
    case 'ember': P([[0,-r],[r*0.4,r*0.2],[0,r],[-r*0.4,r*0.2]]); c.fill(); break;
    case 'toxin': c.globalAlpha=0.9; c.beginPath(); c.arc(0,0,r*0.6,0,7); c.fill(); c.globalAlpha=0.45; c.beginPath(); c.arc(r*0.4,-r*0.4,r*0.35,0,7); c.fill(); break;
    case 'cracker': P([[0,-r],[r*0.3,-r*0.3],[r,r*0.1],[r*0.3,r],[0,r*0.5],[-r*0.3,r],[-r,r*0.1],[-r*0.3,-r*0.3]]); c.fill(); break;
    case 'monolith': c.fillRect(-r*0.25,-r,r*0.5,r*2); break;
    case 'cata': c.beginPath(); for(let i=0;i<12;i++){const a=i*Math.PI/6; c.lineTo(Math.cos(a)*r*(i%2?0.4:1),Math.sin(a)*r*(i%2?0.4:1));} c.closePath(); c.fill(); break;
    case 'grapple': c.beginPath(); c.moveTo(0,r); c.lineTo(0,-r*0.4); c.arc(0,-r*0.4,r*0.4,Math.PI/2,-Math.PI/2,true); c.stroke(); break;
    case 'boost': P([[0,-r],[r*0.5,r*0.4],[0,r*0.1],[-r*0.5,r*0.4]]); c.fill(); c.globalAlpha=0.5; c.beginPath(); c.moveTo(0,r*0.1); c.lineTo(0,r); c.stroke(); break;
    case 'blink': c.beginPath(); c.arc(0,0,r*0.5,0,7); c.fill(); c.globalAlpha=0.4; c.beginPath(); c.arc(0,0,r*0.85,0,7); c.stroke(); break;
    case 'plank': c.fillRect(-r,-r*0.18,r*2,r*0.36); break;
    case 'drill': P([[0,-r],[r*0.4,r*0.5],[-r*0.4,r*0.5]]); c.fill(); c.beginPath(); c.moveTo(0,-r); c.lineTo(0,r*0.9); c.stroke(); break;
    case 'torch': c.fillRect(-r*0.12,0,r*0.24,r); P([[0,-r],[r*0.35,-r*0.1],[-r*0.35,-r*0.1]]); c.fill(); break;
    case 'glide': c.beginPath(); c.moveTo(-r,r*0.2); c.quadraticCurveTo(0,-r*0.6,r,r*0.2); c.quadraticCurveTo(0,-r*0.1,-r,r*0.2); c.fill(); break;
    case 'bat': c.fillRect(-r*0.12,-r*0.2,r*0.24,r*1.1); c.beginPath(); c.ellipse(0,-r*0.45,r*0.55,r*0.35,0,0,7); c.fill(); break;
    case 'prod': c.fillRect(-r*0.1,-r,r*0.2,r*1.6); c.beginPath(); c.arc(0,-r,r*0.3,0,7); c.fill(); break;
    case 'triple-shell': for(let i=0;i<3;i++){c.beginPath();c.arc(-r*0.5+i*r*0.5,0,r*0.28,0,7);c.fill();} break;
    case 'prism-ray': c.fillRect(-r,-r*0.15,r*2,r*0.3); c.globalAlpha=0.5; c.beginPath(); c.moveTo(-r,-r*0.5); c.lineTo(r,-r*0.5); c.stroke(); break;
    case 'burrow-erupt': c.beginPath(); c.arc(0,r*0.3,r*0.6,Math.PI,0); c.fill(); for(let i=0;i<3;i++){c.beginPath();c.arc(-r*0.4+i*r*0.4,-r*0.4,r*0.18,0,7);c.fill();} break;
    case 'triple-horn': for(let i=0;i<3;i++){P([[-r*0.5+i*r*0.5-r*0.18,r*0.4],[-r*0.5+i*r*0.5,-r*0.6],[-r*0.5+i*r*0.5+r*0.18,r*0.4]]); c.fill();} break;
    case 'pod-fan': for(let i=0;i<5;i++){const a=-Math.PI/2+(i-2)*0.35; c.beginPath(); c.arc(Math.cos(a)*r*0.7,Math.sin(a)*r*0.7,r*0.2,0,7); c.fill();} break;
    case 'boomerang': c.lineWidth=r*0.35; c.beginPath(); c.arc(0,0,r*0.8,Math.PI*0.7,Math.PI*1.3); c.stroke(); break;
    case 'swarm-bots': for(let i=0;i<4;i++){c.beginPath();c.arc(Math.cos(i*1.57)*r*0.55,Math.sin(i*1.57)*r*0.55,r*0.22,0,7);c.fill();} break;
    case 'radial-bolt': c.beginPath(); for(let i=0;i<8;i++){const a=i*Math.PI/4; c.lineTo(Math.cos(a)*r*(i%2?0.35:1),Math.sin(a)*r*(i%2?0.35:1));} c.closePath(); c.fill(); break;
    case 'repulse-ring': c.beginPath(); c.arc(0,0,r*0.5,0,7); c.stroke(); c.globalAlpha=0.5; c.beginPath(); c.arc(0,0,r*0.85,0,7); c.stroke(); break;
    case 'orbital-ray': c.beginPath(); c.arc(0,-r*0.5,r*0.35,0,7); c.fill(); c.fillRect(-r*0.08,-r*0.15,r*0.16,r*1.1); break;
    case 'glacier-ring': c.lineWidth=r*0.3; c.beginPath(); c.arc(0,0,r*0.7,0,7); c.stroke(); for(let i=0;i<6;i++){const a=i*Math.PI/3; c.beginPath(); c.moveTo(Math.cos(a)*r*0.7,Math.sin(a)*r*0.7); c.lineTo(Math.cos(a)*r,Math.sin(a)*r); c.stroke();} break;
    case 'sky-beam': c.fillRect(-r*0.12,-r,r*0.24,r*1.4); c.globalAlpha=0.4; c.beginPath(); c.arc(0,-r*0.6,r*0.5,0,7); c.fill(); break;
    default: c.beginPath(); c.arc(0,0,r*0.6,0,7); c.fill();
  }
  c.restore();
}
const grid = document.getElementById('grid');
for (const [name, v] of items) {
  const cell = document.createElement('div');
  cell.style.cssText = 'background:#1e1a2e;border:2px solid ' + hueCol(v.hue) + ';border-radius:8px;padding:6px;text-align:center';
  cell.innerHTML = '<canvas width="120" height="120"></canvas><div style="color:#fff;font-size:11px;margin-top:2px">' + name + '</div><div style="color:' + hueCol(v.hue) + ';font-size:9px">' + v.shape + ' / ' + v.particle + '</div>';
  grid.appendChild(cell);
  const c = cell.querySelector('canvas').getContext('2d');
  c.fillStyle = hueCol(v.hue, 80, 70);
  for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(20 + ((i * 37) % 80), 100 - ((i * 23) % 18), 3, 0, 7); c.fill(); }
  glyph(c, v.shape, 60, 52, 34, hueCol(v.hue));
}
</script></body>`;

const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: { width: 1400, height: 1250 } });
const page = await browser.newPage();
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await new Promise(r => setTimeout(r, 300));
await page.screenshot({ path: 'test/screenshots/weapon-contact-sheet.png', fullPage: true });
await browser.close();
console.log('weapon-contact-sheet.png written');