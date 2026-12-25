/** Écran de dernier recours : il ne dépend ni du jeu ni de la 3D, et relance la page. La sauvegarde est dans le navigateur. */
export function panne(titre: string, texte: string): void {
  if (document.querySelector('.panne')) return; const d = document.createElement('div'); d.className = 'panne'; const h = document.createElement('h2'), p = document.createElement('p'), b = document.createElement('button');
  h.textContent = titre; p.textContent = texte; b.textContent = 'Relancer le jeu'; b.addEventListener('click', () => location.reload()); d.append(h, p, b); document.body.append(d);
}
