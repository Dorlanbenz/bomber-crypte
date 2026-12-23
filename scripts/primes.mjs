// Vérifie filons, coffre au sablier et note d'étage : node scripts/primes.mjs [dossier captures]
import puppeteer from 'puppeteer-core';
const dir = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; }); p.on('pageerror', e => console.log('ERREUR', (e.stack ?? e.message).slice(0, 400)));
const shot = n => dir ? p.screenshot({ path: `${dir}-${n}.jpg`, type: 'jpeg', quality: 80 }) : null;
// Présence sur plusieurs graines et étages
for (const [t, s] of [[0, 7], [1, 7], [2, 21], [3, 33], [4, 44]]) {
  await p.goto(`http://localhost:5199/?t=${t}&h=chevalier&lvl=8&s=${s}`); await p.waitForFunction('window.ready', { timeout: 60000 });
  console.log('étage', t + 1, JSON.stringify(await p.evaluate(() => { const g = window.game; window.step(20); return { filons: g.things.list.filter(t => t.kind === 'vein').map(t => t.data), sablier: !!g.prize.sand, texte: g.prize.label().replace(/<[^>]+>/g, '') }; })));
}
await p.goto('http://localhost:5199/?t=1&h=chevalier&lvl=8&s=7'); await p.waitForFunction('window.ready', { timeout: 60000 });
const clear = () => p.evaluate(() => { const g = window.game; g.god = true; for (const f of [...g.foes]) f.vanish(); window.step(5); });
await clear();
for (const kind of ['or', 'mana', 'fer']) {
  const r = await p.evaluate(kind => { const g = window.game, h = g.hero, R = g.run, q = g.grid.free(h.x + 2, h.z, 0.9), t = g.things.make('vein', q.x, q.z, 0, 0, kind); R.mp = 5; const up = R.weapons[R.cur].up, n = g.things.list.length;
    g.things.strike(h.x, h.z, Math.atan2(q.x - h.x, q.z - h.z), 3, 1); const lame = g.things.list.includes(t); window.step(40); return { lame, up, n }; }, kind);
  await shot('filon-' + kind);
  console.log(kind, JSON.stringify({ ...r, ...await p.evaluate(kind => { const g = window.game, R = g.run, t = g.things.list.filter(t => t.kind === 'vein' && t.data === kind).at(-1), k = g.things.picks.length; g.things.blast(t.x, t.z, 2); const o = { ouvert: !g.things.list.includes(t), butin: g.things.picks.length - k, mana: Math.round(R.mp), forge: R.weapons[R.cur].up }; window.step(120); return o; }, kind) }));
}
// Coffre au sablier : perd un rang à 150 s puis 300 s
const s = await p.evaluate(() => { const g = window.game, t = g.prize.sand, h = g.hero, o = []; if (!t) return 'aucun'; const q = g.grid.free(t.x + 1.6, t.z + 1.6, 0.6); h.x = q.x; h.z = q.z; window.step(60); for (const T of [100, 151, 299, 301]) { g.levelT = T; window.step(3); o.push([T, t.data, g.prize.label().replace(/<[^>]+>/g, '')]); } g.levelT = 20; t.data = 'epic'; g.prize.rank = 'epic'; window.step(30); return o; }); console.log('sablier', JSON.stringify(s));
await shot('sablier'); console.log('ouverture', JSON.stringify(await p.evaluate(() => { const g = window.game, t = g.prize.sand; g.things.open(t); window.step(80); return { suivi: g.prize.sand, texte: g.prize.label(), butin: g.things.picks.length }; })));
// Note d'étage : bon et mauvais parcours
for (const [n, f] of [['parfait', { hurt: 0, k: 1, style: 10, time: 200 }], ['moyen', { hurt: 0.9, k: 0.5, style: 3, time: 420 }], ['raté', { hurt: 4, k: 0, style: 0, time: 1500 }]]) console.log(n, JSON.stringify(await p.evaluate(async f => { const m = await import('/src/game/prize.ts'), g = window.game, s = g.run.stats, k = g.mark; s.taken = k.taken + f.hurt * g.sheet.maxHp; s.chests = k.chests + Math.round(g.total.chests * f.k); s.secrets = k.secrets + Math.round(g.total.secrets * f.k); s.parries = k.parries + f.style; s.perfects = k.perfects; s.time = k.time + f.time; return m.grade(g); }, f)));
const e = await p.evaluate(async () => { const m = await import('/src/game/prize.ts'), g = window.game, s = g.run.stats, k = g.mark; s.taken = k.taken; s.chests = k.chests + g.total.chests; s.secrets = k.secrets + g.total.secrets; s.parries = k.parries + 6; s.time = k.time + 260; const a = g.extra.souls; m.payGrade(g); const ames = g.extra.souls - a; g.run.level = 2; g.ui.hudOn(false); g.ui.summary(); await new Promise(r => setTimeout(r, 900)); return { ames, note: document.querySelector('.grade b')?.textContent }; }); console.log('écran', JSON.stringify(e)); await shot('note');
await b.close();
