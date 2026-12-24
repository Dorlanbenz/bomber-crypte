// node scripts/village.mjs étape [tours] : bavarde au hasard avec tout le village et vérifie que rien ne casse
import puppeteer from 'puppeteer-core';
const [, , step = '9', tours = '120'] = process.argv;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 480, height: 270 } });
const p = await b.newPage(), err = new Set(); p.on('pageerror', e => err.add(e.message.slice(0, 160))); p.on('console', m => m.type() === 'error' && err.add(m.text().slice(0, 160)));
await p.goto(`http://localhost:5199/?q=bas&hist=${step}&lvl=12&zone=lumignon`); await p.waitForFunction('window.ready', { timeout: 60000 });
const r = await p.evaluate(async tours => {
  const g = window.game, T = g.tale, S = g.run.story, seen = {}, bad = [], t0 = performance.now(); const pump = (n = 3) => { window.step(n, 1 / 30); };
  S.flags.mates = 1; if (T.dir.on) T.dir.skip(); pump(60); g.run.gold = 3000; for (const k of ['gelee', 'os', 'bois', 'champi', 'fer', 'cire', 'cendre']) if (k in S.bag || true) S.bag[k] = 30;
  const npc = g.things.list.filter(t => t.kind === 'npc'); let n = 0, stuck = 0;
  for (; n < tours && performance.now() - t0 < 38000; n++) {
    if (g.tale !== T || g.state !== 'play') { bad.push(`quitté : ${g.state} ${S.zone}`); break; } const t = npc[Math.floor(Math.random() * npc.length)], who = t.data?.id ?? t.data ?? t.label; if (/carte|pancarte|portal/.test(JSON.stringify(who))) continue; T.use(t); let k = 0;
    for (; k < 400 && T.dir.on; k++) { const K = T.dir.talk; if (K.list?.length) { const opt = K.list.map(o => o.t); const i = Math.floor(Math.random() * opt.length); if (/arène/.test(opt[i])) { K.take(opt.length - 1); } else { (seen[who] ??= {})[opt[i].replace(/\d+/g, '#')] = 1; K.take(i); } } else K.next = true; pump(2); }
    if (k >= 400) { stuck++; bad.push(`bloqué : ${JSON.stringify(who)} « ${T.dir.talk.full ?? ''} »`); T.dir.skip(); } pump(4); if (g.run.gold < 0 || Number.isNaN(g.run.gold)) bad.push('or ' + g.run.gold); if (g.run.gold < 200) g.run.gold = 2000; for (const v of Object.values(S.bag)) if (!(v >= 0)) bad.push('sac ' + JSON.stringify(S.bag));
  }
  return { n, stuck, bad: [...new Set(bad)].slice(0, 8), npc: npc.map(t => t.data?.id ?? t.data ?? t.label).join(' '), works: S.works, quests: S.quests, pages: S.pages.length, contract: S.contract, weapons: g.run.weapons.map(w => w && w.name + '+' + (w.up ?? 0)), relics: g.run.relics?.length, seen: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, Object.keys(v)])) };
}, +tours);
console.log(JSON.stringify(r)); console.log('erreurs :', [...err].slice(0, 6)); await b.close();
