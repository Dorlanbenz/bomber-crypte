// Entrer chez le gardien avec des ennemis en pleine attaque ne doit rien casser : node scripts/poursuite.mjs
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--mute-audio'] });
for (let t = 0; t < 5; t++) {
  const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message)); await p.goto(`http://localhost:5199/?t=${t}&h=chevalier&d=1&s=${30 + t}&lvl=8&q=bas`); await p.waitForFunction('window.ready', { timeout: 60000 });
  console.log('étage', t + 1, await p.evaluate(() => {
    const g = window.game, h = g.hero; g.god = true; g.input.bot = { x: 0, y: 0, aim: null, held: new Set() }; if (g.state === 'cine') window.step(230); const er = g.eng.render; g.eng.render = () => {};
    const r = g.d.rooms.find(o => o.kind === 'guardian'), F = g.foes.filter(f => !f.boss && f.def.id !== 'voleur').slice(0, 6); let i = 0;
    try { F.forEach((f, k) => { f.x = h.x + 2 + k % 2; f.z = h.z; f.st = 'chase'; }); for (; i < 600; i++) { window.step(1); if (F.some(f => f.st === 'wind')) break; }
      const n = F.filter(f => f.st === 'wind').length; h.x = (r.x + r.w / 2) * 2; h.z = (r.y + r.h / 2) * 2 + 1; const seen = new Set(); for (i = 0; i < 900; i++) { window.step(1); seen.add(g.state); }
      g.eng.render = er; return `${n} attaque(s) en cours à l'entrée, combat ${g.fight ? 'lancé' : 'PAS lancé'}, états ${[...seen].join(' ')}, ok`; } catch (e) { return 'PLANTE à l’image ' + i + ' : ' + e.message; }
  })); await p.close();
} await b.close();
