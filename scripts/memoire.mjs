// Mémoire au fil des voyages, format téléphone. node scripts/memoire.mjs
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--mute-audio', '--js-flags=--expose-gc'], defaultViewport: { width: 844, height: 390, hasTouch: true, isMobile: true } });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message.slice(0, 160)));
await p.goto('http://localhost:5199/?hist=8&f=chevalier&zone=lumignon&touch'); await p.waitForFunction('window.ready', { timeout: 60000 });
const zones = ['lumignon', 'pre', 'bois', 'caves'];
for (let tour = 0; tour < 4; tour++) for (const z of zones) {
  const r = await p.evaluate(async z => { const g = window.game; g.run.story.zone = z; g.state = 'end'; g.busy = false; await g.level(); for (let i = 0; i < 12; i++) window.step(5); gc(); const i = Object.values(g.eng).find(x => x?.info?.memory)?.info; return { z, geo: i?.memory.geometries, tex: i?.memory.textures, prog: i?.programs?.length, js: Math.round(performance.memory.usedJSHeapSize / 1e6), dom: document.querySelectorAll('*').length }; }, z);
  console.log(tour, JSON.stringify(r));
}
await b.close();
