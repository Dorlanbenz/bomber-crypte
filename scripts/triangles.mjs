// Les plus gros objets de la scène : node scripts/triangles.mjs "requête"
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio', '--use-angle=d3d11'], defaultViewport: { width: 844, height: 390, isMobile: true, hasTouch: true } }); const p = await b.newPage();
await p.goto(`http://localhost:5199/?${process.argv[2]}`); await p.waitForFunction('window.ready', { timeout: 60000 });
console.log((await p.evaluate(() => { const g = window.game, T = g.tale; for (let i = 0; i < 40 && T?.dir.on; i++) { window.step(6); T.dir.skip(); } window.step(300); const L = [];
  g.eng.scene.traverseVisible(m => { if (!m.isMesh) return; const u = (m.geometry.index?.count ?? m.geometry.attributes.position?.count ?? 0) / 3, n = m.isInstancedMesh ? m.count : 1; L.push([Math.round(u * n), `${m.name || m.parent?.name || '?'} ${m.type} ${Math.round(u)}x${n} ${m.material?.type?.replace('Material', '') ?? ''}${m.castShadow ? ' ombre' : ''}${m.isSkinnedMesh ? ' os' : ''}${m.frustumCulled ? '' : ' toujours'}`]); });
  L.sort((a, b) => b[0] - a[0]); return ['total ' + L.reduce((a, l) => a + l[0], 0) + ' en ' + L.length, ...L.slice(0, 16).map(l => l.join('  '))]; })).join('\n')); await b.close();
