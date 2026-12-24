// Peut-on rejoindre le portail depuis l'entrée, à pied ? node scripts/coince.mjs "requête" [graines]
import puppeteer from 'puppeteer-core'; const [q, n = '8'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 640, height: 360 } });
const p = await b.newPage(); for (let s = 1; s <= +n; s++) { await p.goto(`http://localhost:5199/?${q}&s=${s * 37}`); await p.waitForFunction('window.ready', { timeout: 60000 });
  console.log(s * 37, await p.evaluate(() => { const g = window.game, G = g.grid, w = g.d.w, h = g.hero, F = G.field(h.x, h.z), at = t => { const c = G.idx(t.x, t.z); return Math.max(...[0, 1, -1, w, -w].map(o => F[c + o])); }; return JSON.stringify({ cle: g.key, portail: g.things.portal && at(g.things.portal), ouvrables: g.things.list.filter(t => /portal|chest|npc/.test(t.kind)).map(t => t.kind + at(t)).join(' '), animal: g.run.pet, garde: g.foes.filter(f => f.boss).length }); })); }
await b.close();
