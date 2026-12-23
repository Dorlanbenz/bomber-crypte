// Enchaînement complet du combat secret : Roi battu, mèche, Zéro, victoire. usage : node scripts/zero.mjs préfixe
import puppeteer from 'puppeteer-core';
const pre = process.argv[2] ?? 'zero';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(), err = []; p.on('pageerror', e => err.push(String(e))); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await p.goto('http://localhost:5199/?t=4&h=chevalier&lvl=16&s=7&q=moyen'); await p.waitForFunction('window.ready', { timeout: 60000 });
const step = (n, js = '') => p.evaluate((n, js) => { const g = window.game, er = g.eng.render; g.eng.render = () => {}; const f = js ? new Function('g', js) : null; let i = 0; for (; i < n; i++) { window.step(1, 1 / 30); if (f?.(g)) break; } g.eng.render = er; window.step(1, 1 / 60); return { pas: i, etat: g.state, boss: g.boss?.def.id, pv: g.boss?.max, meche: g.things.list.filter(t => t.kind === 'wick').length, cle: g.key, zero: g.run.zero, combat: !!g.fight }; }, n, js);
const snap = n => p.screenshot({ path: `${pre}-${n}.jpg`, type: 'jpeg', quality: 80 });
const kill = 'if (g.state === "cine" && g.cine) g.cine.t = g.cine.dur; const f = g.boss; if (f && g.state === "play" && f.st !== "dead") { g.hero.x = f.x + 1; g.hero.z = f.z + 1; f.hurt(400, { src: "skill" }); }';
await p.evaluate(() => { const g = window.game, r = g.d.rooms.find(r => r.kind === 'guardian'); g.god = true; g.run.wick = 5; for (const f of g.foes) f.gone = true; g.hero.x = (r.x + r.w / 2) * 2; g.hero.z = (r.y + r.h / 2) * 2 + 3; });
console.log('roi     ', await step(150, 'return !!g.boss'));
console.log('roi mort', await step(3000, kill + 'return g.things.list.some(t => t.kind === "wick")'));
await step(70); await p.evaluate(() => { const g = window.game, w = g.things.list.find(t => t.kind === 'wick'); g.hero.x = w.x + 1; g.hero.z = w.z; }); await step(20); await snap('meche');
await p.evaluate(() => window.game.input.press('use')); console.log('réveil  ', await step(25)); await snap('entree');
console.log('combat  ', await step(400, 'return g.state === "play" && g.boss')); 
for (let i = 0; i < 4; i++) { await step(100, `if (${i} > 1 && g.boss && g.boss.hp > g.boss.max * 0.45) g.boss.hurt(300, { src: "skill" });`); await snap('combat' + i); }
console.log('zéro mort', await step(3000, kill + 'return g.run.zero || (!g.boss && !g.fight)')); await step(120); await snap('mort');
await p.evaluate(() => { const g = window.game, e = g.d.exit ?? g.d.rooms.find(r => r.kind === 'exit'); window.E = e; const q = g.things.list.find(t => /exit|portal|stairs|gate/.test(t.kind)); if (q) { g.hero.x = q.x; g.hero.z = q.z + 0.6; } });
console.log('sortie  ', await step(20), await p.evaluate(() => game.things.list.map(t => t.kind).filter((k, i, a) => a.indexOf(k) === i).join(' ')));
await p.evaluate(() => window.game.input.press('use')); console.log('fin     ', await step(300, 'return g.state === "win"')); await new Promise(r => setTimeout(r, 4500)); await snap('fin');
console.log((await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 500)); console.log('erreurs', err.slice(0, 4)); await b.close();
