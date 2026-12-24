export type Act = 'attack' | 'guard' | 'dodge' | 'q' | 'e' | 'r' | 'v' | 'use' | 'bomb' | 'hp' | 'mp' | 'swap' | 'skills' | 'inv' | 'map' | 'pause' | 'kind' | 'fury' | 'spark' | 'tool' | 'ride';
const KEYS: Record<string, Act> = { Space: 'dodge', KeyQ: 'q', KeyE: 'e', KeyR: 'r', KeyV: 'v', KeyF: 'use', KeyB: 'bomb', KeyC: 'bomb', KeyG: 'kind', KeyZ: 'fury', KeyH: 'fury', Digit3: 'spark', Numpad3: 'spark', KeyY: 'spark', Digit4: 'tool', Numpad4: 'tool', KeyU: 'tool', KeyJ: 'ride', Digit1: 'hp', Digit2: 'mp', Numpad1: 'hp', Numpad2: 'mp', KeyX: 'swap', Tab: 'swap', KeyT: 'skills', KeyI: 'inv', KeyM: 'map', Semicolon: 'map', Escape: 'pause', KeyP: 'pause' };
// Manette (disposition standard) : X attaque, LB garde, A esquive, B bombe, Y interagir, gâchettes et RB compétences.
const PAD: [number, Act][] = [[0, 'dodge'], [1, 'bomb'], [2, 'attack'], [3, 'use'], [4, 'guard'], [5, 'q'], [6, 'e'], [7, 'r'], [11, 'v'], [10, 'kind'], [8, 'inv'], [9, 'pause'], [12, 'hp'], [13, 'mp'], [14, 'swap'], [15, 'skills']];

/** Clavier par position de touche (ZQSD sur AZERTY), souris et manette réunis en actions. */
export class Input {
  down = new Set<string>(); private acts = new Set<Act>(); private edge = new Map<Act, number>(); private padHeld = new Set<Act>();
  mx = 0; my = 0; wheel = 0; aimPad: { x: number; y: number } | null = null; move = { x: 0, y: 0 }; usingPad = false; enabled = true;
  /** Second joueur de l'arène : les flèches et Entrée, ou la manette s'il y en a une. */
  duo = false; /** Commandes tactiles : joystick à l'écran et visée automatique, la souris simulée par le doigt est ignorée. */ tactile = false; touch = { x: 0, y: 0 }; two = { x: 0, y: 0, drop: false }; private twoHeld = false;
  /** Marche automatique utilisée par le bot de test. */
  bot: { x: number; y: number; aim: { x: number; z: number } | null; held: Set<Act> } | null = null;
  private off: (() => void)[] = [];
  constructor(el: HTMLElement) {
    const on = <T extends Event>(t: EventTarget, n: string, f: (e: T) => void, o?: AddEventListenerOptions) => { t.addEventListener(n, f as EventListener, o); this.off.push(() => t.removeEventListener(n, f as EventListener, o)); };
    on<KeyboardEvent>(window, 'keydown', e => { if (e.code === 'Tab' || e.code === 'Space') e.preventDefault(); if (e.repeat) return; this.down.add(e.code); this.usingPad = this.tactile; const a = KEYS[e.code]; if (a) this.press(a); });
    on<KeyboardEvent>(window, 'keyup', e => { this.down.delete(e.code); const a = KEYS[e.code]; if (a) this.acts.delete(a); });
    on<MouseEvent>(window, 'mousemove', e => { if (this.tactile) return; const b = el.getBoundingClientRect(); this.mx = ((e.clientX - b.left) / b.width) * 2 - 1; this.my = 1 - ((e.clientY - b.top) / b.height) * 2; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.usingPad = false; });
    on<MouseEvent>(el, 'mousedown', e => { e.preventDefault(); window.focus(); if (this.tactile) return; if (e.button === 0) this.press('attack'); if (e.button === 2) this.press('guard'); if (e.button === 1) this.press('bomb'); });
    on<MouseEvent>(window, 'mouseup', e => { if (this.tactile) return; if (e.button === 0) this.acts.delete('attack'); if (e.button === 2) this.acts.delete('guard'); if (e.button === 1) this.acts.delete('bomb'); });
    on<Event>(window, 'contextmenu', e => e.preventDefault()); on<WheelEvent>(el, 'wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    on<Event>(window, 'blur', () => this.clear());
  }
  release(a: Act): void { this.acts.delete(a); }
  press(a: Act): void { this.acts.add(a); this.edge.set(a, performance.now()); }
  /** Vrai une fois par appui ; une pression reste valable un court instant pour ne perdre aucune commande. */
  hit(a: Act, buffer = 160): boolean { const t = this.edge.get(a); if (t === undefined) return false; if (performance.now() - t > buffer) { this.edge.delete(a); return false; } this.edge.delete(a); return true; }
  held(a: Act): boolean { return this.acts.has(a) || this.padHeld.has(a) || !!this.bot?.held.has(a); }
  clear(): void { this.down.clear(); this.acts.clear(); this.edge.clear(); }
  poll(): void {
    const k = (...c: string[]) => c.some(q => this.down.has(q)); const n = (...c: string[]) => (k(...c) ? 1 : 0), ax = n('ArrowRight') - n('ArrowLeft'), ay = n('ArrowUp') - n('ArrowDown'); let x = n('KeyD') - n('KeyA'), y = n('KeyW') - n('KeyS');
    if (this.duo) {
      const q = [...(navigator.getGamepads?.() ?? [])].find(o => o?.connected), dead = (v = 0) => (Math.abs(v) < 0.3 ? 0 : v), b = !!q?.buttons.slice(0, 4).some(o => o.pressed) || k('Enter', 'NumpadEnter', 'Numpad0', 'ShiftRight');
      this.two.x = ax || dead(q?.axes[0]); this.two.y = ay || -dead(q?.axes[1]); if (b && !this.twoHeld) this.two.drop = true; this.twoHeld = b;
    } else { x = Math.max(-1, Math.min(1, x + ax)); y = Math.max(-1, Math.min(1, y + ay)); }
    this.aimPad = null; const p = navigator.getGamepads?.().find(g => g && g.connected && g.mapping === 'standard');
    if (p && !this.duo) {
      const dz = (v: number) => (Math.abs(v) < 0.22 ? 0 : v); const lx = dz(p.axes[0]), ly = dz(p.axes[1]), rx = dz(p.axes[2]), ry = dz(p.axes[3]); if (lx || ly) { x = lx; y = -ly; this.usingPad = true; } if (rx || ry) { this.aimPad = { x: rx, y: -ry }; this.usingPad = true; }
      for (const [i, a] of PAD) { const d = !!p.buttons[i]?.pressed; if (d && !this.padHeld.has(a)) { this.edge.set(i === 5 && p.buttons[4]?.pressed ? 'fury' : i === 2 && p.buttons[4]?.pressed ? 'spark' : i === 3 && p.buttons[4]?.pressed ? 'tool' : a, performance.now()); this.usingPad = true; this.padHeld.add(a); } else if (!d) this.padHeld.delete(a); }
    }
    if (this.tactile) { this.usingPad = true; if (this.touch.x || this.touch.y) { x = this.touch.x; y = this.touch.y; } }
    if (this.bot) { x = this.bot.x; y = this.bot.y; } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.move.x = x; this.move.y = y;
  }
  dispose(): void { this.off.forEach(f => f()); }
}
