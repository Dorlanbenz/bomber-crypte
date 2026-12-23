// Défi des gardiens joué par le bot : node scripts/duel.mjs héros [difficulté] [préfixe de captures] [invincible]
import puppeteer from 'puppeteer-core';
const [hero = 'chevalier', diff = '1', pre = '', god = ''] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 120000, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: pre ? { width: 1280, height: 720 } : { width: 640, height: 360 } });
const p = await b.newPage(), errs = new Set(); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; localStorage.setItem('bomber-crypte.run', localStorage.getItem('bomber-crypte.run') ?? '{"temoin":1}'); }); p.on('pageerror', e => errs.add((e.stack ?? e.message).slice(0, 500)));
const cap = async n => { if (pre) await p.screenshot({ path: `${pre}-${n}.jpg`, type: 'jpeg', quality: 80 }); };
await p.goto(`http://localhost:5199/?t=0&h=${hero}&d=${diff}&s=5&q=bas&bot`); await p.waitForFunction('window.ready', { timeout: 40000 });
await p.evaluate(() => { localStorage.setItem('bomber-crypte.run', '{"temoin":1}'); }); await p.evaluate(async (h, d) => { const g = window.game; await g.title(); g.startDuel(h, d); }, hero, +diff);
for (let i = 0; i < 9; i++) {
  await p.waitForFunction("['play','cine'].includes(window.game.state)", { timeout: 40000 });
  const r = await p.evaluate((god, pre) => { const g = window.game; if (!pre) g.eng.render = () => {}; if (god) g.god = true; const R = g.run; let low = 1, boss = 0, n = 0, name = ''; if (g.state === 'cine') window.step(230); if (pre) return { avant: g.state };
    for (; n < 240 * 60; n++) { window.step(1); if (g.boss) { boss++; name = g.boss.name; low = Math.min(low, R.hp / g.sheet.maxHp); } if (g.state === 'dead' || g.state === 'end' || g.state === 'win') break; }
    return { combat: R.duel + 1, nom: name, etat: g.state, secondes: Math.round(boss / 60), basPV: +low.toFixed(2), niv: R.lvl, pvmax: Math.round(g.sheet.maxHp), reliques: R.relics.length, benedictions: R.bless.length, armes: R.weapons.map(w => w && w.name) }; }, god, pre);
  if (pre) { await p.evaluate(() => window.step(20)); await cap(`${i}-entree`); await p.evaluate(() => { const g = window.game; for (let n = 0; n < 1500 && !(g.boss && g.state === 'play'); n++) window.step(1); window.step(90); }); await cap(`${i}-arene`); await p.evaluate(() => { const g = window.game; g.god = true; for (let n = 0; n < 9000 && !['end', 'dead'].includes(g.state); n++) { if (g.boss && n % 40 === 0) g.boss.hurt(g.boss.max * 0.03, { src: 'skill', quiet: true }); window.step(1); } }); }
  else console.log(JSON.stringify(r));
  await new Promise(q => setTimeout(q, 900)); await cap(`${i}-bilan`);
  const s = await p.evaluate(() => { const g = window.game; if (g.state === 'win' || g.state === 'dead') return document.querySelector('.screen')?.innerText.replace(/\n+/g, ' | ').slice(0, 300); const t = [...document.querySelectorAll('[data-b]')]; const k = g.boons.map(q => q.tag); t[(g.run.seed + g.run.duel) % t.length]?.click(); while (g.run.pts > 0) { const a = g.run.pts; for (let j = 0; j < 30 && g.run.pts === a; j++) g.ui.autoSpend(); if (g.run.pts === a) break; } [...document.querySelectorAll('.screen [data-a=n]')].at(-1)?.click(); return k; });
  if (typeof s === 'string') { console.log('FIN', s); break; } else if (!pre) console.log('   choix', s.join(' / '));
}
console.log(await p.evaluate(() => JSON.stringify({ sauvegarde: localStorage.getItem('bomber-crypte.run'), record: JSON.parse(localStorage.getItem('bomber-crypte.meta') ?? '{}').duel })));
for (const e of errs) console.log('ERREUR', e); await b.close();
