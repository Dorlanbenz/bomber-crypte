// Déclenche la fureur de chaque héros devant un groupe : node scripts/fureur.mjs dossier
import puppeteer from 'puppeteer-core';
const dir = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
for (const h of ['chevalier', 'artificier', 'mage']) {
  const p = await b.newPage(); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; }); p.on('pageerror', e => console.log('ERREUR', h, (e.stack ?? e.message).slice(0, 400)));
  await p.goto(`http://localhost:5199/?t=1&h=${h}&lvl=6&s=7`); await p.waitForFunction('window.ready', { timeout: 60000 });
  const go = n => p.evaluate(n => { window.game.input.bot ??= { x: 0, y: 0, aim: null, held: new Set() }; window.step(n); }, n), shot = async n => { await p.screenshot({ path: `${dir}/fu-${h}-${n}.jpg`, type: 'jpeg', quality: 82 }); };
  console.log(h, await p.evaluate(() => { const g = window.game; if (g.state === 'cine') window.step(230); g.god = true; g.foes.forEach(f => { f.gone = true; }); const R = g.run; R.fury = 40; window.fs = []; for (let i = 0; i < 6; i++) { const a = i * 1.05, q = g.grid.free(g.hero.x + Math.sin(a) * 3.6, g.hero.z + Math.cos(a) * 3.6, 0.6); window.fs.push(g.spawn(i % 2 ? 'warrior' : 'minion', q.x, q.z, { alert: true })); } g.input.bot = { x: 0, y: 0, aim: null, held: new Set() }; g.input.press('fury'); window.step(6); const no = R.fury; R.fury = 98; g.hero.parried ? 0 : 0; window.fs[0].hurt(5, { src: 'atk' }); window.fs[0].hurt(5, { src: 'atk' }); const full = R.fury; return JSON.stringify({ refuseeA40: no > 0, pleine: full }); }));
  await go(8); await shot(0); await p.evaluate(() => { window.pv = window.fs.map(f => Math.round(f.hp)); window.game.run.hp = 60; window.game.run.mp = 10; window.game.input.press('fury'); });
  for (const [i, n] of [30, 40, 26, 50, 60].entries()) { await go(n); await shot(i + 1); } await go(120);
  console.log('  après', await p.evaluate(() => JSON.stringify({ jauge: Math.round(window.game.run.fury), avant: window.pv, apres: window.fs.map(f => Math.max(0, Math.round(f.hp))), pv: Math.round(window.game.run.hp), pm: Math.round(window.game.run.mp), st: window.game.hero.st }))); await p.close();
}
await b.close();
