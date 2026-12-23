// Partie jouée par le bot : node scripts/play.mjs sortie "t=0&h=chevalier&bot" secondesDeJeu nombreDeCaptures
import puppeteer from 'puppeteer-core';
const [out, query, sec = '60', shots = '4', skipCine = '1'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 240000, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--no-first-run', '--mute-audio'], defaultViewport: { width: 1600, height: 900 } });
const p = await b.newPage(); const errs = new Map(); const E = t => errs.set(t, (errs.get(t) ?? 0) + 1); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') E('[' + m.type() + '] ' + m.text().slice(0, 500)); }); p.on('pageerror', e => E('ERREUR ' + (e.stack ?? e.message).slice(0, 700)));
await p.goto('http://localhost:5199/?' + query); await p.waitForFunction('window.ready', { timeout: 90000 }).catch(() => console.log('pas prêt'));
const N = +shots, S = +sec / N;
for (let i = 0; i < N; i++) {
  const r = await p.evaluate((s, skip) => { const g = window.game, R0 = g.eng.renderer.render; if (skip && g.state === 'cine') window.step(230); const t = performance.now(); let n = 0; try { // Sans rendu entre deux captures pour aller vite.
    const er = g.eng.render; g.eng.render = () => {}; for (; n < s * 60; n++) { window.step(1); if (g.state === 'dead' || g.state === 'end' || g.state === 'win') break; if (performance.now() - t > 40000) break; } g.eng.render = er; window.step(3); } catch (e) { return { err: (e.stack ?? String(e)).slice(0, 900) }; }
    const R = g.run; return { etat: g.state, hp: Math.round(R.hp) + '/' + Math.round(g.sheet.maxHp), niv: R.lvl, or: Math.round(R.gold), tues: R.stats.kills, parades: R.stats.parries, t: Math.round(R.stats.time), foes: g.foes.length, pos: [g.hero.x.toFixed(1), g.hero.z.toFixed(1)], cle: g.key, coffres: R.stats.chests, ms: ((performance.now() - t) / (n + 1)).toFixed(1), log: g.bot?.log.splice(0) }; }, S, skipCine === '1');
  console.log(JSON.stringify(r)); await p.screenshot({ path: `${out}${i}.jpg`, type: 'jpeg', quality: 82 }); if (r.err) break;
  if (r.etat === 'dead') { await p.evaluate(() => { window.game.retry(); }); await new Promise(r => setTimeout(r, 4000)); } if (r.etat === 'end' || r.etat === 'win') break;
}
for (const [k, n] of errs) console.log(n + '×', k); await b.close();
