// Arène des bombes : node scripts/arene.mjs héros [difficulté] [préfixe de captures] [matchs]
import puppeteer from 'puppeteer-core';
const [hero = 'chevalier', diff = '1', pre = '', nb = '3'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 180000, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio', '--window-size=1280,720'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(), errs = new Set(); p.on('pageerror', e => errs.add(e.message.slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.add(m.text().slice(0, 300)); });
await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
const cap = async n => { if (pre) await p.screenshot({ path: `${pre}-${n}.jpg`, type: 'jpeg', quality: 82 }); };
await p.goto(`http://localhost:5199/?t=0&h=${hero}&d=${diff}&s=5${pre ? '' : '&q=bas'}&bot`); await p.waitForFunction('window.ready', { timeout: 60000 });
await p.evaluate(async (h, d) => { const g = window.game; await g.title(); localStorage.setItem('bomber-crypte.run', '{"temoin":1}'); g.startArena(h, d); }, hero, +diff);
for (let m = 0, r = 0; m < +nb && r < 20; r++) {
  await p.waitForFunction("['play','cine'].includes(window.game.state) && !!window.game.arena", { timeout: 60000 });
  if (pre) { await p.evaluate(() => window.step(330)); await cap(`${r}-debut`); await p.evaluate(() => { for (let n = 0; n < 60 * 14 && window.game.state !== 'dead'; n++) window.step(1); }); await cap(`${r}-milieu`); await p.evaluate(() => { const g = window.game; for (let n = 0; n < 60 * 80 && g.state === 'play' && g.arena.t < 78; n++) window.step(1); }); await cap(`${r}-tard`); }
  const o = await p.evaluate(pre => { const g = window.game, A = g.arena; if (!pre) g.eng.render = () => {}; let n = 0; for (; n < 60 * 150 && !['dead', 'end', 'win', 'panel'].includes(g.state); n++) window.step(1); return { manche: g.run.arena.round + 1, etat: g.state, t: Math.round(A.t), gagnant: A.winner, coeurs: A.all.map(f => f.hearts), bombes: A.all.map(f => f.bombs), portee: A.all.map(f => f.range), score: g.run.arena.wins, stock: g.run.stats.bombs, fini: A.done }; }, pre);
  console.log(JSON.stringify(o)); if (o.gagnant < 0 && o.etat === 'play') break;
  for (let k = 0; k < 40 && !(await p.evaluate(() => !!document.querySelector('.sum [data-a="r"]'))); k++) { await p.evaluate(() => window.step(10)); await new Promise(q => setTimeout(q, 100)); } await cap(`${r}-bilan`);
  if (o.fini) m++; if (m < +nb) { await p.evaluate(() => document.querySelector('.sum [data-a="r"]').click()); await p.waitForFunction("window.game.arena && window.game.arena.t < 1", { timeout: 60000 }); } if (pre && r >= 0) break;
}
console.log('sauvegarde', await p.evaluate(() => localStorage.getItem('bomber-crypte.run'))); for (const e of errs) console.log('ERREUR', e); await b.close();
