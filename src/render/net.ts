/** Téléchargements qui ne restent jamais bloqués : une réponse qui tarde ou un fichier refusé relance la demande, puis une erreur claire remonte. */
const DELAIS = [12000, 20000, 30000];
/** Le premier essai qui aboutit gagne ; un essai lent continue en parallèle du suivant (réseau faible : rien n'est perdu). */
export function patient<T>(essai: () => Promise<T>, delais: number[] = DELAIS): Promise<T> {
  return new Promise<T>((ok, ko) => {
    let n = 0, vivants = 0, fini = false, t: ReturnType<typeof setTimeout> | undefined;
    const fin = (f: () => void): void => { if (fini) return; fini = true; clearTimeout(t); f(); };
    const go = (): void => {
      if (fini) return; const d = delais[n++]; vivants++; clearTimeout(t); t = setTimeout(() => (n < delais.length ? go() : fin(() => ko(new Error('Le réseau ne répond pas')))), d);
      Promise.resolve().then(essai).then(v => fin(() => ok(v)), e => { vivants--; if (fini || vivants) return; if (n >= delais.length) return fin(() => ko(e instanceof Error ? e : new Error('Fichier non reçu'))); clearTimeout(t); t = setTimeout(go, Math.min(d, 500 * n)); });
    };
    go();
  });
}
/** Rend la main au navigateur : l'écran se redessine et les appuis passent. */
export const souffle = (): Promise<void> => new Promise(r => setTimeout(r, 0));
