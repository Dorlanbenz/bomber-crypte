// Duel contre un gardien précis, joué par le pilote automatique. usage : node scripts/boss.mjs id étage(0-4) secondes [capture] [héros] [instant de capture]
import puppeteer from 'puppeteer-core';
const [id = 'mechefolle', L = '0', sec = '90', shot, h = 'chevalier', at = '9'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); const err = []; p.on('pageerror', e => err.push(String(e))); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await p.goto(`http://localhost:5199/?t=${L}&h=${h}&lvl=${3 + L * 3}&s=7&q=moyen&bot`); await p.waitForFunction('window.ready', { timeout: 60000 });
await p.evaluate(id => { const g = window.game; g.extra.force = id; const r = g.d.rooms.find(r => r.kind === 'guardian'); for (const f of g.foes) f.gone = true;
  window.S = { t: 0, used: {}, dmg: 0, deaths: 0, stun: 0, end: '', hp: [], back: 0 }; g.hero.x = (r.x + r.w / 2) * 2; g.hero.z = (r.y + r.h / 2) * 2 + 3; g.cam?.snap?.(); }, id);
const run = n => p.evaluate(n => { const g = window.game, S = window.S, er = g.eng.render; g.eng.render = () => {};
  for (let i = 0; i < n && !S.end; i++) { const h0 = g.run.hp; window.step(1, 1 / 30); S.t += 1 / 30; const f = g.boss; if (g.run.hp < h0) S.dmg += h0 - g.run.hp;
    if (f) { S.seen = 1; S.name = f.name; S.max = Math.round(f.max); S.pc = Math.round(100 * f.hp / f.max); if (f.st === 'stun') S.stun++; const a = f.atk ?? f['atk']; if (a && a !== S.last) S.used[a.id] = (S.used[a.id] ?? 0) + 1; S.last = a; if (f.twin) { S.twinPc = Math.round(100 * f.twin.hp / f.twin.max); S.tw = (S.tw ?? 0) + (f.twin.st === 'wind' ? 1 : 0); } S.phase = f.phase; }
    else if (S.seen) S.end = 'vaincu'; if (g.state === 'dead' || g.hero.dead) S.end = 'héros mort'; }
  g.eng.render = er; delete S.last; window.step(1); return { ...S, t: +S.t.toFixed(1), foesLeft: g.foes.filter(f => !f.gone).map(f => f.def.id), etat: g.state }; }, n);
if (shot) { const t0 = Math.round(+at * 30); await run(t0); for (let i = 0; i < 20; i++) { const w = await p.evaluate(() => { window.step(1, 1 / 30); return [game.boss, game.boss?.twin].some(f => f?.st === 'wind'); }); if (w) break; } await p.evaluate(() => window.step(8, 1 / 30)); await p.screenshot({ path: shot, type: 'jpeg', quality: 82 }); }
console.log(id, JSON.stringify(await run(sec * 30)), err.slice(0, 3)); await b.close();
