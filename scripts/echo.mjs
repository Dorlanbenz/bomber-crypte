// L'écho du dernier héros tombé : chute, or gardé, réapparition, combat, récompense. usage : node scripts/echo.mjs [dossier de captures]
import puppeteer from 'puppeteer-core';
const dir = process.argv[2], b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const err = []; let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'RATÉ', n, x); };
for (const [h, arme] of [['chevalier', 'hache'], ['artificier', 'arbalete'], ['mage', 'baguette']]) {
  const c = await b.createBrowserContext(), p = await c.newPage(); p.on('pageerror', e => err.push(String(e.stack ?? e).slice(0, 400))); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  const play = async () => { await p.waitForFunction('window.game && ["cine","play"].includes(window.game.state)', { timeout: 60000 }); await p.evaluate(() => { if (window.game.state === 'cine') window.step(230); window.step(30); }); };
  await p.goto(`http://localhost:5199/?t=1&h=${h}&d=1&s=5&lvl=5&q=bas`); await p.waitForFunction('window.ready', { timeout: 60000 }); await play();
  const chute = await p.evaluate(arme => {
    const g = window.game, H = g.hero, r = g.d.rooms.find(r => r.kind === 'combat'); localStorage.setItem('bomber-crypte.run', JSON.stringify(g.run)); const q = g.grid.free((r.x + r.w / 2) * 2, (r.y + r.h / 2) * 2); H.x = q.x; H.z = q.z;
    const avant = !!g.extra.echo; Object.assign(g.run.weapons[g.run.cur], { base: arme, rarity: 2, name: 'Arme témoin' }); g.run.gold = 101; g.run.hp = 0; H.x = q.x; H.z = q.z; g.heroDied(); return { avant, x: q.x, z: q.z, m: JSON.parse(localStorage.getItem('bomber-crypte.meta')).echo, run: JSON.parse(localStorage.getItem('bomber-crypte.run')).gold };
  }, arme);
  ok(h + ' : rien avant la première chute', !chute.avant); ok(h + ' : écho noté', chute.m?.hero === h && chute.m.gold === 51 && chute.run === 50 && chute.m.weapon.name === 'Arme témoin', JSON.stringify([chute.m?.gold, chute.run]));
  await p.evaluate(() => { window.game.retry(); }); await play();
  const vu = await p.evaluate(() => { const g = window.game, f = g.extra.echo; return f && { x: f.x, z: f.z, hp: f.max, arme: !!f.def.look.right, st: f.st }; });
  ok(h + ' : écho à l’endroit de la chute', !!vu && Math.hypot(vu.x - chute.x, vu.z - chute.z) < 2.5, JSON.stringify(vu)); if (!vu) continue;
  const lutte = await p.evaluate(() => {
    const g = window.game, H = g.hero, f = g.extra.echo, at = new Set(); g.god = true; g.input.bot = { x: 0, y: 0, aim: null, held: new Set() }; for (const q of [...g.foes]) if (q !== f) q.vanish();
    let touche = 0; const hu = H.hurt?.bind(H); if (hu) H.hurt = (...a) => { touche++; return hu(...a); }; const q = g.grid.free(f.x + 4, f.z); H.x = q.x; H.z = q.z;
    for (let i = 0; i < 1200; i++) { window.step(1); if (f.st === 'wind' || f.st === 'act') at.add(f.atk?.id); } H.hurt = hu; const o = { at: [...at], touche, d: Math.hypot(f.x - H.x, f.z - H.z), st: f.st }; H.x = f.x + 3; H.z = f.z; window.step(20); return o;
  });
  ok(h + ' : il attaque', lutte.at.length >= 1 && lutte.touche > 0, JSON.stringify(lutte));
  if (dir) await p.screenshot({ path: `${dir}/echo-${h}.jpg`, quality: 80, type: 'jpeg' });
  const fin = await p.evaluate(() => {
    const g = window.game, f = g.extra.echo; const or = g.run.gold; f.hurt(1e6, {}); window.step(40); const pieces = g.things.picks.filter(q => q.kind === 'coin').reduce((a, q) => a + q.n, 0), H = g.hero; H.x = f.x; H.z = f.z; window.step(240);
    return { mort: f.gone || f.st === 'dead', pieces, gagne: g.run.gold - or, arme: g.things.list?.filter(t => t.weapon).map(t => t.weapon.name) ?? null, meta: JSON.parse(localStorage.getItem('bomber-crypte.meta')) };
  });
  ok(h + ' : vaincu, or rendu', fin.mort && fin.gagne >= 51, `${fin.gagne} pièces`); ok(h + ' : arme rendue', !!fin.arme?.includes('Arme témoin'), JSON.stringify(fin.arme)); ok(h + ' : écho effacé, exploit', !fin.meta.echo && fin.meta.count.echo === 1 && fin.meta.done.includes('echo'));
  await c.close();
}
// Nouvelle partie, autre graine, autre héros
{ const c = await b.createBrowserContext(), p = await c.newPage(); p.on('pageerror', e => err.push(String(e.stack ?? e).slice(0, 400)));
  await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; if (!localStorage.getItem('bomber-crypte.meta')) localStorage.setItem('bomber-crypte.meta', JSON.stringify({ v: 1, souls: 0, total: 0, ups: {}, kills: {}, done: [], wins: 0, loop: 0, count: {}, daily: null, echo: { hero: 'mage', level: 2, seed: 999, x: 1, z: 1, gold: 40, weapon: { base: 'baguette', rarity: 1, level: 3, up: 0, mods: {}, name: 'Baguette perdue' } } })); });
  for (const t of [1, 2]) { await p.goto(`http://localhost:5199/?t=${t}&h=chevalier&d=1&s=5&lvl=5&q=bas`); await p.waitForFunction('window.ready', { timeout: 60000 }); const r = await p.evaluate(() => { const g = window.game; if (g.state === 'cine') window.step(230); window.step(30); const f = g.extra.echo; if (!f) return null; const s = g.d.rooms.find(r => f.x > r.x * 2 && f.x < (r.x + r.w) * 2 && f.z > r.y * 2 && f.z < (r.y + r.h) * 2)?.kind; g.god = true; f.hurt(1e6, {}); window.step(60); return { s, arme: g.things.list?.some(t => t.weapon?.name === 'Baguette perdue') }; });
    ok(t === 1 ? 'autre étage : pas d’écho' : 'bon étage, autre donjon : salle de combat, arme d’un autre héros non rendue', t === 1 ? !r : r?.s === 'combat' && !r.arme, JSON.stringify(r)); } }
console.log(err.length ? 'ERREURS ' + [...new Set(err)].join('\n') : 'aucune erreur', bad ? bad + ' RATÉS' : 'TOUT BON'); await b.close();
