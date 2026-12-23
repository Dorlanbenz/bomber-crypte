// Un ennemi séparé du héros par un meuble doit le contourner : node scripts/meuble.mjs
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message)); await p.goto('http://localhost:5199/?t=1&h=mage&d=1&s=5&lvl=6&q=bas'); await p.waitForFunction('window.ready', { timeout: 60000 });
console.log(await p.evaluate(() => {
  const g = window.game, h = g.hero, d = g.d; g.god = true; g.input.bot = { x: 0, y: 0, aim: null, held: new Set() }; const er = g.eng.render; g.eng.render = () => {}; const out = [];
  // Couloir de 5 cases libres, un cercle de meuble au milieu, l'ennemi et le héros alignés de part et d'autre.
  let best = null; for (let y = 2; y < d.h - 2 && !best; y++) for (let x = 2; x < d.w - 8 && !best; x++) { let ok = true; for (let v = -1; v <= 1; v++) for (let u = 0; u < 7; u++) { const i = (y + v) * d.w + x + u; if (d.tiles[i] !== 1 || g.grid.near[i].length) ok = false; } if (ok) best = [x, y]; }
  if (!best) return 'pas de place'; const X = u => (best[0] + u) * 2 + 1, Z = best[1] * 2 + 1; const c = { x: X(3), z: Z, r: 0.8 };
  for (let v = -1; v <= 1; v++) for (let u = 2; u <= 4; u++) g.grid.near[(best[1] + v) * d.w + best[0] + u].push(c);
  const kinds = [...new Set(g.foes.map(f => f.def.id))]; for (const k of kinds) { const f = g.foes.find(o => o.def.id === k); if (!f || f.boss) continue; for (const o of g.foes) if (o !== f) { o.x = 3; o.z = 3; o.st = 'sleep'; } f.x = X(1); f.z = Z; f.st = 'chase'; f.vx = f.vz = 0; h.x = X(5); h.z = Z; g.fieldT = 0; let t = -1; for (let i = 0; i < 480; i++) { h.x = X(5); h.z = Z; window.step(1); if (Math.hypot(f.x - h.x, f.z - h.z) < 2.6) { t = i / 60; break; } } out.push(k + ' ' + (t < 0 ? 'N’ARRIVE PAS, reste à ' + Math.hypot(f.x - h.x, f.z - h.z).toFixed(1) + ' (portée ' + (f.def.keep ?? 'mêlée') + ')' : 'arrive en ' + t.toFixed(1) + ' s')); f.vanish(); }
  g.eng.render = er; return out.join('\n');
})); await b.close();
