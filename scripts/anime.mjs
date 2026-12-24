// Essai des effets de combat : node scripts/anime.mjs dossier [tel]
import puppeteer from 'puppeteer-core';
const [out, tel] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--no-first-run'], defaultViewport: tel ? { width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { width: 1600, height: 900 } });
const p = await b.newPage(); let err = 0; p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { err++; console.log('[' + m.type() + ']', m.text().slice(0, 500)); } }); p.on('pageerror', e => { err++; console.log('ERREUR', e.stack.slice(0, 500)); });
await p.goto(`http://localhost:5199/?t=0&h=chevalier&lvl=6&d=1&s=11${tel ? '&touch&q=bas' : ''}`); await p.waitForFunction('window.ready', { timeout: 45000 });
const shot = async n => { await p.screenshot({ path: `${out}/${tel ? 'tel-' : ''}${n}.jpg`, type: 'jpeg', quality: 80 }); };
const run = f => p.evaluate(f);
await run(() => { window.step(420); const g = window.game, h = g.hero; window.near = () => g.foes.filter(f => !f.gone && f.hp > 0).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0]; const f = window.near(); h.x = f.x - 1.6; h.z = f.z; h.rot = Math.PI / 2; window.step(20); });
console.log('projection', JSON.stringify(await run(() => { const g = window.game, f = window.near(), x = f.x, z = f.z; f.hurt(12, { src: 'melee', crit: true, heavy: true }); g.anime.launch(f, 1, 0, 14, 20); window.step(3); return { x, z }; }))); await shot('1-impact');
console.log('suite', JSON.stringify(await run(() => { const f = window.near(); window.step(12); return { x: f.x, y: f.y, z: f.z }; }))); await shot('2-vol');
await run(() => { window.step(60); window.game.anime.fury('Tempête d’acier', 0x8fb7ff); window.step(4); }); await new Promise(r => setTimeout(r, 380)); await shot('3-vignette');
console.log('fin', JSON.stringify(await run(() => { let r; for (let i = 0; i < 10; i++) r = window.step(1); return r; })), 'erreurs', err); await b.close();
