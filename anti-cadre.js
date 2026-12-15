/* IloTech — empêche l'affichage d'une page du site dans un cadre externe (framing).
   Extrait du HTML en fichier séparé le 15/12/2026 pour retirer 'unsafe-inline' de la CSP (audit sécurité). */
(function () {
  'use strict';
  try {
    if (window.top !== window.self) window.top.location = window.location.href;
  } catch (e) {
    document.documentElement.style.display = 'none';
  }
})();
