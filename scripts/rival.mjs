// Fait apparaître le Rival à un étage et mesure le duel. usage : node scripts/rival.mjs étage(0-4) secondes [capture]
import puppeteer from 'puppeteer-core';
const [L = '1', sec = '30', shot] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } }).catch(e => { console.log(String(e)); process.exit(1); });
const p = await b.newPage(); const err = []; p.on('pageerror', e => err.push(String(e))); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await p.goto(`http://localhost:5199/?t=${L}&h=chevalier&lvl=${3 + L * 3}&s=7&q=moyen&bot`); await p.waitForFunction('window.ready', { timeout: 60000 });
const r = await p.evaluate(async (sec, L) => { const g = window.game, log = []; const nl = f => log.push(f);
  for (const f of g.foes) if (Math.hypot(f.x - g.hero.x, f.z - g.hero.z) < 16) { f.gone = true; } if (L == 4) g.run.rival = true; g.run.stats.kills += 20;
  let bombs = 0, seen = 0, t0 = 0, minD = 99, hp0 = g.hero.hp, end = ''; const ob = g.combat.bomb.bind(g.combat); g.combat.bomb = (...a) => { if (a[4]) bombs++; return ob(...a); };
  const er = g.eng.render; g.eng.render = () => {}; let after = 0; const st = {}; for (let i = 0; i < sec * 30; i++) { window.step(1, 1 / 30); const f = g.foes.find(o => o.def.id === 'rival'); if (f && !f.gone) { seen++; st[f.st] = (st[f.st] ?? 0) + 1; if (seen === 1) nl('arrivée ' + (i / 30).toFixed(1) + 's'); t0 = f.hp / f.max; } else if (seen && !end) { end = (i / 30).toFixed(1) + 's'; nl('fin ' + end + ' pv ' + t0.toFixed(2)); } if (end && ++after > 100) break; if (i % 60 === 0) await new Promise(q => setTimeout(q)); }
  g.eng.render = er; window.step(1); return { log, bombs, st, pal: !!g.extra.pal, heroPV: Math.round(g.run.hp ?? -1), etat: g.state, rival: g.run.rival, armes: g.things.list.filter(t => /weapon|chest/.test(t.kind)).length, bannieres: document.querySelector('.banner')?.textContent }; }, +sec, L);
console.log(L, JSON.stringify(r), err.slice(0, 3)); if (shot) await p.screenshot({ path: shot, type: 'jpeg', quality: 80 }); await b.close();
