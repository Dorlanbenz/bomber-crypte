// Familiers : node scripts/pets.mjs préfixe
import puppeteer from 'puppeteer-core';
const pre = process.argv[2]; const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; }); p.on('pageerror', e => console.log('ERREUR', (e.stack ?? e.message).slice(0, 400)));
const cap = n => p.screenshot({ path: `${pre}-${n}.jpg`, type: 'jpeg', quality: 85 }); const js = (f, ...a) => p.evaluate(f, ...a);
await p.goto('http://localhost:5199/?t=0&h=chevalier&s=5'); await p.waitForFunction('window.ready', { timeout: 60000 });
console.log('socle', await js(() => { const g = window.game; window.step(230); g.god = true; const n = g.things.list.find(t => t.kind === 'nest'); if (!n) return 'absent'; for (const f of [...g.foes]) f.hurt(1e6, { quiet: true, src: 'skill' }); const q = g.grid.free(n.x + 1.6, n.z + 1.2, 0.5); g.hero.x = q.x; g.hero.z = q.z; g.zoom = 8; window.step(60); return g.things.near?.kind; })); await cap('socle');
await js(() => { window.game.input.press('use'); window.step(3); }); await new Promise(r => setTimeout(r, 500)); await cap('choix'); await p.click('[data-p="0"]'); await js(() => window.step(50));
for (const id of ['meche', 'lueur', 'loquet']) {
  console.log(id, await js(id => { const g = window.game; g.run.pet = { id, lvl: 1 }; g.adopt(id, { x: g.hero.x + 1, z: g.hero.z + 0.6 }); g.zoom = 7; window.step(70); const near = g.things.near?.kind ?? null; g.input.press('use'); window.step(24); return { near, etat: g.state }; }, id)); await cap(id);
  console.log('  effet', JSON.stringify(await js(id => { const g = window.game, R = g.run, h = g.hero; g.pet.grow(); g.zoom = 9; g.god = false;
    if (id === 'loquet') { g.things.drop('coin', h.x + 5, h.z, 7); const a = R.gold; window.step(240); return { orAvant: a, orApres: R.gold, niv: R.pet.lvl }; }
    const f = g.spawn('warrior', h.x + 3.5, h.z, { room: -1, alert: true }); f.max = f.hp = 4000; if (id === 'lueur') R.hp = g.sheet.maxHp * 0.24; const hp = R.hp; g.god = id === 'meche'; let m = 0; for (let i = 0; i < 420; i++) { window.step(1); if (id === 'meche' && f.hp < 4000 && !m) { m = i; break; } } const r = { ennemi: Math.round(f.hp), vieAvant: Math.round(hp), vieApres: Math.round(R.hp), image: m, niv: R.pet.lvl }; return r; }, id))); await cap(id + '2'); await js(() => { const g = window.game; g.god = true; for (const f of [...g.foes]) f.hurt(1e6, { quiet: true, src: 'skill' }); window.step(120); });
}
await b.close();
