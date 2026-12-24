/**
 * Vraies musiques, chargées à la demande. Chaque fichier contient la boucle entourée de 0,35 s de sa propre suite :
 * on boucle entre deux points au milieu, donc sans trou, quel que soit le décalage ajouté par le format MP3.
 * Si un morceau ne se charge pas, `live` reste faux et la partition fabriquée en direct (audio.ts) reprend la main.
 */
export type TrackId = 'titre' | 'village' | 'dehors' | 'donjon' | 'combat' | 'boss' | 'triste' | 'fin' | 'rival' | 'tournoi';
export interface Scene { calm: TrackId; fight?: TrackId; boss?: TrackId; }

const PAD = 0.35;
/** Titre d'origine, durée de la boucle en secondes, page du morceau. Tous de PeriTune, CC BY 4.0. */
export const TRACKS: Record<TrackId, { name: string; dur: number; url: string; use: string; once?: boolean; nudge?: number }> = { // nudge : décale le point de boucle là où les deux bords coïncident
  titre: { name: 'Dawning Tale', dur: 93.752585, url: 'https://peritune.com/blog/2023/04/04/dawning_tale/', use: 'Titre' },
  village: { name: 'Bustling Village', dur: 84.923039, nudge: -0.004, url: 'https://peritune.com/blog/2023/07/12/bustling_village/', use: 'Village' },
  dehors: { name: 'OverWorld Orchestra', dur: 91.879958, url: 'https://peritune.com/blog/2021/11/04/overworld_orchestra/', use: 'Extérieur' },
  donjon: { name: 'Forgotten Past', dur: 88.984853, url: 'https://peritune.com/blog/2023/06/21/forgotten_past/', use: 'Donjon' },
  combat: { name: 'Sword Flash', dur: 98.909002, nudge: -0.018, url: 'https://peritune.com/blog/2023/03/29/sword_flash/', use: 'Combat' },
  boss: { name: 'EpicBattle Deity', dur: 117.658481, url: 'https://peritune.com/blog/2022/05/09/epicbattle_deity/', use: 'Gardiens' },
  triste: { name: 'Last Embrace', dur: 123.990884, url: 'https://peritune.com/blog/2025/04/01/last_embrace/', use: 'Moments tristes' },
  fin: { name: 'Elysium', dur: 151, url: 'https://peritune.com/blog/2022/06/17/elysium/', use: 'Fin' },
  rival: { name: 'Raid FolkMetal2', dur: 91.199958, nudge: -0.0135, url: 'https://peritune.com/blog/2020/01/17/raid_folkmetal2/', use: 'Derniers combats' },
  tournoi: { name: 'Hopstep Battle', dur: 82.285737, nudge: -0.046, url: 'https://peritune.com/blog/2025/08/09/hopstep-battle/', use: 'Tournoi' },
};

interface Voice { id: TrackId; src: AudioBufferSourceNode; g: GainNode; t0: number; off: number; }

