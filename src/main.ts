import './ui/style.css';
import { AFFIXES } from './data/foes.ts';
import { panne } from './ui/panne.ts';
const q = new URLSearchParams(location.search);
if (q.has('l') || q.has('z')) void import('./preview.ts');
else void (async () => {
  const [{ Game }, { Bot }, { loadAll }, { startReel }, { newRun, derive }, { SKILLS }] = await Promise.all([import('./game/game.ts'), import('./game/bot.ts'), import('./render/assets.ts'), import('./render/reel.ts'), import('./game/run.ts'), import('./data/items.ts')]);
  const g = new Game(document.getElementById('c') as HTMLCanvasElement, document.getElementById('ui')!); const w = window as unknown as Record<string, unknown>; w.game = g; w.AFFIXES = AFFIXES; await document.fonts.ready; await loadAll(k => g.ui.boot(k)); await startReel(); await import('./render/pc.ts').then(p => p.pcLoad([...new Set(Object.values(p.ARMES))], true)); (await import('./render/who.ts')).dress();
  if (q.has('hist')) { // Banc d'essai de l'histoire : ?hist=étape&f=classe&lvl=niveau.
    const { bench } = await import('./story/bench.ts'); g.applyOpt(); g.eng.autoOn = false; g.eng.setQuality((q.get('q') || 'moyen') as 'moyen'); g.run = bench(q); g.sheet = derive(g.run); g.run.hp = g.sheet.maxHp; g.run.mp = g.sheet.maxMp; await g.level(); if (q.has('bot')) g.bot = new Bot(g); w.step = (n: number, dt = 1 / 60) => { for (let i = 0; i < n; i++) g.frame(dt, dt); }; w.ready = true; return;
  }
  if (q.has('t')) { // Banc d'essai : ?t=étage&h=héros&lvl=niveau, avance image par image avec step().
    const L = +(q.get('t') || 0), lv = +(q.get('lvl') || 1 + L * 3), hero = (q.get('h') || 'chevalier') as 'chevalier'; g.applyOpt(); g.eng.autoOn = false; g.eng.setQuality((q.get('q') || 'moyen') as 'moyen'); const R = newRun(hero, +(q.get('d') || 1) as 1, +(q.get('s') || 42)); R.level = L; R.lvl = lv; R.pts = lv - 1; for (const s of SKILLS[hero]) if (s.lvl <= lv) R.skills[s.id] = 1; R.gold = 200 * L; g.run = R; g.sheet = derive(R); R.hp = g.sheet.maxHp; R.mp = g.sheet.maxMp; await g.level(); if (q.has('bot')) { g.bot = new Bot(g); while (R.pts > 0) g.ui.autoSpend(); } w.step = (n: number, dt = 1 / 60) => { for (let i = 0; i < n; i++) g.frame(dt, dt); }; w.ready = true; return;
  }
  if (q.has('visages')) { // Fabrique des portraits livrés avec le jeu : voir scripts/visages.mjs.
    const [{ portrait, visage }, { CAST }, { FOES }, { heroLook }] = await Promise.all([import('./render/portrait.ts'), import('./story/cast.ts'), import('./data/foes.ts'), import('./game/hero.ts')]); await g.title(); const o: Record<string, string> = {};
    for (const l of [...Object.values(CAST).map(c => c.look), ...Object.values(FOES).map(f => f.look), ...(['chevalier', 'artificier', 'mage'] as const).map(heroLook)]) if (l.char) o[visage(l)] = portrait(g.eng, l, true); w.visages = o; return;
  }
  if (q.has('robot')) { await g.title(); g.bot = new Bot(g); w.step = (n: number, dt = 1 / 60) => { for (let i = 0; i < n; i++) g.frame(dt, dt); }; w.ready = true; return; } // Le vrai menu, joué par scripts/aventure.mjs.
  await g.title(); g.loop(); w.ready = true;
  if (location.port === '47615') setInterval(() => void fetch('ping').catch(() => {}), 8000); // Le lanceur s'arrête quand la page se tait.
})().catch(e => { console.error(e); panne('Le jeu n’a pas pu se charger', 'Un fichier n’est pas arrivé. Vérifie ta connexion, ta partie est gardée.'); });
