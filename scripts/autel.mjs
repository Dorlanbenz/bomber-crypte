// Vérifie l'autel de sang : node scripts/autel.mjs [dossier captures]
import puppeteer from 'puppeteer-core';
const dir = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; }); p.on('pageerror', e => console.log('ERREUR', (e.stack ?? e.message).slice(0, 400)));
await p.goto('http://localhost:5199/?t=1&h=mage&lvl=8&s=7'); await p.waitForFunction('window.ready', { timeout: 60000 });
await p.evaluate(() => { const g = window.game, h = g.hero; for (const f of [...g.foes]) f.vanish(); window.step(300); const q = g.grid.free(h.x + 2, h.z - 1, 1.1); g.things.make('blood', q.x, q.z, 0, 0, '0'); g.run.hp = g.sheet.maxHp; window.step(60); });
for (let i = 0; i < 6; i++) {
  console.log(JSON.stringify(await p.evaluate(() => { const g = window.game, R = g.run, t = g.things.list.filter(t => t.kind === 'blood').at(-1), a = { pv: R.hp, texte: t.label, proche: g.things.near === t, or: R.gold, rel: R.relics.length, deg: g.sheet.dmg }; g.input.press('use'); window.step(4); const pv = R.hp; window.step(110); return { ...a, apres: pv, maxi: g.sheet.maxHp, reliques: R.relics.length - a.rel, butin: g.things.picks.length, or2: R.gold, pactes: (R.pacts ?? []).length, degats: [a.deg, g.sheet.dmg], use: t.used }; })));
  if (dir && i === 1) await p.screenshot({ path: `${dir}-autel.jpg`, type: 'jpeg', quality: 82 });
  if (i === 3) await p.evaluate(() => { const g = window.game; g.run.hp = g.sheet.maxHp; window.step(2); });
}
await b.close();
