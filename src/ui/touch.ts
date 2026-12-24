import type { Game } from '../game/game.ts';
import type { Act } from '../game/input.ts';
import { SKILLS } from '../data/items.ts';
import { ic } from './icons.ts';

/** Vrai sur un appareil dont le pointeur principal est le doigt ; « ?touch » le force pour essayer sur un ordinateur. */
export const TOUCH: boolean = typeof window !== 'undefined' && (new URLSearchParams(location.search).has('touch') || matchMedia('(hover: none) and (pointer: coarse)').matches);
if (TOUCH) document.documentElement.classList.add('tel');

/** Nom de la commande tactile qui remplace un bouton de manette dans les textes d'aide. */
const NAMES: Record<string, string> = { 'Stick gauche': 'Joystick', X: '⚔️ Attaque', A: '💨 Esquive', LB: '🛡️ Parade', B: '💣 Bombe', Y: 'Agir', 'Croix haut': '🧪 Vie', 'Croix bas': '⚗️ Mana', 'Croix droite': 'Talents' };
export const label = (pad: string): string => NAMES[pad] ?? pad;

/** Cases du bandeau de jeu qui deviennent des boutons. Le type de bombe passe avant la bombe, qui le contient. */
const SLOTS: [string, Act][] = [['.bt', 'kind'], ['.slot.bomb', 'bomb'], ['.slot.hpot', 'hp'], ['.slot.mpot', 'mp'], ['.slot.sac', 'tool'], ['.wpn', 'swap'], ['.prompt', 'use'], ['.pt', 'skills'], ['.mini', 'map']];
const SKILL: Act[] = ['q', 'e', 'r', 'v'];

