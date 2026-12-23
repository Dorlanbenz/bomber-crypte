// Points rarement joués : mort et reprise, descente sans fin, crypte du jour, marchand, coffre maudit. node scripts/divers.mjs [préfixe]
import puppeteer from 'puppeteer-core';
const pre = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', (e.stack ?? e.message).slice(0, 400)));
await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
const say = async (n, f, ...a) => console.log(n, JSON.stringify(await p.evaluate(f, ...a))), shot = n => pre ? p.screenshot({ path: `${pre}${n}.jpg`, type: 'jpeg', quality: 85 }) : 0, play = async () => { await p.waitForFunction(() => ['cine', 'play'].includes(window.game?.state), { timeout: 30000 }); console.log('  état', await p.evaluate(() => { const g = window.game; for (let i = 0; i < 900 && g.state === 'cine'; i++) window.step(1, 1 / 30); return g.state; })); };
const wait = ms => new Promise(r => setTimeout(r, ms));
await p.goto('http://localhost:5199/?t=1&h=mage&lvl=8&s=7&q=moyen'); await p.waitForFunction('window.ready', { timeout: 60000 });
await play();
// Marchand
await say('marchand', () => { const g = window.game; for (const f of [...g.foes]) f.vanish(); g.run.gold = 5000; let t = g.things.list.find(t => t.kind === 'merchant'); if (!t) { t = g.things.make('merchant', g.hero.x + 4, g.hero.z + 1, 0, 0, ''); } g.hero.x = t.x + 1.4; g.hero.z = t.z + 1.4; window.step(60); g.input.press('use'); window.step(2); return { etat: g.state, offres: t.offers?.map(o => o.name + ' ' + o.price), boutons: document.querySelectorAll('.panel button').length }; });
await wait(400); await shot('marchand');
await say('achats', async () => { const g = window.game, o = []; for (let i = 0; i < 12; i++) { const q = [...document.querySelectorAll('.panel button')].find(e => !e.disabled && e.querySelector(".price .or")); if (!q) break; const a = g.run.gold, n = q.textContent.trim().replace(/\s+/g, ' ').slice(0, 34); q.click(); o.push(n + ' : ' + (a - g.run.gold)); await new Promise(r => setTimeout(r, 30)); } return { achats: o, bombes: g.run.bombsKnown }; });
await p.evaluate(() => { window.game.unpause(); });
// Coffre maudit
await say('maudit', () => { const g = window.game; if (g.state !== 'play') return g.state; const t = g.things.make('cursed', g.hero.x + 1.5, g.hero.z, 0, 0, 'epic'); window.step(5); g.things.open(t); window.step(60); const k = g.extra.hurtK(); for (let i = 0; i < 7; i++) { const f = g.spawn?.('minion', g.hero.x + 3, g.hero.z); void f; } return { malediction: g.extra.curse, coups: k }; });
await shot('maudit');
// Mort puis « Se relever »
await say('mort', () => { const g = window.game; g.run.gold = 300; g.run.hp = 1; g.god = false; g.hero.hurt(999, { x: g.hero.x + 1, z: g.hero.z, pure: true }); window.step(2); return { etat: g.state, pv: g.run.hp }; });
if (await p.evaluate(() => window.game.state !== 'dead')) await p.evaluate(() => { const g = window.game; g.run.hp = 0; g.heroDied(); });
await p.waitForSelector('.dead [data-a=r]', { timeout: 20000 }); await shot('mort'); await p.click('.dead [data-a=r]'); await wait(300); await play();
await say('relevé', () => { const g = window.game; return { etage: g.run.level, pv: g.run.hp, max: g.sheet.maxHp, or: g.run.gold, malediction: g.extra.curse, ennemis: g.foes.length }; });
// Descente sans fin
await p.evaluate(() => { const g = window.game; g.run.level = 4; g.deeper(); }); await wait(300); await play();
await say('plus profond', () => { const g = window.game; window.step(30); const f = g.foes[0]; return { boucle: g.run.loop, etage: g.run.level, ennemi: f?.name, pv: Math.round(f?.max), sablier: !!g.prize.sand, titre: document.body.innerText.slice(0, 60) }; });
// Crypte du jour
await p.evaluate(() => void window.game.startDaily()); await wait(300); await play();
await say('du jour', () => { const g = window.game; window.step(30); return { heros: g.run.hero, serments: g.run.oaths, graine: g.run.seed, jour: g.run.daily, boucle: g.run.loop ?? 0 }; });
await b.close();
