// Pouvoirs des dix armes légendaires, comparés à la même arme épique. usage : node scripts/legend.mjs
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const err = []; let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'RATÉ', n, x); };
const ARMS = { chevalier: ['epee', 'hache', 'espadon', 'marteau'], artificier: ['arbalete', 'canon', 'dagues'], mage: ['sceptre', 'baguette', 'grimoire'] };
for (const h in ARMS) {
  const p = await b.newPage(); p.on('pageerror', e => err.push(String(e.stack ?? e).slice(0, 400))); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  await p.goto(`http://localhost:5199/?t=0&h=${h}&d=1&s=5&lvl=6&q=bas`); await p.waitForFunction('window.ready', { timeout: 60000 });
  for (const base of ARMS[h]) {
    const r = await p.evaluate(base => {
      const g = window.game, H = g.hero, I = g.input; g.god = true; I.bot = { x: 0, y: 0, aim: null, held: new Set() }; if (g.state === 'cine') window.step(230);
      const essai = rar => {
        for (const f of [...g.foes]) f.vanish(); I.acts.clear(); window.step(60); const w = g.run.weapons[g.run.cur]; w.base = base; w.rarity = rar; w.power = 1; g.legend.clear(); H.equip(); g.refresh();
        window.S0 ??= { x: H.x, z: H.z }; const x0 = window.S0.x, z0 = window.S0.z, tir = !['epee', 'hache', 'espadon', 'marteau', 'dagues'].includes(base), D = tir ? 5 : 1.7, fs = []; let tot = 0; const o = { shots: 0, stun: 0, frost: 0, max: 0 };
        const add = (dx, dz, hp) => { const f = g.spawn('minion', x0 + dx, z0 + dz); f.hp = f.max = hp; f.ax = x0 + dx; f.az = z0 + dz; const hu = f.hurt.bind(f); f.hurt = (d, q) => { const a = f.hp; hu(d, q); const k = a - f.hp; tot += k; o.max = Math.max(o.max, k); if (f !== fs[0]) o.autres = (o.autres ?? 0) + 1; }; fs.push(f); return f; };
        const tue = base === 'marteau' || base === 'grimoire'; add(0, D, tue ? 1 : 1e6); add(2, D + 1.2, 1e6); add(-2, D + 1.2, 1e6);
        const sh = g.combat.shoot.bind(g.combat); g.combat.shoot = q => { if (!q.foe) o.shots++; return sh(q); };
        for (let i = 0; i < 300; i++) { for (const f of fs) if (!f.gone) { f.stunT = 0.5; if (f !== fs[0] && f.stunT > 1) o.stun++; f.x = f.ax; f.z = f.az; if (base === 'dagues') f.rot = 0; } H.x = x0; H.z = z0; g.aim.x = x0; g.aim.z = z0 + D; if (i % 9 === 0) I.press('attack'); if (H.charges < 2) H.charges = 2; window.step(1); for (const f of fs) if (f.frozen > 0) o.frost++; }
        g.combat.shoot = sh; o.tot = Math.round(tot); o.max = Math.round(o.max); o.st = H.st; for (const f of fs) if (!f.gone) f.vanish(); window.step(60); return o;
      };
      return { epique: essai(2), legende: essai(3), nom: g.legend.def?.name };
    }, base);
    console.log(base, r.nom, JSON.stringify(r.epique), JSON.stringify(r.legende)); const e = r.epique, l = r.legende;
    ok(base + ' : dégâts en hausse', l.tot > e.tot * 1.08, `${e.tot} > ${l.tot} (×${(l.tot / e.tot).toFixed(2)})`);
    ok(base + ' : effet visible', { epee: l.shots > e.shots, hache: l.max > e.max * 1.3, espadon: (l.autres ?? 0) > (e.autres ?? 0), marteau: (l.autres ?? 0) > (e.autres ?? 0), arbalete: l.shots > e.shots * 1.5, canon: (l.autres ?? 0) > (e.autres ?? 0), dagues: l.max > e.max * 1.2, sceptre: l.frost > 0, baguette: l.shots > e.shots * 1.5, grimoire: l.shots > e.shots }[base]);
  } await p.close();
}
console.log(err.length ? 'ERREURS ' + [...new Set(err)].join('\n') : 'aucune erreur', bad ? bad + ' RATÉS' : 'TOUT BON'); await b.close();
