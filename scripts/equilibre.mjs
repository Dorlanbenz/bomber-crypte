// Durée et dégâts de chaque gardien de l'histoire, joués par le robot : node scripts/equilibre.mjs "étape:gardien:niveau,…" [héros]
import puppeteer from 'puppeteer-core';
const [list, f = 'chevalier'] = process.argv.slice(2); const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 240000, args: ['--use-angle=d3d11', '--enable-gpu', '--mute-audio'], defaultViewport: { width: 640, height: 360 } });
for (const e of list.split(',')) {
  const [n, id, lvl] = e.split(':'); const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.stack.slice(0, 300))); await p.goto(`http://localhost:5199/?hist=${n}&f=${f}&lvl=${lvl}&s=5&bot&riche&q=bas`); await p.waitForFunction('window.ready', { timeout: 60000 });
  console.log(e, f, JSON.stringify(await p.evaluate(async id => { const g = window.game, er = g.eng.render; g.eng.render = () => {}; for (let i = 0; i < 200 && g.state !== 'play'; i++) { window.step(10); g.tale?.dir.skip(); } if (g.boss?.def.id !== id) { for (const f of g.foes) f.gone = true; const r = [...g.d.rooms].sort((a, b) => b.w * b.h - a.w * a.h)[0]; if (!g.boss) { g.hero.place((r.x + r.w / 2) * 2, (r.y + r.h / 2) * 2 + 4, 0); g.startBoss(id, r); } }
    let t = 0, lost = 0, hp = g.run.hp, max = 0, low = 1, seen = 0; g.run.pots = [0, 0]; const t0 = performance.now(); for (; t < 60 * 240 && performance.now() - t0 < 24000; t++) { window.step(1); if (g.boss) { seen = 1; max = g.boss.max; } if (g.run.hp < hp) lost += hp - g.run.hp; hp = g.run.hp; low = Math.min(low, hp / g.sheet.maxHp); if (g.state === 'dead' || g.state === 'end' || (seen && !g.boss)) break; if (g.state === 'scene') g.tale?.dir.skip(); }
    return { sec: Math.round(t / 60), pv: Math.round(max), reste: g.boss ? Math.round(g.boss.hp) : 0, vieMax: g.sheet.maxHp, perdu: Math.round(lost), bas: +low.toFixed(2), etat: g.state }; }, id)));
  await p.close();
}
await b.close();
