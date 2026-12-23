// Coup chargé et coup d'élan, arme par arme : dégâts, relâchement, annulations. usage : node scripts/charge.mjs
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const err = []; let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'RATÉ', n, x); };
for (const h of ['chevalier', 'artificier', 'mage']) {
  const p = await b.newPage(); p.on('pageerror', e => err.push(String(e.stack ?? e).slice(0, 400))); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  await p.goto(`http://localhost:5199/?t=0&h=${h}&d=1&s=5&lvl=6&q=bas`); await p.waitForFunction('window.ready', { timeout: 60000 });
  for (const style of h === 'chevalier' ? ['sword', 'heavy'] : h === 'artificier' ? ['dagger', 'bolt'] : ['staff']) {
    const r = await p.evaluate(style => {
      const g = window.game, H = g.hero, I = g.input; g.god = true; I.bot = { x: 0, y: 0, aim: null, held: new Set() }; for (const f of [...g.foes]) f.vanish(); if (g.state === 'cine') window.step(230); window.step(60);
      g.run.weapons[g.run.cur].base = { sword: 'epee', heavy: 'espadon', dagger: 'dagues', bolt: 'arbalete', staff: 'sceptre' }[style]; H.equip(); g.refresh(); g.run.crit = 0;
      const f = g.spawn('minion', H.x, H.z + 1.7); f.hp = f.max = 1e6; const log = []; const hu = f.hurt.bind(f); f.hurt = (d, o) => { log.push(d); hu(d, o); };
      const S0 = (window.S0 ??= { x: H.x, z: H.z }); const reset = n => { I.acts.clear(); H.x = S0.x; H.z = S0.z; for (let i = 0; i < n; i++) { window.step(1); f.stunT = 1; f.x = H.x; f.z = H.z + 1.7; g.aim.x = f.x; g.aim.z = f.z; } log.length = 0; }; const run = n => { const s = new Set(); for (let i = 0; i < n; i++) { f.stunT = 1; f.x = H.x; f.z = H.z + 1.7; g.aim.x = f.x; g.aim.z = f.z; window.step(1); s.add(H.st); } return [...s]; };
      const o = {}, clic = () => { I.press('attack'); }; const max = () => log.length ? Math.round(Math.max(...log)) : 0;
      reset(90); clic(); run(70); o.clic = max(); o.nClic = log.length;
      reset(90); clic(); I.acts.add('attack'); const e1 = run(95); o.etats = e1.join(' '); o.plein = +H.load.toFixed(2); log.length = 0; I.acts.clear(); run(60); o.charge = max(); o.fin = H.st;
      reset(90); clic(); I.acts.add('attack'); run(300); o.auto = log.filter(d => d > o.clic * 2).length; reset(90); o.fin2 = H.st;
      reset(90); I.press('dodge'); window.step(24); clic(); run(60); o.elan = max();
      reset(90); clic(); I.acts.add('attack'); run(70); const av = H.st; I.press('dodge'); run(4); o.annule = av + '>' + H.st; I.acts.clear(); run(80); o.fin3 = H.st + ' ' + H.load; f.vanish(); window.step(20); return o;
    }, style);
    const mel = ['sword', 'heavy', 'dagger'].includes(style); console.log(style, JSON.stringify(r));
    if (mel) { ok('coup chargé', r.plein === 1 && r.charge > r.clic * 2.2, `${r.clic} > ${r.charge}`); ok('part seul si on garde le clic', r.auto >= 1, `${r.auto}`); ok('esquive pendant la charge', /charge>dodge/.test(r.annule), r.annule); } else ok('pas de charge', !/charge/.test(r.etats));
    ok('coup d’élan', r.elan > r.clic * 1.25, `${r.elan}`); ok('retour au calme', r.fin === 'free' && r.fin2 === 'free' && r.fin3 === 'free 0');
  } await p.close();
}
console.log(err.length ? 'ERREURS ' + [...new Set(err)].join('\n') : 'aucune erreur', bad ? bad + ' RATÉS' : 'TOUT BON'); await b.close();
