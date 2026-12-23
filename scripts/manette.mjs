// Vérifie la manette (simulée) et la reprise d'une sauvegarde : node scripts/manette.mjs
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', (e.stack ?? e.message).slice(0, 400)));
await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; window.pad = { connected: true, id: 'test', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.pad]; });
await p.goto('http://localhost:5199/?t=1&h=chevalier&lvl=8&s=7'); await p.waitForFunction('window.ready', { timeout: 60000 });
await p.evaluate(() => { const g = window.game; for (const f of [...g.foes]) f.vanish(); g.god = true; window.step(300); });
const tap = (...n) => p.evaluate(n => { const g = window.game, h = g.hero, pad = window.pad; for (const i of n) { pad.buttons[i].pressed = true; window.step(1); } const o = []; for (let i = 0; i < 12; i++) { window.step(1); if (!o.includes(h.st)) o.push(h.st); } for (const i of n) pad.buttons[i].pressed = false; window.step(90); return o.join('>'); }, n);
console.log('stick', JSON.stringify(await p.evaluate(() => { const g = window.game, h = g.hero, x = h.x, z = h.z; window.pad.axes[0] = -1; window.step(30); window.pad.axes[0] = 0; window.step(20); return { dx: +(h.x - x).toFixed(2), dz: +(h.z - z).toFixed(2) }; })));
for (const [n, k] of [['A esquive', [0]], ['X attaque', [2]], ['LB garde', [4]], ['RB compétence', [5]], ['LT', [6]]]) console.log(n, await tap(...k));
console.log('LB+RB fureur', await p.evaluate(() => { window.game.run.fury = 100; }), await tap(4, 5), 'reste', await p.evaluate(() => window.game.run.fury));
// Sauvegarde puis reprise par le menu
const av = await p.evaluate(async () => { const g = window.game, R = g.run; R.pacts = [{ n: 'Test', d: 'x', m: { dmg: 0.5 } }]; R.met = ['0-1']; R.omen = 'nuit'; R.fury = 42; R.relics = ['braise', 'flocon']; R.gold = 777; localStorage.setItem('bomber-crypte.run', JSON.stringify(R)); return JSON.stringify([R.pacts.length, R.met, R.omen, R.fury, R.relics, R.gold, R.level]); }); console.log('avant', av);
await p.goto('http://localhost:5199/'); await p.waitForSelector('[data-a=go]', { timeout: 60000 }); console.log('bouton', await p.$eval('[data-a=go]', e => e.textContent)); await p.click('[data-a=go]'); await p.waitForFunction(() => window.game?.state === 'play', { timeout: 60000 });
console.log('après', await p.evaluate(() => { const g = window.game, R = g.run; return JSON.stringify([R.pacts?.length, R.met, R.omen, R.fury, R.relics, R.gold, R.level]) + ' dégâts ' + g.sheet.dmg + ' rencontre refaite ' + g.things.list.some(t => t.kind === 'meet'); }));
await b.close();