const SHIELD = '<svg class="ic" viewBox="0 0 24 24" fill="#e8e0cf"><path d="M12 2 4 5v6.2c0 5 3.300 8.700 8 10.800 4.700-2.100 8-5.800 8-10.800V5z"/><path fill="#17110b" d="M12 4.700v14.400c-3.200-1.800-5.500-4.500-5.500-8V6.700z" opacity=".55"/></svg>';
/** Joystick à gauche, boutons à droite. Chaque doigt est suivi séparément. */
export class Touch {
  private g: Game; private root: HTMLElement; private pad: HTMLElement; private base: HTMLElement; private knob: HTMLElement; private stick = -1; private ox = 0; private oy = 0; private fingers = new Map<number, { act: Act; el: Element }>(); private live = false;
  constructor(g: Game, root: HTMLElement, hud: HTMLElement) {
    this.g = g; this.root = root; root.classList.add('touch'); g.input.tactile = true; g.input.usingPad = true;
    this.pad = document.createElement('div'); this.pad.className = 'tc';
    this.pad.innerHTML = ic(`<div class="joy"><i></i></div><button class="tb atk" data-act="attack"><em>⚔️</em></button><button class="tb dod" data-act="dodge"><em>💨</em></button><button class="tb grd" data-act="guard"><em>${SHIELD}</em></button><button class="tb act" data-act="use"><b>Agir</b></button><button class="tb fur" data-act="fury"><em>🔥</em></button><button class="tb spk" data-act="spark" aria-label="Étincelle"><em>🕯</em></button><button class="tb chv" data-act="ride" aria-label="Cheval"><em>🐴</em></button><div class="top"><button class="tb" data-act="pause" aria-label="Pause"><b>II</b></button><button class="tb" data-act="inv" aria-label="Équipement"><em>🎒</em></button><button class="tb tal" data-act="skills" aria-label="Talents"><em>⭐</em></button></div>`);
    this.base = this.pad.querySelector('.joy')!; this.knob = this.base.querySelector('i')!; hud.before(this.pad);
    const turn = document.createElement('div'); turn.className = 'turn'; turn.innerHTML = '<p><b>Tourne ton téléphone</b>Bomber Crypte se joue à l’horizontale.</p>'; root.append(turn);
    for (const t of [this.pad, hud]) t.addEventListener('pointerdown', e => this.down(e));
    addEventListener('pointermove', e => { if (e.pointerId === this.stick) this.drag(e); });
    for (const l of Object.values(SKILLS)) for (const k of l) { const t = k.text; k.text = (...a: Parameters<typeof t>) => t(...a).replace('le curseur', 'la cible').replace('au curseur', 'sur la cible'); }
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => this.up((e as PointerEvent).pointerId)); addEventListener('blur', () => this.drop());
    document.addEventListener('touchmove', e => { if (!root.classList.contains('menu')) e.preventDefault(); }, { passive: false });
    // Plein écran et paysage : demandés au premier choix dans un menu, ignorés par les navigateurs qui ne savent pas faire.
    root.addEventListener('click', () => { const d = document.documentElement; if (document.fullscreenElement || !d.requestFullscreen || location.search.includes('touch')) return; d.requestFullscreen({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => { /* refusé : on joue sans */ }); });
    const size = () => { document.documentElement.style.setProperty('--u', `${Math.min(innerHeight, innerWidth, 520) / 100}px`); if (innerHeight > innerWidth) this.g.pause(); }; size(); addEventListener('resize', size);
  }
  private find(e: PointerEvent): { act: Act; el: Element } | null {
    const t = e.target as Element, b = t.closest('[data-act]'); if (b) return { act: b.getAttribute('data-act') as Act, el: b };
    for (const [s, act] of SLOTS) { const el = t.closest(s); if (el) return { act, el }; }
    const s = t.closest('.skills .slot'); return s ? { act: SKILL[[...s.parentElement!.children].indexOf(s)], el: s } : null;
  }
  private down(e: PointerEvent): void {
    if (!this.live) return; e.preventDefault(); const I = this.g.input;
    if (this.g.state === 'cine') { I.press('use'); I.release('use'); return; } if (this.g.state !== 'play') return;
    const f = this.find(e); if (f) { this.fingers.set(e.pointerId, f); f.el.classList.add('hit'); I.press(f.act); return; }
    if (this.stick < 0 && e.clientX < innerWidth * 0.45) { this.stick = e.pointerId; const r = this.base.offsetWidth / 2, u = this.pad.getBoundingClientRect(); this.ox = Math.max(u.left + r, e.clientX); this.oy = Math.min(u.bottom - r, Math.max(u.top + r, e.clientY)); this.base.style.cssText = `left:${this.ox - u.left - r}px;top:${this.oy - u.top - r}px;bottom:auto`; this.base.classList.add('on'); this.drag(e); }
  }
  private drag(e: PointerEvent): void {
    const R = this.base.offsetWidth * 0.42; let x = (e.clientX - this.ox) / R, y = (e.clientY - this.oy) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.knob.style.transform = `translate(${x * R}px,${y * R}px)`; this.g.input.touch = l < 0.18 ? { x: 0, y: 0 } : { x, y: -y };
  }
  private up(id: number): void {
    if (id === this.stick) { this.stick = -1; this.g.input.touch = { x: 0, y: 0 }; this.knob.style.transform = ''; this.base.style.cssText = ''; this.base.classList.remove('on'); }
    const f = this.fingers.get(id); if (f) { this.fingers.delete(id); f.el.classList.remove('hit'); this.g.input.release(f.act); }
  }
  private drop(): void { if (this.stick >= 0) this.up(this.stick); for (const id of [...this.fingers.keys()]) this.up(id); }
  /** À chaque image : les commandes suivent l'état du jeu. */
  frame(inGame: boolean): void {
    const g = this.g, s = g.state, on = inGame && (s === 'play' || s === 'cine'); if (on !== this.live) { this.live = on; this.root.classList.toggle('tlive', on); } if (s !== 'play' && (this.stick >= 0 || this.fingers.size)) this.drop();
    if (!on) return; const c = this.root.classList; c.toggle('tcine', s === 'cine'); c.toggle('tnear', !!g.things.near?.label); c.toggle('tfury', (g.run.fury ?? 0) >= 100); c.toggle('tspark', !!g.tale?.spark.ready && s === 'play'); c.toggle('tpts', g.run.pts > 0); c.toggle('tride', !!g.ride?.ami && s === 'play');
  }
}
