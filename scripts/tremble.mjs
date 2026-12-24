// node scripts/tremble.mjs [étape] : mesure la stabilité de pose des PNJ au repos (plus grand saut d'angle d'un os entre deux images, en degrés)
import puppeteer from 'puppeteer-core';
const [, , step = '9'] = process.argv;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 480, height: 270 } });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message.slice(0, 160)));
await p.goto(`http://localhost:5199/?q=bas&hist=${step}&lvl=12&zone=lumignon`); await p.waitForFunction('window.ready', { timeout: 60000 });
const r = await p.evaluate(() => {
  const g = window.game, T = g.tale; if (T.dir.on) T.dir.skip(); window.step(90, 1 / 30);
  const out = []; for (const f of T.dir.folk.values()) {
    if (f.id === 'zero') continue; g.hero.x = f.x + 1.6; g.hero.z = f.z + 1.6; window.step(60, 1 / 60);
    const bones = []; f.m.root.traverse(o => o.isBone && bones.push(o)); let prev = bones.map(o => o.quaternion.clone()), max = 0, sum = 0, n = 0, x = f.x, z = f.z, moved = 0;
    for (let i = 0; i < 180; i++) { window.step(1, 1 / 60); let m = 0; bones.forEach((o, k) => { const a = prev[k].angleTo(o.quaternion) * 57.3; if (a > m) m = a; prev[k].copy(o.quaternion); }); const d = Math.hypot(f.x - x, f.z - z); x = f.x; z = f.z; if (d > .001) { moved++; continue; } max = Math.max(max, m); sum += m; n++; }
    out.push({ id: f.id, os: bones.length, max: +max.toFixed(2), moy: +(sum / Math.max(1, n)).toFixed(3), marche: moved });
  } return out;
});
for (const o of r) console.log(`${o.id.padEnd(12)} os ${o.os} | saut max ${o.max}° | moyen ${o.moy}° | images en marche ${o.marche}`);
const pire = Math.max(...r.map(o => o.max)); console.log(`${r.length} PNJ, pire saut ${pire}°/image`); await b.close(); process.exit(pire > 12 ? 1 : 0);
