/* PWA commune des applis IloTech (17/11) : enregistre le service worker dès l'affichage, lui confie les fichiers déjà chargés
   (la coquille, servie par le cache HTTP : aucun téléchargement en double) et prévient clairement quand on est hors connexion.
   Chargé en defer sur chaque appli ; ne définit aucun nom global. */
(function () {
  'use strict';
  const BANDEAU = 'hors-ligne-ilo';
  // 23/12 : la page s'ouvre depuis la copie du téléphone (rapide), donc une nouveauté n'apparaissait qu'à l'ouverture suivante. Maintenant, quand une nouvelle version
  // prend la main, on compare ses fichiers (?v=) à ceux de la page affichée. Différents : la page se recharge tout de suite si la personne n'a encore rien touché,
  // sinon au prochain changement d'écran. Jamais au milieu d'une saisie, jamais en boucle.
  let touche = false, perimee = false;
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(t => addEventListener(t, () => { touche = true; }, { capture: true, passive: true }));
  const recharger = () => {
    try { const d = Number(sessionStorage.getItem('ilo-maj')) || 0; if (Date.now() - d < 60000) return; sessionStorage.setItem('ilo-maj', Date.now()); } catch (e) { return; }
    location.reload();
  };
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    const versions = html => [...html.matchAll(/(?:src|href)="([^"]+\?v=[^"]+)"/g)].map(m => m[1]);
    const verifier = () => {
      if (perimee) return;
      fetch('./', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(html => {
        const ici = new Set(versions(document.documentElement.outerHTML));
        if (!versions(html).some(x => !ici.has(x))) return;
        perimee = true;
        if (!touche && performance.now() < 20000 && !/access_token|[?&#]code=/.test(location.href)) recharger();
      }).catch(() => { /* hors connexion : on garde la page */ });
    };
    navigator.serviceWorker.addEventListener('controllerchange', verifier);
    navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'page-a-jour') verifier(); });   // page d'accueil relue en ligne par le service worker
    addEventListener('hashchange', () => { if (perimee) recharger(); });
    let vu = Date.now();   // appli laissée ouverte plusieurs jours : on regarde s'il y a du nouveau en y revenant (une fois par heure au plus)
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - vu > 36e5) { vu = Date.now(); navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}); } });
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(reg => {
      const envoyer = () => {
        const urls = performance.getEntriesByType('resource').map(e => e.name).filter(n => n.indexOf(location.origin) === 0);
        if (reg.active && urls.length) reg.active.postMessage({ type: 'coquille', urls });
      };
      if (document.readyState === 'complete') setTimeout(envoyer, 1500); else addEventListener('load', () => setTimeout(envoyer, 1500));
      setTimeout(envoyer, 8000);   // fichiers chargés plus tard (cartes, onglets ouverts en premier)
    }).catch(() => { /* l'appli reste utilisable sans */ });
  }
  const montrer = hors => {
    let b = document.getElementById(BANDEAU);
    if (!hors) { if (b) b.hidden = true; return; }
    if (!b) {
      b = document.createElement('div'); b.id = BANDEAU; b.setAttribute('role', 'status');
      b.textContent = 'Hors connexion : les données enregistrées restent visibles, les autres reviendront avec le réseau.';
      b.style.cssText = 'position:fixed;left:0;right:0;bottom:calc(78px + env(safe-area-inset-bottom));margin:0 auto;width:max-content;max-width:calc(100% - 24px);z-index:9998;'
        + 'padding:10px 16px;border-radius:12px;background:#1f2937;color:#fff;font:600 14px/1.35 system-ui,sans-serif;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.3);pointer-events:none';
      document.body.appendChild(b);
    }
    b.hidden = false;
  };
  addEventListener('offline', () => montrer(true));
  addEventListener('online', () => montrer(false));
  if (navigator.onLine === false) { if (document.body) montrer(true); else addEventListener('DOMContentLoaded', () => montrer(true)); }
})();
