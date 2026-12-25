/** Boîte de dialogue : portrait, nom, texte qui s'écrit, choix. Avance au clic, à Espace, à F ou d'un appui n'importe où. */
import { vitrail, type Plate } from './vitrail.ts';
import type { Game } from '../game/game.ts';
import { ic } from '../ui/icons.ts';
import { TOUCH } from '../ui/touch.ts';

export interface Pick { t: string; d?: string; img?: string; }
export class Talk {
  next = false; must = false; private g: Game; private el: HTMLElement; private box: HTMLElement; private face: HTMLElement; private name: HTMLElement; private txt: HTMLElement; private opts: HTMLElement; private crd: HTMLElement; private full = ''; private n = 0; private last = -1; private pitch = 1; private onKey: (e: KeyboardEvent) => void; private sel = 0; private list: Pick[] = []; private done: ((i: number) => void) | null = null; private stick = 0; private live = false; private t = 0;
  constructor(g: Game, skip: () => void) {
    this.g = g; const e = this.el = document.createElement('div'); e.className = 'talk'; e.innerHTML = `<div class="carton"></div><button class="pass">Passer${TOUCH ? '' : ' <kbd>Échap</kbd>'}</button><div class="tbox"><div class="tface"></div><div class="tin"><b></b><p></p><div class="topts"></div></div><i class="tgo"></i></div>`; g.ui.root.append(e);
    const q = (s: string) => e.querySelector<HTMLElement>(s)!; this.box = q('.tbox'); this.face = q('.tface'); this.name = q('.tin b'); this.txt = q('.tin p'); this.opts = q('.topts'); this.crd = q('.carton'); q('.pass').addEventListener('click', ev => { ev.stopPropagation(); skip(); });
    e.addEventListener('pointerdown', ev => { if (!this.list.length && !(ev.target as HTMLElement).closest('button')) this.push(); });
    this.onKey = ev => { if (!this.live || ev.repeat) return; const k = ev.code; if (k === 'Escape') { ev.preventDefault(); skip(); } else if (k === 'Space' || k === 'KeyF' || k === 'Enter') { ev.preventDefault(); this.push(); } else if (this.list.length) { if (k === 'ArrowUp' || k === 'KeyW' || k === 'ArrowLeft' || k === 'KeyA') this.move(-1); else if (k === 'ArrowDown' || k === 'KeyS' || k === 'ArrowRight' || k === 'KeyD') this.move(1); else { const d = /^Digit(\d)$/.exec(k); if (d && +d[1] >= 1 && +d[1] <= this.list.length) this.take(+d[1] - 1); } } }; addEventListener('keydown', this.onKey);
  }
  open(): void { this.live = true; this.el.classList.add('on'); this.g.ui.root.classList.add('scene'); this.box.classList.remove('on'); }
  close(): void { this.live = false; this.el.classList.remove('on'); this.g.ui.root.classList.remove('scene'); this.box.classList.remove('on'); this.card('', ''); this.flush(); }
  line(name: string, col: string, img: string, text: string, pitch: number, me: boolean): void {
    this.next = false; this.full = text; this.n = 0; this.last = -1; this.pitch = pitch; this.t = 0; this.list = []; this.opts.innerHTML = ''; this.box.className = `tbox on${img ? '' : ' off'}${me ? ' me' : ''}`; this.box.style.setProperty('--c', col); this.name.textContent = name; if (img) this.face.innerHTML = `<img src="${img}" alt="">`; this.show();
  }
  choose(list: Pick[], must: boolean, q: string, done: (i: number) => void): void {
    this.next = false; this.must = must; this.list = list; this.done = done; this.sel = 0; if (q) { this.full = q; this.n = q.length; this.show(); this.name.textContent = ''; this.box.classList.add('off'); } else { this.n = this.full.length; this.show(); } this.box.classList.add('on', 'ask'); this.opts.className = `topts${list.some(p => p.img) ? ' cards' : ''}`;
    this.opts.classList.toggle('many', !list.some(p => p.img) && list.length > (TOUCH ? 3 : 4)); this.opts.innerHTML = list.map((p, i) => ic(`<button data-i="${i}">${p.img ? `<img src="${p.img}" alt="">` : ''}<b>${p.t}</b>${p.d ? `<small>${p.d}</small>` : ''}</button>`)).join(''); this.opts.querySelectorAll('button').forEach((b, i) => { b.addEventListener('click', () => this.take(i)); b.addEventListener('pointerenter', () => { this.sel = i; this.mark(); }); }); this.mark();
  }
  private mark(): void { this.opts.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === this.sel)); }
  private move(d: number): void { this.sel = (this.sel + d + this.list.length) % this.list.length; this.mark(); this.g.sound('ui', 0.5); }
  private take(i: number): void { if (!this.list.length) return; this.g.sound('click', 0.7); this.list = []; this.must = false; this.opts.innerHTML = ''; this.box.classList.remove('ask'); this.done?.(i); this.done = null; this.next = true; }
  /** Un appui : finit d'écrire la phrase, puis passe à la suivante. */
  push(): void { if (this.list.length) { if (this.t > 0.25) this.take(this.sel); return; } if (this.n < this.full.length) { this.n = this.full.length; this.show(); } else if (this.t > 0.12) this.next = true; }
  flush(): void { if (this.must) return; this.next = true; this.list = []; this.opts.innerHTML = ''; this.box.classList.remove('ask'); }
  update(dt: number): void {
    this.t += dt; const I = this.g.input; if (I.usingPad) { if (I.hit('use') || I.hit('dodge') || I.hit('attack')) this.push(); const m = I.move.y || I.move.x; if (Math.abs(m) < 0.4) this.stick = 0; else if (!this.stick && this.list.length) { this.stick = 1; this.move(m > 0 ? 1 : -1); } }
    if (this.n < this.full.length) { const c = this.full[Math.floor(this.n)]; this.n = Math.min(this.full.length, this.n + dt * (/[.!?…]/.test(c) ? 9 : c === ',' ? 16 : 58)); this.show(); }
  }
  private show(): void { const k = Math.floor(this.n); if (k === this.last) return; this.last = k; const a = this.full.slice(0, k), b = this.full.slice(k); this.txt.textContent = a; if (b) { const s = document.createElement('s'); s.textContent = b; this.txt.append(s); } this.box.classList.toggle('fin', !b); if (k % 3 === 0 && b && this.name.textContent) this.g.sound('voice', 0.35, this.pitch * (0.94 + (k % 7) * 0.02)); }
  card(title: string, sub: string, art?: Plate): void { this.crd.className = 'carton' + (title ? ' on' : '') + (art ? ' vt' : ''); if (title) this.crd.innerHTML = `${art ? vitrail(art) : ''}<h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}`; if (title) this.box.classList.remove('on'); }
  dispose(): void { removeEventListener('keydown', this.onKey); this.g.ui.root.classList.remove('scene'); this.el.remove(); }
}