export class Music {
  private buf = new Map<TrackId, AudioBuffer>(); private busy = new Set<TrackId>(); private bad = new Map<TrackId, number>(); private at = new Map<TrackId, number>(); private order: TrackId[] = [];
  private cur: Voice | null = null; private scene: Scene | null = null; private forced: TrackId | null = null; private hot = 0; private calmT = 0; private hushed = 1;
  /** Vrai tant qu'une vraie piste joue ou est en train d'arriver : la partition de secours se tait. */
  live = false;
  private c: AudioContext; private out: GainNode; private small: boolean;
  constructor(c: AudioContext, out: GainNode, small: boolean) { this.c = c; this.out = out; this.small = small; }
  /** Ambiance du lieu : piste calme, piste de combat, piste de gardien. */
  setScene(s: Scene | null): void { this.scene = s; this.hot = 0; this.calmT = 0; }
  /** Impose une piste (cinématique, duel) ; `null` rend la main au lieu. */
  force(id: TrackId | null): void { this.forced = id; }
  /** Baisse la musique sous un dialogue ou un gros plan (1 = normal). */
  hush(k: number): void { if (k === this.hushed) return; this.hushed = k; if (this.cur) this.cur.g.gain.setTargetAtTime(k, this.c.currentTime, 0.25); }
  /** À appeler souvent : choisit la piste et fait les fondus. */
  tick(dt: number, heat: number, boss: boolean): void {
    const S = this.scene; if (!S && !this.forced) { this.live = false; if (this.cur) this.fade(null, 1); return; }
    if (S) {
      if (boss) this.hot = 2; else if (heat > 0.3) { this.hot = 1; this.calmT = 0; } else if (this.hot && heat < 0.16) { this.calmT += dt; if (this.calmT > 3.5) this.hot = 0; }
    }
    const want = this.forced ?? (this.hot === 2 ? S!.boss ?? S!.fight ?? S!.calm : this.hot === 1 ? S!.fight ?? S!.calm : S!.calm);
    if (this.cur?.id !== want) { if (this.buf.has(want)) this.fade(want, this.cur ? (this.hot && !this.forced ? 0.45 : 1.3) : 0.8); else this.load(want); }
    // Le combat arrive sans prévenir : sa piste est prête dès que le lieu joue
    else if (S?.fight && !this.forced && !this.buf.has(S.fight)) this.load(S.fight);
    this.live = !!this.cur || this.busy.has(want);
  }
  preload(id: TrackId): void { if (!this.buf.has(id)) this.load(id); }
  private load(id: TrackId): void {
    if (this.busy.has(id) || this.busy.size > 1) return; const b = this.bad.get(id); if (b !== undefined && this.c.currentTime < b) return; this.busy.add(id);
    // Sur téléphone, on décode en 32 kHz : un tiers de mémoire en moins, à peine audible sur ses haut-parleurs
    const dec: BaseAudioContext = this.small ? new OfflineAudioContext(2, 1, 32000) : this.c;
    fetch(`./a/music/${id}.mp3`).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(a => dec.decodeAudioData(a)).then(b => { this.buf.set(id, b); this.trim(id); }).catch(() => { this.bad.set(id, this.c.currentTime + 25); }).finally(() => this.busy.delete(id));
  }
  /** Garde en mémoire le strict nécessaire : 2 pistes sur téléphone, 4 sur PC. */
  private trim(id: TrackId): void {
    this.order = this.order.filter(o => o !== id); this.order.push(id); const max = this.small ? 2 : 4, S = this.scene;
    for (const o of [...this.order]) { if (this.order.length <= max) break; if (o === id || o === this.cur?.id || o === S?.calm || o === S?.fight) continue; this.buf.delete(o); this.order = this.order.filter(q => q !== o); }
    if (this.order.length > max + 1) { const o = this.order.find(q => q !== id && q !== this.cur?.id); if (o) { this.buf.delete(o); this.order = this.order.filter(q => q !== o); } }
  }
  private fade(id: TrackId | null, dur: number): void {
    const now = this.c.currentTime, old = this.cur; this.cur = null;
    if (old) { const D = TRACKS[old.id].dur; this.at.set(old.id, (old.off + now - old.t0) % D); old.g.gain.cancelScheduledValues(now); old.g.gain.setTargetAtTime(0, now, dur / 3); old.src.stop(now + dur * 1.8); old.src.onended = () => old.g.disconnect(); }
    if (!id) return; const b = this.buf.get(id)!, D = TRACKS[id].dur, src = this.c.createBufferSource(), g = this.c.createGain(); src.buffer = b; src.loop = true; const lp = PAD + (TRACKS[id].nudge ?? 0); src.loopStart = lp; src.loopEnd = Math.min(b.duration, lp + D);
    // Les pistes calmes reprennent où elles en étaient ; combat, gardiens et scènes repartent du début
    const off = this.hot === 0 && !this.forced ? this.at.get(id) ?? 0 : 0; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(this.hushed, now + dur); src.connect(g); g.connect(this.out); src.start(now, PAD + off); this.cur = { id, src, g, t0: now, off };
  }
  get now(): TrackId | null { return this.cur?.id ?? null; }
}
