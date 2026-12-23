/* Mesure d'audience pour ILO Central (commun/mesures.sql) : une vue par page affichée (adresse sans identifiant) et les clics sur
   les boutons et liens principaux. Sans cookie, sans stockage, sans identifiant : seulement des compteurs par jour. Respecte
   « Ne pas me suivre » et le Global Privacy Control du navigateur. L'appli se nomme par <html data-app="…">. */
(function () {
  'use strict';
  const cfg = window.KAZ_CONFIG || {}, nomApp = document.documentElement.dataset.app, app = nomApp === 'woulib' ? 'woolib' : nomApp;   // envoyé « woolib » ; la base le range avec l’historique « woulib » (mesures_apps.sql)
  if (!cfg.url || !cfg.cle || !app || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  const repos = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 4000 }) : f => setTimeout(f, 1500);   // après l'affichage (performance, 17/11)
  const envoyer = (type, page, cible) => repos(() => {
    try {
      fetch(cfg.url + '/rest/v1/rpc/mesurer', { method: 'POST', keepalive: true, headers: { apikey: cfg.cle, Authorization: 'Bearer ' + cfg.cle, 'Content-Type': 'application/json' },
        body: JSON.stringify({ app_c: app, type_c: type, page_c: page, cible_c: cible || '', appareil_c: innerWidth < 800 ? 'mobile' : 'ordinateur' }) }).catch(() => {});
    } catch (e) { /* jamais bloquant */ }
  });
  const utm = () => { const q = new URLSearchParams(location.search), propre = v => (v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
    return { source_c: propre(q.get('utm_source')), medium_c: propre(q.get('utm_medium')), campagne_c: propre(q.get('utm_campaign')), contenu_c: propre(q.get('utm_content')) }; };
  const campagne = type => { const u = utm(); if (!u.campagne_c) return;
    repos(() => { try { fetch(cfg.url + '/rest/v1/rpc/mesurer_campagne', { method: 'POST', keepalive: true,
      headers: { apikey: cfg.cle, Authorization: 'Bearer ' + cfg.cle, 'Content-Type': 'application/json' },
      body: JSON.stringify({ app_c: app, type_c: type, ...u }) }).catch(() => {}); } catch (e) {} }); };
  const page = () => (location.pathname.replace(/index\.html$/, '') + (location.hash.split('?')[0] || '')).slice(0, 80);
  let derniere = '';
  const vue = () => { const p = page(); if (p !== derniere) { derniere = p; envoyer('vue', p); campagne('vue'); } };
  addEventListener('hashchange', vue);
  vue();
  document.addEventListener('click', e => {
    const el = e.target.closest?.('[data-mesure], a.btn, button.btn, .btn-primary, .btn-p, #bas a, nav a');
    if (!el || el.closest('form input, form textarea')) return;
    campagne('clic'); envoyer('clic', page(), (el.dataset.mesure || el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40));
  }, { capture: true, passive: true });
})();
