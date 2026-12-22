/* Kaz An Nou — recherche façon agence immobilière : les résultats d'un côté, la carte de l'autre (Leaflet + OpenStreetMap, hébergé).
   Barre du haut : Acheter / Louer / Location saisonnière, commune, prix, pièces, surface, type, « Plus de filtres » (27/11, annonces à vendre : recherche2.sql).
   Prix posés sur la carte (regroupés quand ils se chevauchent), carte et liste qui se répondent, « Rechercher dans cette zone », filtres, alertes et comparateur.
   Écran jamais vide : sans annonce publiée dans le mode choisi, des annonces d'EXEMPLE (marquées comme telles, non cliquables) montrent la recherche.
   Logements publiés seulement (règles de la base). Position : le point de l'hôte arrondi à ~300 m par la base (agence.sql),
   sinon la mairie de la commune (lieux.js), marquée « position approximative ». Chargé avant kaz.js : n'utilise ses outils qu'à l'appel. */
'use strict';

const EQ_RAPIDES = ['piscine', 'vue_mer', 'plage', 'citerne', 'groupe', 'clim', 'animaux', 'pmr'];
const PREPO = { Martinique: 'en Martinique', Guadeloupe: 'en Guadeloupe', Guyane: 'en Guyane', 'Saint-Martin': 'à Saint-Martin', 'Saint-Barthélemy': 'à Saint-Barthélemy',
  'La Réunion': 'à La Réunion', Mayotte: 'à Mayotte', 'Hexagone et Corse': 'dans l’Hexagone et en Corse', 'Autre pays': 'hors de France', partout: 'dans tous les territoires' };
const TRIS = { recent: 'Les plus récents', pertinence: 'Pertinence', prix: 'Prix croissant', prix_desc: 'Prix décroissant', surface: 'Plus grande surface', note: 'Mieux notés' };
const CLASSES_DPE = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const PAR_PAGE = 30;
let RCH = null;   // la recherche ouverte : critères, logements, carte
let VENTE_ON = false, venteP = null;   // recherche2.sql : annonces à vendre (colonne prix_vente) ; cachées tant qu'elle n'est pas installée
const venteInstallee = () => venteP || (venteP = PRET ? sb.from('logements').select('prix_vente').limit(1).then(r => { VENTE_ON = !r.error; return VENTE_ON; }, () => false) : Promise.resolve(false));
// annonces d'exemple : [formule, titre, type, commune, quartier, chambres, pièces, surface m², terrain m², prix (vente, loyer par mois ou nuit), équipements, photos, DPE]
const DEMO_LIGNES = [
  ['vente', 'Villa créole avec piscine et vue sur le rocher', 'villa', 'Le Diamant', 'Dizac', 4, 6, 168, 1100, 695000, 'piscine,vue_mer,jardin,parking,terrasse', 5, 'C'],
  ['vente', 'T3 lumineux avec balcon, proche du centre', 'appartement', 'Fort-de-France', 'Didier', 2, 3, 68, 0, 168000, 'parking,clim,terrasse', 4, 'D'],
  ['vente', 'Maison familiale de plain-pied', 'maison', 'Le Lamentin', 'Californie', 3, 5, 112, 480, 289000, 'jardin,parking,clim', 4, 'D'],
  ['vente', 'Terrain constructible viabilisé', 'terrain', 'Les Trois-Îlets', 'Pointe du Bout', 0, 0, 0, 920, 138000, 'vue_mer', 2, ''],
  ['vente', 'T2 à deux pas de la plage', 'appartement', 'Sainte-Luce', 'Désert', 1, 2, 44, 0, 149000, 'plage,parking,terrasse', 3, 'C'],
  ['vente', 'Maison avec grand jardin', 'maison', 'Le Robert', 'Pointe Hyacinthe', 4, 5, 135, 760, 259000, 'jardin,citerne,parking', 4, 'E'],
  ['vente', 'Villa vue mer et piscine', 'villa', 'Le Marin', 'Pointe Borgnesse', 4, 6, 180, 1400, 540000, 'piscine,vue_mer,clim,parking', 5, 'B'],
  ['vente', 'T4 résidence sécurisée', 'appartement', 'Schœlcher', 'Fond Lahaye', 3, 4, 92, 0, 289000, 'parking,clim,terrasse', 4, 'C'],
  ['location', 'T2 meublé au cœur de la ville', 'appartement', 'Fort-de-France', 'Terres-Sainville', 1, 2, 42, 0, 650, 'clim,wifi', 3, 'D'],
  ['location', 'T3 avec parking', 'appartement', 'Le Lamentin', 'Place d’Armes', 2, 3, 66, 0, 820, 'parking,clim', 3, 'C'],
  ['location', 'Maison avec jardin', 'maison', 'Ducos', 'Bois Rouge', 3, 4, 98, 400, 1100, 'jardin,parking', 4, 'D'],
  ['location', 'Studio meublé étudiant', 'studio', 'Schœlcher', 'Terreville', 0, 1, 24, 0, 520, 'wifi,clim', 2, 'D'],
  ['location', 'T4 calme et lumineux', 'appartement', 'Le Robert', 'Four à Chaux', 3, 4, 85, 0, 950, 'parking,terrasse', 3, 'C'],
  ['location', 'Villa meublée avec piscine', 'villa', 'Les Trois-Îlets', 'Anse à l’Âne', 3, 5, 130, 800, 1800, 'piscine,vue_mer,clim,wifi', 5, 'B'],
  ['location', 'T3 vue mer', 'appartement', 'Rivière-Pilote', 'Bourg', 2, 3, 62, 0, 780, 'vue_mer,parking', 3, 'D'],
  ['location', 'T2 récent avec terrasse', 'appartement', 'Le François', 'Dostaly', 1, 2, 48, 0, 600, 'terrasse,parking', 3, 'B'],
  ['sejour', 'Villa Ti Bwa, piscine et vue mer', 'villa', 'Le Diamant', 'Anse Cafard', 3, 5, 150, 0, 180, 'piscine,vue_mer,wifi,clim', 6, ''],
  ['sejour', 'Studio créole près de la plage', 'studio', 'Sainte-Anne', 'Pointe Marin', 0, 1, 28, 0, 70, 'plage,wifi,clim', 3, ''],
  ['sejour', 'Gîte dans les hauteurs, calme absolu', 'gite', 'Le Morne-Rouge', 'Les Pitons', 2, 3, 70, 0, 95, 'jardin,wifi', 4, ''],
  ['sejour', 'Bungalow pieds dans l’eau', 'bungalow', 'Les Anses-d’Arlet', 'Anse Noire', 1, 2, 40, 0, 130, 'plage,vue_mer', 4, ''],
  ['sejour', 'Maison créole familiale', 'maison', 'Sainte-Luce', 'Gros Raisins', 2, 4, 95, 0, 150, 'jardin,wifi,animaux', 4, ''],
  ['sejour', 'Villa Cap Est, 8 personnes', 'villa', 'Le François', 'Cap Est', 4, 7, 220, 0, 320, 'piscine,vue_mer,pmr,wifi', 5, ''],
  ['sejour', 'Appartement avec terrasse en centre-ville', 'appartement', 'Saint-Pierre', 'Bourg', 1, 2, 45, 0, 85, 'terrasse,wifi,clim', 3, ''],
  ['sejour', 'Villa au Vauclin, kitesurf à 5 minutes', 'villa', 'Le Vauclin', 'Pointe Faula', 3, 5, 140, 0, 165, 'piscine,wifi,clim', 4, '']];
let DEMO_C = null;
const demoListe = () => DEMO_C || (DEMO_C = DEMO_LIGNES.map(([f, titre, type, commune, quartier, chambres, pieces, surf, terrain, prix, eq, nph, dpe], i) => {
  const c = communeDe('Martinique', commune), a = (i * 2.399) % (2 * Math.PI), d = 0.006 + (i % 4) * 0.003;   // points répartis autour de la mairie, sans rien inventer de précis
  return { demo: true, id: 'demo-' + (i + 1), formule: f, titre, type, territoire: 'Martinique', commune, quartier, chambres, lits: Math.max(1, chambres), sdb: Math.max(1, Math.ceil(chambres / 2)), voyageurs: Math.max(2, chambres * 2),
    pieces: pieces || null, surface_m2: surf || null, terrain_m2: terrain || null, dpe: dpe || null, meuble: f === 'location' ? ['studio', 'villa'].includes(type) || i % 2 === 0 : null,
    prix_vente: f === 'vente' ? prix : null, loyer_mois: f === 'location' ? prix : null, charges_mois: f === 'location' ? 30 : null, prix_nuit: f === 'sejour' ? prix : null, menage: 0, min_nuits: 2,
    equipements: eq.split(','), photos: Array.from({ length: nph }, (_, k) => 'medias/camelia/' + String(((i + k * 3) % 11) + 2).padStart(2, '0') + '.jpg'),
    created_at: new Date(Date.now() - (i + 1) * 36e5 * 7).toISOString(), updated_at: null,
    lat: c ? +(c[2] + Math.sin(a) * d).toFixed(5) : null, lng: c ? +(c[3] + Math.cos(a) * d).toFixed(5) : null };
}).map(l => ({ ...l, pos: positionDe(l) })));

// ---------------------------------------------------------------- critères (dans l'adresse : une recherche se partage et se retrouve)
function lireRecherche() {
  const p = param(), liste = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
  const n = (s, a, b) => { const v = Math.round(Number(s)); return s !== undefined && s !== '' && Number.isFinite(v) && v >= a && v <= b ? v : null; };
  const date = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : '';
  const z = String(p.zone || '').split(',').map(Number);
  return {
    territoire: NOMS_TERRITOIRES.includes(p.territoire) || p.territoire === 'partout' ? p.territoire : '',
    commune: String(p.commune || '').trim().slice(0, 60), arrivee: date(p.arrivee), depart: date(p.depart),
    voyageurs: n(p.voyageurs, 1, 40), pmin: n(p.pmin, 1, 50000000), pmax: n(p.pmax, 1, 50000000), ch: n(p.ch, 1, 30), pieces: n(p.pieces, 1, 10), lits: n(p.lits, 1, 60), sdb: n(p.sdb, 1, 30),
    types: liste(p.types).filter(t => TYPES[t]), eq: liste(p.eq).filter(e => EQUIP.some(x => x[0] === e)),
    formule: p.formule === 'location' || p.formule === 'vente' ? p.formule : '', surf: n(p.surf, 1, 2000), dpe: CLASSES_DPE.includes(p.dpe) ? p.dpe : '', meuble: p.meuble === 'oui' || p.meuble === 'non' ? p.meuble : '',
    dispo: date(p.dispo), mois: /^20\d{2}-(0[1-9]|1[0-2])$/.test(p.mois || '') ? p.mois : '', duree: n(p.duree, 1, 120), annul: liste(p.annul).filter(a => ANNULATION[a]),
    tri: TRIS[p.tri] ? p.tri : 'recent', zone: z.length === 4 && z.every(Number.isFinite) ? z : null,
    favoris: p.favoris === '1', alerte: /^[0-9a-f-]{36}$/.test(p.alerte || '') ? p.alerte : '', vue: p.vue === 'carte' ? 'carte' : 'liste',
  };
}
function adresseRecherche(r) {
  const p = new URLSearchParams();
  ['territoire', 'commune', 'arrivee', 'depart', 'voyageurs', 'pmin', 'pmax', 'ch', 'pieces', 'lits', 'sdb', 'formule', 'surf', 'dpe', 'meuble', 'dispo', 'mois', 'duree'].forEach(k => r[k] && p.set(k, r[k]));
  if (r.types.length) p.set('types', r.types.join(','));
  if (r.eq.length) p.set('eq', r.eq.join(','));
  if (r.annul.length) p.set('annul', r.annul.join(','));
  if (r.tri !== 'recent') p.set('tri', r.tri);
  if (r.zone) p.set('zone', r.zone.map(x => x.toFixed(4)).join(','));
  if (r.favoris) p.set('favoris', '1');
  if (r.vue === 'carte') p.set('vue', 'carte');
  const s = p.toString(); return '#/recherche' + (s ? '?' + s : '');
}
// les filtres du panneau, remis à zéro (le lieu, les dates et la zone ont leurs propres boutons)
const filtresVides = () => ({ formule: '', pmin: null, pmax: null, types: [], ch: null, pieces: null, lits: null, sdb: null, eq: [], surf: null, dpe: '', meuble: '', dispo: '', mois: '', duree: null, annul: [], tri: 'recent' });
const enLocation = r => r.formule === 'location' || r.formule === 'vente';   // hors séjour : location ou vente (ni dates ni voyageurs)
const enVente = r => r.formule === 'vente';
// prix du logement pour la recherche : par nuit pour un séjour, par mois pour une location, prix de vente pour une annonce à vendre
const prixDe = (l, r) => Number(enVente(r) ? l.prix_vente : r.formule === 'location' ? l.loyer_mois : l.prix_nuit);
const prixHtml = (l, r) => enVente(r) ? `<b>${eur(l.prix_vente)}</b>` : r.formule === 'location' ? `<b>${eur(l.loyer_mois)}</b> / mois` : `<b>${eur(l.prix_nuit)}</b> / nuit`;
const piecesDe = l => Number(l.pieces) || (l.type === 'terrain' ? 0 : (Number(l.chambres) || 0) + 1);   // convention : séjour + chambres
const surfaceDe = l => Number(l.surface_m2) || Number(l.terrain_m2) || 0;
const TYPES_MODE = { vente: ['maison', 'appartement', 'terrain', 'villa'], location: ['maison', 'appartement', 'villa', 'studio'], '': ['villa', 'maison', 'appartement', 'studio', 'gite', 'bungalow'] };
// annonces du mode choisi (séjour, location, vente) ; sans aucune annonce publiée dans ce mode : les annonces d'exemple
const dansMode = (l, r) => r.formule === 'vente' ? l.formule === 'vente' : r.formule === 'location' ? l.formule === 'location' || l.formule === 'les_deux' : l.formule !== 'location' && l.formule !== 'vente';
const sourceListe = (r, d) => r.favoris || d.liste.some(l => dansMode(l, r)) ? d.liste : demoListe().filter(l => dansMode(l, r));
const modeDispo = (f, d) => !f || (f === 'location' ? LOC_ON : VENTE_ON) || !d?.liste.length;   // Acheter et Louer : si la base les connaît, ou si elle est encore vide (exemples)
const eurCourt = n => Math.round(n).toLocaleString('fr-FR') + ' €';
// une pastille par filtre actif : { t: texte, off: retire ce filtre }
function pastilles(r) {
  const u = enVente(r) ? '' : enLocation(r) ? '/ mois' : '/ nuit', P = [], plus = (t, off) => P.push({ t, off });
  const nomEq = k => EQUIP.find(x => x[0] === k)?.[2] || k;
  if (enLocation(r)) plus(enVente(r) ? 'À acheter' : 'Location', x => Object.assign(x, { formule: '', pmin: null, pmax: null, meuble: '', dpe: '', dispo: '', duree: null, types: x.types.filter(t => TYPES_MODE[''].includes(t)) }));
  if (r.arrivee && r.depart) plus(`${jour(r.arrivee)} → ${jour(r.depart)}`, x => { x.arrivee = ''; x.depart = ''; });
  if (r.mois && !enLocation(r)) plus(`Libre en ${KazIntel.nomMois(r.mois)} (7 nuits d’affilée)`, x => { x.mois = ''; });
  if (r.territoire && r.territoire !== 'partout' && typeof RCH !== 'undefined' && RCH?.compris?.terr === r.territoire) plus(r.territoire, x => { x.territoire = ''; });
  if (r.commune) plus(r.commune, x => { x.commune = ''; });
  if (r.pmin || r.pmax) plus(r.pmin && r.pmax ? `${eurCourt(r.pmin)} à ${eurCourt(r.pmax)} ${u}` : r.pmin ? `Dès ${eurCourt(r.pmin)} ${u}` : `Jusqu’à ${eurCourt(r.pmax)} ${u}`, x => { x.pmin = null; x.pmax = null; });
  if (r.voyageurs && !enLocation(r)) plus(`${r.voyageurs} voyageur${s_(r.voyageurs)}`, x => { x.voyageurs = null; });
  r.types.forEach(t => plus(TYPES[t], x => { x.types = x.types.filter(y => y !== t); }));
  if (r.ch) plus(`${typeof RCH !== 'undefined' && RCH?.compris?.tn ? RCH.compris.tn + ' : ' : ''}${r.ch} chambre${s_(r.ch)} ou plus`, x => { x.ch = null; });
  if (r.pieces) plus(`${r.pieces} pièce${s_(r.pieces)} ou plus`, x => { x.pieces = null; });
  if (r.lits) plus(`${r.lits} lit${s_(r.lits)} ou plus`, x => { x.lits = null; });
  if (r.sdb) plus(`${r.sdb} salle${s_(r.sdb)} d’eau ou plus`, x => { x.sdb = null; });
  r.eq.forEach(k => plus(nomEq(k), x => { x.eq = x.eq.filter(y => y !== k); }));
  if (r.surf) plus(`${r.surf} m² ou plus`, x => { x.surf = null; });
  if (r.dpe) plus(`DPE ${r.dpe} ou mieux`, x => { x.dpe = ''; });
  if (r.meuble) plus(r.meuble === 'oui' ? 'Meublé' : 'Vide', x => { x.meuble = ''; });
  if (r.dispo) plus(`Libre le ${jour(r.dispo)}`, x => { x.dispo = ''; });
  if (r.duree) plus(`Pour ${r.duree} mois`, x => { x.duree = null; });
  r.annul.forEach(a => plus(`Annulation ${ANNULATION[a][0].toLowerCase()}`, x => { x.annul = x.annul.filter(y => y !== a); }));
  return P;
}
const nbFiltres = r => pastilles(r).length + (r.tri !== 'recent' ? 1 : 0);

// ---------------------------------------------------------------- données : tous les logements publiés (300 au plus), filtrés sur l'appareil
async function donneesRecherche(r) {
  const [avecPoint] = await Promise.all([agenceInstallee(), locInstallee(), venteInstallee()]);
  const cols = 'id, owner, titre, type, territoire, commune, quartier, chambres, lits, sdb, voyageurs, prix_nuit, menage, min_nuits, equipements, photos, created_at, updated_at' + (avecPoint ? ', lat, lng, annulation' : '')
    + (LOC_ON ? ', formule, loyer_mois, charges_mois, surface_m2, dpe, meuble, duree_min_mois, duree_max_mois, dispo_le' : '') + (VENTE_ON ? ', prix_vente, pieces, terrain_m2' : '');
  const [liste, notes, libres, moisLibres] = await Promise.all([
    memoK('publies', () => qBrut(sb.from('logements').select(cols).eq('statut', 'publie').order('created_at', { ascending: false }).limit(300)), 60000),   // séjours et locations ; la page filtre selon la formule
    memoK('notes', () => qBrut(sb.from('notes').select('cible, moyenne, nombre').limit(5000)).then(n => Object.fromEntries(n.map(x => [x.cible, x]))), 60000),
    r.arrivee && r.depart && r.depart > r.arrivee ? memoK(`libres-${r.arrivee}-${r.depart}`, () => q(sb.rpc('logements_libres', { d1: r.arrivee, d2: r.depart })).then(l => new Set(l)), 60000) : null,
    r.mois && !enLocation(r) ? KazIntel.libresDuMois(r.mois).catch(() => null) : null]);
  KazIntel.copieEcrire('publies', { liste: liste.map(KazIntel.allegee), notes, agence: avecPoint, loc: LOC_ON, vente: VENTE_ON });   // pour l'affichage immédiat à la prochaine visite
  return { liste: liste.map(l => ({ ...l, pos: positionDe(l) })), notes, libres, moisLibres, agence: avecPoint };
}
function filtrer(r, d, terr) {
  const nc = normCommune(r.commune), loc = enLocation(r), nn = !loc && r.arrivee && r.depart ? nuits(r.arrivee, r.depart) : 0, rang = r.dpe ? CLASSES_DPE.indexOf(r.dpe) : -1;
  return sourceListe(r, d).filter(l => {
    const f = l.formule || 'sejour';
    return (enVente(r) ? f === 'vente' && Number(l.prix_vente) > 0 : loc ? f !== 'sejour' && f !== 'vente' && Number(l.loyer_mois) > 0 : f !== 'location' && f !== 'vente') &&   // séjours : tout sauf la location seule et la vente (pas de prix à la nuit)
      (!terr || terr === 'partout' || l.territoire === terr) && (!nc || normCommune(l.commune).includes(nc)) &&
      (loc || ((!d.libres || d.libres.has(l.id)) && (!r.mois || !d.moisLibres || d.moisLibres.has(l.id)) && (!nn || nn >= l.min_nuits) && (!r.voyageurs || l.voyageurs >= r.voyageurs) && (!r.annul.length || r.annul.includes(l.annulation)))) &&
      (!r.pmin || prixDe(l, r) >= r.pmin) && (!r.pmax || prixDe(l, r) <= r.pmax) && (!r.ch || l.chambres >= r.ch) && (!r.lits || l.lits >= r.lits) && (!r.sdb || l.sdb >= r.sdb) &&
      (!r.surf || surfaceDe(l) >= r.surf) && (!r.pieces || piecesDe(l) >= r.pieces) && (!r.dpe || (CLASSES_DPE.indexOf(l.dpe) >= 0 && CLASSES_DPE.indexOf(l.dpe) <= rang)) &&
      (!r.meuble || l.meuble === (r.meuble === 'oui')) && (!r.dispo || !l.dispo_le || j10(l.dispo_le) <= r.dispo) &&
      (!r.duree || ((!l.duree_min_mois || l.duree_min_mois <= r.duree) && (!l.duree_max_mois || l.duree_max_mois >= r.duree))) &&
      (!r.types.length || r.types.includes(l.type)) && r.eq.every(e => (l.equipements || []).includes(e)) && (!r.favoris || favoris.has(l.id)) &&
      (!r.zone || (l.pos && l.pos.lat >= r.zone[0] && l.pos.lat <= r.zone[2] && l.pos.lng >= r.zone[1] && l.pos.lng <= r.zone[3]));
  });
}
// territoire affiché : celui demandé, sinon la Martinique si elle a des logements, sinon le territoire qui en a le plus
function territoireDe(r, tous) {
  if (r.territoire) return r.territoire;
  const n = {}; tous.forEach(l => { n[l.territoire] = (n[l.territoire] || 0) + 1; });
  if (n.Martinique || !tous.length) return 'Martinique';
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
}
// « Pertinence » : les annonces les plus complètes d'abord (photos, point précis sur la carte, équipements, avis réels), puis les plus récentes. Rien n'est payé.
const completude = (l, notes) => Math.min((l.photos || []).length, 6) + (l.pos && !l.pos.approx ? 3 : 0) + Math.min((l.equipements || []).length, 6) * 0.5 + (notes[l.id] ? 2 : 0);
function trier(l, r, notes) {
  const t = [...l], tri = r.tri, prix = x => { const p = prixDe(x, r); return Number.isFinite(p) ? p : Infinity; }, recent = (a, b) => String(b.created_at).localeCompare(String(a.created_at));
  if (tri === 'prix') t.sort((a, b) => prix(a) - prix(b));
  else if (tri === 'prix_desc') t.sort((a, b) => (Number.isFinite(prix(b)) ? prix(b) : -1) - (Number.isFinite(prix(a)) ? prix(a) : -1));
  else if (tri === 'surface') t.sort((a, b) => (Number(b.surface_m2) || 0) - (Number(a.surface_m2) || 0) || recent(a, b));   // surface habitable ; un terrain passe après
  else if (tri === 'pertinence') t.sort((a, b) => completude(b, notes) - completude(a, notes) || recent(a, b));
  else if (tri === 'note') t.sort((a, b) => (notes[b.id]?.moyenne || 0) - (notes[a.id]?.moyenne || 0) || (notes[b.id]?.nombre || 0) - (notes[a.id]?.nombre || 0));
  else t.sort(recent);
  return t;
}
// tris proposés : « mieux notés » seulement s'il existe de vrais avis
const trisDispo = d => Object.fromEntries(Object.entries(TRIS).filter(([k]) => k !== 'note' || Object.keys(d?.notes || {}).length));
const compteurAvec = (r, d) => { const t = filtrer(r, d, ''), tt = territoireDe(r, t); return tt === 'partout' ? t.length : t.filter(l => l.territoire === tt).length; };

// ---------------------------------------------------------------- la page
async function pageRecherche() {
  const r = lireRecherche();
  if (r.favoris && !exigeCompte()) return;
  document.body.classList.add('page-rech'); document.body.classList.toggle('vue-carte', r.vue === 'carte');
  RCH = { r, d: null, res: [], terr: r.territoire || 'Martinique', carte: null, L: null, calque: null, marqueurs: new Map(), page: PAR_PAGE, prog: false, sel: [], allumes: new Set(), compris: null, demo: false, zoomPose: null };
  const phrase = String(param().q || '').trim().slice(0, 160);   // « #/recherche?q=villa piscine au Diamant » : la phrase de l'accueil ou d'un lien partagé
  if (phrase) { KazIntel.appliquerPhrase(phrase, true); history.replaceState(history.state, '', adresseRecherche(RCH.r)); pageEnCours = location.hash; }
  vue(`<div class="rech">
    <div class="rech-barre" id="rechBarre"><div class="wrap">
      ${KazIntel.formulaire('rech')}
      <div class="rech-l1"><button type="button" class="resume" id="resume" aria-expanded="false" aria-controls="fRech">${ico('explorer')}<span><b id="resumeL1"></b><small id="resumeL2"></small></span></button>
        <form class="rech-form" id="fRech" role="search" aria-label="Où et quand">
          <label><span>Où</span><select name="territoire"><option value="partout">Tous les territoires</option>${NOMS_TERRITOIRES.map(x => `<option ${x === (r.territoire || 'Martinique') ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
          <label><span>Ville</span><input name="commune" list="villesR" placeholder="Toutes" value="${esc(r.commune)}" autocomplete="off">${listeVilles('villesR', r.territoire || 'Martinique')}</label>
          <label><span>Arrivée</span><input type="date" name="arrivee" min="${auj()}" value="${esc(r.arrivee)}"></label>
          <label><span>Départ</span><input type="date" name="depart" min="${auj()}" value="${esc(r.depart)}"></label>
          <label><span>Voyageurs</span><input type="number" name="voyageurs" min="1" max="40" inputmode="numeric" placeholder="Tous" value="${esc(r.voyageurs || '')}"></label>
        </form></div>
      <div class="rech-l2" id="rechL2" role="toolbar" aria-label="Filtres de la recherche">
        <div class="bh-ligne bh-haut"><div class="bh-mode" id="bhMode" role="group" aria-label="Type d’annonce"></div>
          <div class="bh-champs" id="bhChamps">
            <label class="bh-f"><span class="sr">Commune</span><select id="fCommune" aria-label="Commune"><option value="">Toute la Martinique</option></select></label>
            <label class="bh-f bh-n"><span class="sr">Prix minimum</span><input id="fPmin" type="number" min="1" max="50000000" step="1" inputmode="numeric" placeholder="Prix min" aria-label="Prix minimum en euros"></label>
            <label class="bh-f bh-n"><span class="sr">Prix maximum</span><input id="fPmax" type="number" min="1" max="50000000" step="1" inputmode="numeric" placeholder="Prix max" aria-label="Prix maximum en euros"></label>
            <label class="bh-f"><span class="sr">Nombre de pièces</span><select id="fPieces" aria-label="Nombre de pièces minimum"><option value="">Pièces</option>${[1, 2, 3, 4, 5].map(k => `<option value="${k}">${k} pièce${s_(k)} et +</option>`).join('')}</select></label>
            <label class="bh-f"><span class="sr">Surface</span><select id="fSurf" aria-label="Surface minimum"><option value="">Surface</option>${[20, 40, 60, 80, 100, 150, 200].map(k => `<option value="${k}">${k} m² et +</option>`).join('')}</select></label>
            <label class="bh-f"><span class="sr">Type de bien</span><select id="fType" aria-label="Type de bien"><option value="">Type de bien</option></select></label></div>
          <div class="bh-plus" id="bhPlus"></div></div>
        <div class="bh-ligne bh-chips" id="bhChips"></div></div></div></div>
    <div class="rech-corps">${dialogueFiltres(r)}
      <section class="rech-liste" aria-labelledby="rechTitre"><div id="rechListe" aria-busy="true"><h1 class="sr" id="rechTitre">Recherche de logements</h1><i class="sq sq-t"></i>${'<i class="sq sq-carte"></i>'.repeat(4)}</div></section>
      <section class="rech-carte" aria-label="Carte des résultats"><div id="carteRech"></div><div class="carte-attente" id="carteAttente">Carte en préparation…</div>
        ${choix3d('choix3d')}<button type="button" class="recentrer" id="recentrer" aria-label="Recentrer la carte sur les résultats" title="Recentrer sur les résultats">${ico('zone')}</button>
        <button type="button" class="zone-btn" id="zoneBtn" hidden>${ico('zone')} Rechercher dans cette zone</button><div class="apercu" id="apercu" hidden></div></section>
    </div>
    <button type="button" class="bascule" id="bascule"></button></div>`);
  barreRapide(); mesurerBarre(); brancherPage(); KazIntel.brancher('rech'); if (phrase) $('#intelQ').value = phrase;
  const mq = matchMedia('(min-width: 1024px)'), mqCol = matchMedia(COLONNE_FILTRES), auChangement = () => { placerFiltres(); mesurerBarre(); preparerCarte(); RCH?.carte?.taille(); };
  mq.addEventListener('change', auChangement); mqCol.addEventListener('change', auChangement); addEventListener('resize', mesurerBarre);
  surDepart(() => { mq.removeEventListener('change', auChangement); mqCol.removeEventListener('change', auChangement); removeEventListener('resize', mesurerBarre); RCH?.carte?.detruire(); RCH = null; document.documentElement.style.removeProperty('--barre'); delete window.__carteKaz; });
  await chargerResultats();
}
async function chargerResultats() {
  const el = $('#rechListe'); if (!RCH || !el) return;
  if (!PRET) { el.innerHTML = videLogements(); return; }
  try {
    const copie = KazIntel.copieLire('publies');   // dernières annonces gardées sur l'appareil : affichées tout de suite, remplacées par celles de la base dès qu'elles arrivent
    if (copie && copie.liste?.length) {
      RCH.d = { liste: copie.liste.map(l => ({ ...l, pos: positionDe(l) })), notes: copie.notes || {}, libres: null, moisLibres: null, agence: !!copie.agence, copie: true };
      VENTE_ON = VENTE_ON || !!copie.vente; if (!modeDispo(RCH.r.formule, RCH.d)) RCH.r.formule = '';
      KazIntel.donnees(RCH.d.liste); el.removeAttribute('aria-busy'); barreRapide(); rendreListe(); majPanneau();
    }
    const frais = await donneesRecherche(RCH.r);
    if (!RCH || !$('#rechListe')) return;
    RCH.d = frais; el.removeAttribute('aria-busy'); KazIntel.donnees(frais.liste);
    if (!modeDispo(RCH.r.formule, RCH.d)) RCH.r.formule = '';   // location ou vente pas encore installées dans la base
    if (RCH.r.tri === 'note' && !Object.keys(RCH.d.notes).length) RCH.r.tri = 'recent';   // pas d'avis : pas de tri par note
    barreRapide(); rendreListe(); majPanneau(); preparerCarte(); majCarte(true);
    if (RCH.r.alerte) sb.from('alertes_logement').update({ vu_le: new Date().toISOString() }).eq('id', RCH.r.alerte).then(() => {});   // nouveautés vues
  } catch (e) {
    if ($('#rechListe')) $('#rechListe').innerHTML = `<h1 class="sr" id="rechTitre">Recherche de logements</h1><div class="vide-etat erreur-etat" role="alert"><div class="ico">📡</div><h3>Les logements n’ont pas pu être chargés</h3>
      <p class="muted">${esc(erreur(e))}</p><button type="button" class="btn btn-p" id="reessayerRech">Réessayer</button></div>`;
    $('#reessayerRech')?.addEventListener('click', () => { oublierK('publies'); oublierK('notes'); oublierK('libres'); $('#rechListe').innerHTML = '<i class="sq sq-t"></i>' + '<i class="sq sq-carte"></i>'.repeat(4); chargerResultats(); });
  }
}
// hauteur de la barre des filtres : la carte se cale juste en dessous
function mesurerBarre() { const b = $('#rechBarre'); if (b) document.documentElement.style.setProperty('--barre', b.offsetHeight + 'px'); }

const EQ_VENTE = ['piscine', 'vue_mer', 'parking', 'jardin', 'terrasse', 'clim'];
function barreRapide() {
  const r = RCH.r, nf = nbFiltres(r), nc = compares().length, loc = r.formule === 'location', eqs = enLocation(r) ? EQ_VENTE : EQ_RAPIDES;
  $('#bhMode').innerHTML = [['vente', 'Acheter'], ['location', 'Louer'], ['', 'Location saisonnière']].filter(([f]) => modeDispo(f, RCH.d || { liste: [0] }))
    .map(([f, t]) => `<button type="button" class="seg-b" data-formule="${f}" aria-pressed="${r.formule === f}"${f === '' ? ' aria-label="Location saisonnière"' : ''}>${f === '' ? '<span class="seg-l">Location saisonnière</span><span class="seg-c" aria-hidden="true">Saisonnier</span>' : t}</button>`).join('');
  $('#bhPlus').innerHTML = `<button type="button" aria-label="Plus de filtres" class="puce plus-f ${nf ? 'on' : ''}" id="ouvrirFiltres" aria-haspopup="dialog">${ico('filtre')}<span class="plus-t"> Plus de filtres</span>${nf ? ` <span class="n">${nf}</span>` : ''}</button>`;
  $('#bhChips').innerHTML = `${loc ? `<button type="button" class="puce" data-meuble="oui" aria-pressed="${r.meuble === 'oui'}">🛋️ Meublé</button><button type="button" class="puce" data-meuble="non" aria-pressed="${r.meuble === 'non'}">Vide</button><span class="sep" aria-hidden="true"></span>`
      : !enLocation(r) && RCH.d?.agence ? `<button type="button" class="puce" data-annul="flexible" aria-pressed="${r.annul.includes('flexible')}">Annulation souple</button><span class="sep" aria-hidden="true"></span>` : ''}
    ${eqs.map(k => { const e = EQUIP.find(x => x[0] === k); return `<button type="button" class="puce" data-eq="${k}" aria-pressed="${r.eq.includes(k)}"><span aria-hidden="true">${e[1]}</span> ${esc(e[2])}</button>`; }).join('')}
    ${r.zone ? `<button type="button" class="puce on" id="effZone" aria-label="Retirer la zone de la carte">${ico('zone')} Zone de la carte ${ico('fermer')}</button>` : ''}
    ${r.favoris ? `<button type="button" class="puce on" id="effFav" aria-label="Voir tous les logements, pas seulement les favoris">${ico('coeur')} Mes favoris ${ico('fermer')}</button>` : ''}
    ${nc ? `<a class="puce" href="#/comparer">${ico('comparer')} Comparer <span class="n">${nc}</span></a>` : ''}`;
  document.querySelector('.rech')?.classList.toggle('mode-loc', enLocation(r));   // en location ou vente : ni dates ni voyageurs
  KazIntel.marquerBarre();
  const lieuTxt = r.commune || (r.zone ? 'Zone de la carte' : r.territoire && r.territoire !== 'partout' ? r.territoire : 'Où partir ?');
  $('#resumeL1').textContent = lieuTxt;
  $('#resumeL2').textContent = enVente(r) ? 'Annonces à vendre' : enLocation(r) ? 'Location au mois ou à l’année' : [r.arrivee && r.depart ? `${jour(r.arrivee)} → ${jour(r.depart)}` : 'Dates libres', r.voyageurs ? `${r.voyageurs} voyageur${s_(r.voyageurs)}` : 'Voyageurs'].join(' · ');
}
// champs fixes de la barre du haut (commune, prix, pièces, surface, type) : mis à jour sans les recréer, pour garder le curseur pendant la saisie
function ajouterOption(sel, v, t) { if (v && ![...sel.options].some(o => o.value === String(v))) sel.add(new Option(t, v)); }
function majBarreHaut() {
  const c = $('#fCommune'); if (!RCH || !c) return;
  const r = RCH.r, terr = r.territoire && r.territoire !== 'partout' ? r.territoire : RCH.terr === 'partout' ? 'Martinique' : RCH.terr;
  const noms = ((typeof COMMUNES !== 'undefined' && COMMUNES[terr]) || []).map(x => x[0]), cur = r.commune, trouve = cur && noms.find(x => normCommune(x) === normCommune(cur));
  const sig = terr + '|' + (cur && !trouve ? cur : '');
  if (c.dataset.sig !== sig) {
    c.dataset.sig = sig;
    c.innerHTML = `<option value="">${terr === 'Martinique' ? 'Toute la Martinique' : 'Toutes les communes'}</option>${cur && !trouve ? `<option value="${esc(cur)}">${esc(cur)}</option>` : ''}${noms.map(x => `<option>${esc(x)}</option>`).join('')}`;
  }
  c.value = trouve || cur || '';
  const mode = r.formule, pmin = $('#fPmin'), pmax = $('#fPmax'), t = $('#fType');
  [[pmin, r.pmin], [pmax, r.pmax]].forEach(([e, v]) => { if (e !== document.activeElement) e.value = v || ''; });
  const unite = enVente(r) ? '' : mode === 'location' ? ' / mois' : ' / nuit';
  pmin.placeholder = 'Prix min'; pmax.placeholder = 'Prix max'; pmin.title = pmax.title = enVente(r) ? 'Prix de vente en euros' : mode === 'location' ? 'Loyer par mois, en euros' : 'Prix par nuit, en euros';
  pmin.setAttribute('aria-label', 'Prix minimum' + unite); pmax.setAttribute('aria-label', 'Prix maximum' + unite);
  ajouterOption($('#fPieces'), r.pieces, `${r.pieces} pièces et +`); $('#fPieces').value = r.pieces || '';
  ajouterOption($('#fSurf'), r.surf, `${r.surf} m² et +`); $('#fSurf').value = r.surf || '';
  if (t.dataset.mode !== (mode || 'sejour')) { t.dataset.mode = mode || 'sejour'; t.innerHTML = '<option value="">Type de bien</option>' + TYPES_MODE[mode].map(k => `<option value="${k}">${esc(TYPES[k] || k)}</option>`).join(''); }
  if (r.types.length === 1) ajouterOption(t, r.types[0], TYPES[r.types[0]] || r.types[0]);
  t.value = r.types.length === 1 ? r.types[0] : '';
}

// ---------------------------------------------------------------- liste des résultats
function rendreListe() {
  const { r, d } = RCH;
  const tous = filtrer(r, d, ''), terr = territoireDe(r, tous);
  const res = trier(terr === 'partout' ? tous : tous.filter(l => l.territoire === terr), r, d.notes);
  RCH.demo = !r.favoris && !d.liste.some(l => dansMode(l, r));
  RCH.res = res; RCH.terr = terr; RCH.sel = []; RCH.allumes = new Set();
  const sel = document.querySelector('#fRech [name=territoire]'); if (sel) sel.value = terr;   // le territoire affiché, même choisi pour vous
  const compte = {}; tous.forEach(l => { compte[l.territoire] = (compte[l.territoire] || 0) + 1; });
  const terrs = NOMS_TERRITOIRES.filter(t => compte[t]);   // ordre fixe : Martinique, Guadeloupe… puis Hexagone et autres pays
  const dates = r.arrivee && r.depart;
  const titre = `${res.length} annonce${s_(res.length)} ${r.commune ? esc(aLieu(r.commune)) : r.zone ? 'dans cette zone' : PREPO[terr] || ''}${dates && !enLocation(r) ? ` libre${s_(res.length)} du ${jour(r.arrivee)} au ${jour(r.depart)}` : ''}${r.favoris ? ' dans vos favoris' : ''}`;
  const sansPoint = res.filter(l => !l.pos).length, approx = res.filter(l => l.pos?.approx).length;
  const el = $('#rechListe');
  el.innerHTML = `<div class="rech-tete"><h1 id="rechTitre" aria-live="polite">${titre}</h1><div class="actions">
      <label class="sr" for="triRech">Trier</label><select id="triRech" class="btn btn-s">${opts(trisDispo(d), r.tri)}</select>
      <button type="button" class="btn btn-s" data-partager-rech>${ico('partage')} Partager</button>
      <button type="button" class="btn btn-s" data-alerte hidden>${ico('cloche')} Créer une alerte</button></div></div>
    ${RCH.demo ? `<p class="demo-bandeau" role="note"><b>Annonces d’exemple.</b> Les premières annonces de propriétaires arrivent : voici à quoi ressemblera la recherche (photos d’illustration). <a href="#/proprietaires">Publier mon annonce</a></p>` : ''}
    ${pastillesHtml(r)}
    <div class="terr">${terrs.length > 1 || (terrs.length === 1 && terrs[0] !== terr) ? `<span role="group" aria-label="Territoires" class="terr-g">${terrs.map(t => `<button type="button" class="puce" data-terr="${esc(t)}" aria-pressed="${t === terr}">${esc(t)} · ${compte[t]}</button>`).join('')}${terrs.length > 1 ? `<button type="button" class="puce" data-terr="partout" aria-pressed="${terr === 'partout'}">Partout · ${tous.length}</button>` : ''}</span>` : ''}
      <details class="classement"><summary>Comment les annonces sont classées</summary><p>Par date de mise en ligne, les plus récentes d’abord, ou selon le tri choisi. « Pertinence » met en tête les annonces les plus complètes (photos, point précis sur la carte, équipements, avis réels). Aucun logement n’est mis en avant contre paiement. Toutes les annonces sont vérifiées par notre équipe avant d’être publiées.</p></details></div>
    ${res.length ? `<div class="res-liste" id="resListe">${res.slice(0, RCH.page).map(carteResultat).join('')}</div>
      ${res.length > RCH.page ? `<div class="plus-res"><button type="button" class="btn" id="plusRes">Afficher ${Math.min(PAR_PAGE, res.length - RCH.page)} annonces de plus</button></div>` : ''}
      ${sansPoint || approx ? `<p class="hors-carte">${approx ? `${approx} logement${s_(approx)} placé${s_(approx)} au centre de la commune (point dessiné en pointillé). ` : ''}${sansPoint ? `${sansPoint} logement${s_(sansPoint)} sans position ne figure${sansPoint > 1 ? 'nt' : ''} pas sur la carte.` : ''}</p>` : ''}`
      : videRecherche(r, tous.length)}
    ${vusRecemment(d)}
    <div class="alerte-bloc" data-alerte-bloc hidden><p><b>Rien ne vous convient encore ?</b> Créez une alerte : nous vous prévenons dans votre espace dès qu’un logement correspond.</p><button type="button" class="btn btn-v" data-alerte>${ico('cloche')} Créer une alerte</button></div>`;
  Promise.all([agenceInstallee(), venteDepotInstallee()]).then(([ag, ve]) => { if ((enLocation(r) ? ve : ag) && !RCH?.demo) document.querySelectorAll('#rechListe [data-alerte], #rechListe [data-alerte-bloc]').forEach(b => { b.hidden = false; }); });
  libelleBascule(); majBarreHaut();
}
function videRecherche(r, ailleurs) {
  if (!RCH.d.liste.length) return videLogements();
  const nf = nbFiltres(r);
  // ce qui donnerait des résultats si on retirait un seul filtre
  const pistes = pastilles(r).map((p, i) => { const x = structuredClone(r); p.off(x); return { i, p, n: compteurAvec(x, RCH.d) }; }).filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 3);
  return `<div class="vide-etat"><div class="ico">🔎</div><h3>Aucune annonce ne correspond</h3>
    <p class="muted">${ailleurs ? 'Il y en a dans un autre territoire : choisissez-le ci-dessus.' : 'Élargissez la recherche : moins de filtres, d’autres dates ou toute la carte.'}</p>
    ${pistes.length ? `<p class="muted petit">En retirant un seul filtre :</p><div class="actions">${pistes.map(x => `<button type="button" class="btn" data-off="${x.i}">Retirer « ${esc(x.p.t)} » : ${x.n} logement${s_(x.n)}</button>`).join('')}</div>` : ''}
    <div class="actions">${nf ? '<button type="button" class="btn" data-act="filtres">Effacer les filtres</button>' : ''}${r.zone ? '<button type="button" class="btn" data-act="zone">Toute la carte</button>' : ''}
      ${r.arrivee ? '<button type="button" class="btn" data-act="dates">Sans dates</button>' : ''}${r.commune ? '<button type="button" class="btn" data-act="commune">Toutes les villes</button>' : ''}</div></div>`;
}
// pastilles des filtres actifs (un toucher retire le filtre) et « Tout effacer »
function pastillesHtml(r) {
  const P = pastilles(r); if (!P.length) return '';
  return `<div class="pastilles" id="pastilles" role="group" aria-label="Filtres actifs">${KazIntel.enTete()}${P.map((p, i) => `<button type="button" class="puce on" data-off="${i}" aria-label="Retirer le filtre : ${esc(p.t)}">${esc(p.t)} ${ico('fermer')}</button>`).join('')}
    <button type="button" class="lien" id="toutEffacer">Tout effacer</button></div>${KazIntel.enPied()}`;
}
// logements vus récemment sur cet appareil (la liste est gardée ici, pas dans la base) ; seulement ceux qui sont encore publiés
function vusRecemment(d) {
  const ids = vusListe(), ls = ids.map(id => d.liste.find(l => l.id === id)).filter(Boolean).slice(0, 8); if (!ls.length) return '';
  return `<section class="vus" aria-labelledby="tVus"><div class="vus-t"><h2 id="tVus">Vus récemment</h2><button type="button" class="lien" id="effVus">Effacer</button></div>
    <div class="vus-l">${ls.map(l => `<a class="vu" href="#/logement/${l.id}"><span class="vu-ph">${l.photos?.[0] ? `<img src="${esc(photo(l.photos[0]))}" alt="" loading="lazy">` : '🏝️'}</span><b>${esc(l.titre)}</b><span class="muted petit">${esc(l.commune)} · ${l.formule === 'location' ? (l.loyer_mois ? eur(l.loyer_mois) + ' / mois' : '') : eur(l.prix_nuit) + ' / nuit'}</span></a>`).join('')}</div></section>`;
}
function carteResultat(l, i = 9) {
  const n = RCH.d.notes[l.id], r = RCH.r, loc = enLocation(r), nn = !loc && r.arrivee && r.depart ? nuits(r.arrivee, r.depart) : 0, demo = !!l.demo;
  const lien = demo ? '#/recherche' : `#/logement/${l.id}${loc ? '' : qsDates(r)}`, m2 = v => String(v).replace('.', ',').replace(/,0$/, '') + ' m²';
  const eq = EQUIP.filter(e => (l.equipements || []).includes(e[0])).slice(0, 4), phs = (l.photos || []).slice(0, 6).map(photo).filter(Boolean);
  const specs = loc ? [TYPES[l.type] || '', l.type === 'terrain' ? '' : `${piecesDe(l)} pièce${s_(piecesDe(l))}`, l.type === 'terrain' || !l.chambres ? '' : `${l.chambres} chambre${s_(l.chambres)}`,
      l.surface_m2 ? m2(l.surface_m2) : '', l.terrain_m2 ? (l.type === 'terrain' ? m2(l.terrain_m2) : `terrain ${m2(l.terrain_m2)}`) : '', r.formule === 'location' && l.meuble !== null && l.meuble !== undefined ? (l.meuble ? 'meublé' : 'vide') : ''].filter(Boolean).join(' · ')
    : `${esc(TYPES[l.type] || '')} · ${l.voyageurs} voyageur${s_(l.voyageurs)} · ${l.chambres ? `${l.chambres} chambre${s_(l.chambres)}` : 'pièce unique'} · ${l.sdb} salle${s_(l.sdb)} d’eau`;
  const prix = enVente(r) ? `<b>${eur(l.prix_vente)}</b>` : loc ? `${locPrix(l)} ${locPastille('DPE', l.dpe)}` : `<b>${eur(l.prix_nuit)}</b> / nuit`;
  return `<article class="res" data-id="${l.id}"${demo ? ' data-demo' : ''}>
    <div class="res-ph" data-photos="${esc(JSON.stringify(phs))}" data-i="0"><a href="${lien}" tabindex="-1" aria-hidden="true">${phs[0] ? `<img src="${esc(phs[0])}" alt="" width="400" height="300" decoding="async" ${i < 2 ? 'fetchpriority="high"' : 'loading="lazy"'}>` : '<span class="vide">🏝️</span>'}</a>
      ${demo ? '<span class="badge-demo">Exemple</span>' : ''}
      ${phs.length > 1 ? `<button type="button" class="ph-nav prec" data-ph="-1" aria-label="Photo précédente : ${esc(l.titre)}">${ico('gauche')}</button><button type="button" class="ph-nav suiv" data-ph="1" aria-label="Photo suivante : ${esc(l.titre)}">${ico('droite')}</button><span class="ph-n" aria-hidden="true">1/${phs.length}</span>` : ''}</div>
    <div class="res-corps">
      <p class="res-prix res-prix-haut">${prix}${!loc && nn > 0 ? ` <span class="muted">· ${nn} nuit${s_(nn)} : ${eur(l.prix_nuit * nn + Number(l.menage || 0))}${Number(l.menage) > 0 ? ', ménage compris' : ''}</span>` : ''}</p>
      <p class="res-specs">${loc ? esc(specs) : specs}</p>
      <h3 class="res-titre"><a href="${lien}">${esc(l.titre)}</a></h3>
      <div class="res-l1"><span>${esc(l.commune)}${l.quartier ? ' · ' + esc(l.quartier) : ''}</span>${demo ? '' : n ? `<span class="etoile">★ ${noteFr(n.moyenne)} (${n.nombre})</span>` : '<span class="tag">Nouveau</span>'}</div>
      ${eq.length ? `<p class="res-eq">${eq.map(e => `<span aria-hidden="true">${e[1]}</span> ${esc(e[2])}`).join(' · ')}</p>` : ''}
      <p class="res-pied">${l.pos?.approx ? '<span class="approx">Position approximative (commune)</span>' : !l.pos ? '<span class="approx">Pas encore sur la carte</span>' : '<span></span>'}
        ${demo ? '' : `<button type="button" class="lien comp-l" data-comparer="${l.id}" aria-pressed="${compares().includes(l.id)}">${ico('comparer')} Comparer</button>`}</p>
    </div>${demo ? '' : coeurBtn(l.id)}</article>`;
}

// ---------------------------------------------------------------- moteurs de carte : 2D (Leaflet, OpenStreetMap) ou 3D (MapLibre GL JS 5.24, OpenFreeMap, relief)
// La 3D (vue inclinée, bâtiments en volume, relief) ne se charge que si on la choisit ; le choix est gardé sur l'appareil.
// Sans WebGL, ou si la 3D ne se charge pas, la carte 2D reste là. Zooms alignés : MapLibre (tuiles de 512 px) = Leaflet − 1.
const STYLE_3D = 'https://tiles.openfreemap.org/styles/liberty';
const RELIEF_3D = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png';
const LANGUE_3D = { 'NavigationControl.ZoomIn': 'Zoomer', 'NavigationControl.ZoomOut': 'Dézoomer', 'NavigationControl.ResetBearing': 'Remettre le nord en haut',
  'AttributionControl.ToggleAttribution': 'Sources de la carte', 'AttributionControl.MapFeedback': 'Signaler une erreur de la carte', 'Map.Title': 'Carte',
  'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl + molette pour zoomer', 'CooperativeGesturesHandler.MacHelpText': '⌘ + molette pour zoomer', 'CooperativeGesturesHandler.MobileHelpText': 'Deux doigts pour déplacer la carte' };
let webglConnu = null;
const carte3dPossible = () => webglConnu ?? (webglConnu = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })());
function prefere3d(v) { try { if (v !== undefined) localStorage.setItem('kazCarte', v ? '3d' : '2d'); return localStorage.getItem('kazCarte') === '3d'; } catch (e) { return !!v; } }
function chargerMapLibre() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  return new Promise((ok, ko) => {
    if (!document.querySelector('link[href="lib/maplibre/maplibre-gl.css"]')) { const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'lib/maplibre/maplibre-gl.css'; document.head.appendChild(c); }
    const s = document.createElement('script'); s.src = 'lib/maplibre/maplibre-gl.js'; s.onload = () => window.maplibregl ? ok(window.maplibregl) : ko(new Error('MapLibre absent')); s.onerror = ko; document.head.appendChild(s);
  });
}
// une carte, quel que soit le moteur : centre [lat, lng], zoom à l'échelle Leaflet
async function creerCarte(el, o) {
  if (o.troisD && carte3dPossible()) {
    try { return await carte3D(el, o); }
    catch (e) { prefere3d(false); el.innerHTML = ''; toast('La carte 3D ne s’affiche pas sur cet appareil : voici la carte 2D.', true); }
  }
  return carte2D(el, o);
}
async function carte2D(el, o) {
  const L = await chargerCarte();
  const m = fondCarte(L, el, o.centre, o.zoom, { scrollWheelZoom: !!o.molette, dragging: o.deplacer !== false });
  const calque = L.layerGroup().addTo(m); let prog = false, t = null, deplace = null;
  const sansBouger = f => { prog = true; clearTimeout(t); f(); t = setTimeout(() => { prog = false; }, 450); };
  m.on('moveend', () => { if (!prog) deplace?.(); });
  m.on('resize', () => sansBouger(() => {}));   // fenêtre redimensionnée : la personne n'a pas déplacé la carte
  return { troisD: false,
    ajuster: (pts, max = 13) => sansBouger(() => m.fitBounds(pts, { padding: [56, 56], maxZoom: max, animate: false })),
    vue: (lat, lng, z) => sansBouger(() => m.setView([lat, lng], z, { animate: false })),
    bornes: () => { const b = m.getBounds(); return [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]; },
    marqueur(lat, lng, html, nom) {
      const mk = L.marker([lat, lng], { icon: L.divIcon({ className: 'pm-ic', html, iconSize: null }), title: nom, keyboard: true, riseOnHover: true }).addTo(calque);
      const e = mk.getElement(); e.setAttribute('aria-label', nom); return { el: e, haut: on => mk.setZIndexOffset(on ? 1000 : 0) };
    },
    vider: () => calque.clearLayers(),
    cercle: (lat, lng, r) => L.circle([lat, lng], { radius: r, color: '#1b6b4a', weight: 2, fillColor: '#1b6b4a', fillOpacity: .14 }).addTo(m),
    taille: () => sansBouger(() => m.invalidateSize()),
    surDeplacement: f => { deplace = f; }, surClic: f => m.on('click', f),
    etat: () => { const c = m.getCenter(); return { centre: [c.lat, c.lng], zoom: m.getZoom() }; },
    detruire: () => m.remove(),
    setView: (ll, z) => m.setView(ll, z, { animate: false }), getCenter: () => m.getCenter(), inclinaison: () => 0 };   // tests : un déplacement « à la main »
}
async function carte3D(el, o) {
  const ml = await chargerMapLibre();
  const m = new ml.Map({ container: el, style: STYLE_3D, center: [o.centre[1], o.centre[0]], zoom: Math.max(0, o.zoom - 1), pitch: 55, bearing: -15, maxPitch: 70,
    attributionControl: { compact: true }, scrollZoom: !!o.molette, dragPan: o.deplacer !== false, cooperativeGestures: !o.molette && matchMedia('(pointer: coarse)').matches, locale: LANGUE_3D });
  let charge = false, rejeter = null, deplace = null;
  // une tuile manquante n'encombre pas la console ; un style injoignable (avant le chargement) renvoie à la carte 2D
  m.on('error', e => { if (!charge && rejeter && !e.sourceId && !e.tile) rejeter(e.error || new Error('Carte 3D indisponible')); });
  try { await new Promise((ok, ko) => { rejeter = ko; m.once('load', ok); setTimeout(() => ko(new Error('Carte 3D trop lente')), 20000); }); }
  catch (e) { m.remove(); throw e; }
  charge = true;
  m.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-left');
  try {   // relief (facultatif) : Terrain Tiles, données ouvertes ; ciel adouci vers l'horizon
    m.addSource('relief', { type: 'raster-dem', tiles: [RELIEF_3D], tileSize: 256, maxzoom: 13, encoding: 'terrarium',
      attribution: 'Relief : <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Terrain Tiles</a> (SRTM et GMTED2010 : USGS ; ETOPO1 : NOAA)' });
    m.setTerrain({ source: 'relief', exaggeration: 1.4 });
    m.setSky?.({ 'sky-color': '#a9d8ec', 'horizon-color': '#f3ece1', 'fog-color': '#f3ece1', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.6 });
  } catch (e) { /* sans relief, la 3D reste utile */ }
  // seulement quand la personne déplace, incline, tourne ou zoome la carte (après un glissé, la fin du mouvement d'inertie n'a plus l'événement d'origine)
  let parGeste = false;
  ['dragstart', 'rotatestart', 'pitchstart', 'zoomstart'].forEach(t => m.on(t, e => { if (e.originalEvent) parGeste = true; }));
  m.on('moveend', e => { if (e.originalEvent || parGeste) { parGeste = false; deplace?.(); } });
  const tous = new Set();
  return { troisD: true,
    ajuster: (pts, max = 13) => { const b = new ml.LngLatBounds(); pts.forEach(([la, ln]) => b.extend([ln, la])); m.fitBounds(b, { padding: 70, maxZoom: max - 1, duration: 0, bearing: m.getBearing() }); },
    vue: (lat, lng, z) => m.jumpTo({ center: [lng, lat], zoom: z - 1 }),
    bornes: () => { const b = m.getBounds(); return [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]; },
    marqueur(lat, lng, html, nom) {
      const e = document.createElement('div'); e.className = 'pm-ic'; e.innerHTML = html; e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-label', nom); e.title = nom;
      tous.add(new ml.Marker({ element: e, anchor: 'center' }).setLngLat([lng, lat]).addTo(m)); return { el: e, haut: on => { e.style.zIndex = on ? '5' : ''; } };
    },
    vider: () => { tous.forEach(x => x.remove()); tous.clear(); },
    cercle(lat, lng, r) {
      const pts = Array.from({ length: 65 }, (_, i) => { const a = i / 32 * Math.PI; return [lng + r / (111320 * Math.cos(lat * Math.PI / 180)) * Math.cos(a), lat + r / 110540 * Math.sin(a)]; });
      m.addSource('zone', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [pts] } } });
      m.addLayer({ id: 'zone-fond', type: 'fill', source: 'zone', paint: { 'fill-color': '#1b6b4a', 'fill-opacity': 0.2 } });
      m.addLayer({ id: 'zone-bord', type: 'line', source: 'zone', paint: { 'line-color': '#1b6b4a', 'line-width': 2 } });
    },
    taille: () => m.resize(),
    surDeplacement: f => { deplace = f; }, surClic: f => m.on('click', f),
    etat: () => { const c = m.getCenter(); return { centre: [c.lat, c.lng], zoom: m.getZoom() + 1 }; },
    detruire: () => m.remove(),
    setView: (ll, z) => m.jumpTo({ center: [ll[1], ll[0]], zoom: z - 1 }), getCenter: () => m.getCenter(), inclinaison: () => m.getPitch() };
}
// bouton 2D | 3D posé sur la carte ; absent sans WebGL
const choix3d = id => carte3dPossible() ? `<div class="vue-3d" role="group" aria-label="Type de carte" id="${id}"><button type="button" data-moteur="2d" aria-pressed="${!prefere3d()}">2D</button><button type="button" data-moteur="3d" aria-pressed="${prefere3d()}">3D</button></div>` : '';
const marquerChoix = (id, troisD) => document.querySelectorAll(`#${id} [data-moteur]`).forEach(b => b.setAttribute('aria-pressed', String((b.dataset.moteur === '3d') === troisD)));

// ---------------------------------------------------------------- carte de la recherche
async function preparerCarte(depuis) {
  if (!RCH || RCH.carte || RCH.prepare) return;
  const el = $('#carteRech'); if (!el || !el.offsetWidth) return;   // carte cachée (téléphone, vue « Liste ») : créée au premier affichage
  RCH.prepare = true;
  try {
    const c = CENTRES[RCH.terr] || CENTRES.Martinique;
    const carte = await creerCarte(el, { centre: depuis?.centre || [c[0], c[1]], zoom: depuis?.zoom || c[2], troisD: prefere3d(), molette: true });
    if (!RCH || !document.body.contains(el)) return carte.detruire();
    RCH.carte = carte; $('#carteAttente')?.remove();
    carte.surDeplacement(() => { if (!RCH) return; $('#zoneBtn').hidden = false; if (RCH.zoomPose !== null && Math.abs(carte.etat().zoom - RCH.zoomPose) >= 0.5) majCarte(false); });   // le zoom change : les prix se regroupent ou se séparent
    carte.surClic(fermerApercu);
    window.__carteKaz = carte;   // tests
    marquerChoix('choix3d', carte.troisD);
    majCarte(!depuis);
  } catch (e) { const a = $('#carteAttente'); if (a) a.textContent = 'Carte indisponible pour le moment : la liste reste à jour.'; }
  finally { if (RCH) RCH.prepare = false; }
}
// 2D ↔ 3D sans perdre l'endroit regardé
async function changerMoteur(troisD) {
  if (!RCH?.carte || RCH.carte.troisD === troisD || RCH.prepare) return;
  prefere3d(troisD);
  const etat = RCH.carte.etat(); fermerApercu(); RCH.carte.detruire(); RCH.carte = null; RCH.marqueurs = new Map();
  const neuf = document.createElement('div'); neuf.id = 'carteRech'; $('#carteRech').replaceWith(neuf);
  await preparerCarte(etat);
}
function ajusterCarte() {
  if (!RCH?.carte) return;
  const pts = RCH.res.filter(l => l.pos).map(l => [l.pos.lat, l.pos.lng]);
  if (pts.length) RCH.carte.ajuster(pts); else { const c = CENTRES[RCH.terr] || CENTRES.Martinique; RCH.carte.vue(c[0], c[1], c[2]); }
}
const prixCourt = n => Math.round(Number(n)).toLocaleString('fr-FR') + ' €';
// étiquette sur la carte : « 385 k€ » ou « 1,2 M€ » pour une vente, le prix entier sinon
const prixMarq = (n, r) => !enVente(r) || n < 10000 ? prixCourt(n) : n >= 1e6 ? (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' M€' : Math.round(n / 1000).toLocaleString('fr-FR') + ' k€';
// un point par emplacement (plusieurs logements au même endroit = « dès … » et leur nombre) ; à petit zoom, les points qui se chevauchent (moins de ~64 px) forment une pastille avec leur nombre
function majCarte(ajuster) {
  if (!RCH?.carte) return;
  if (ajuster && !RCH.r.zone) ajusterCarte();   // d'abord le cadrage : le regroupement dépend du zoom
  RCH.carte.vider(); RCH.marqueurs = new Map();
  const r = RCH.r, z = RCH.carte.etat().zoom, unite = enVente(r) ? '' : r.formule === 'location' ? ' par mois' : ' la nuit'; RCH.zoomPose = z;
  const groupes = new Map();
  RCH.res.forEach(l => { if (!l.pos) return; const k = l.pos.lat.toFixed(4) + ',' + l.pos.lng.toFixed(4); if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(l); });
  const pas = z >= 16 ? 0 : 64 / 256 * 360 / 2 ** z, cases = new Map();
  for (const ls of groupes.values()) {
    const k = pas ? Math.floor(ls[0].pos.lng / pas) + ',' + Math.floor(ls[0].pos.lat / pas) : ls[0].id;
    if (!cases.has(k)) cases.set(k, []); cases.get(k).push(ls);
  }
  const brancher = (h, ids) => {
    const e = h.el; e.dataset.ids = ids.join(',');
    e.addEventListener('mouseover', () => allumer(ids)); e.addEventListener('mouseout', () => allumer([]));
    ids.forEach(x => RCH.marqueurs.set(x, h));
  };
  for (const lots of cases.values()) {
    if (lots.length > 1) {   // pastille de regroupement : un toucher cadre la carte sur ces annonces
      const tous = lots.flat(), ids = tous.map(x => x.id), pts = tous.map(x => [x.pos.lat, x.pos.lng]);
      const lat = pts.reduce((a, p) => a + p[0], 0) / pts.length, lng = pts.reduce((a, p) => a + p[1], 0) / pts.length, min = Math.min(...tous.map(x => prixDe(x, r)));
      const h = RCH.carte.marqueur(lat, lng, `<span class="pm pm-c">${tous.length}</span>`, `${tous.length} annonces ${lots.length > 1 ? 'dans ce secteur' : ''}, dès ${eur(min)}${unite} : zoomer`), e = h.el;
      const zoomer = () => { RCH.carte.ajuster(pts, 17); fermerApercu(); setTimeout(() => { if (RCH?.carte) majCarte(false); }, 520); };
      e.addEventListener('click', ev => { ev.stopPropagation(); zoomer(); });
      e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); zoomer(); } });
      brancher(h, ids); continue;
    }
    const ls = lots[0], min = Math.min(...ls.map(x => prixDe(x, r))), approx = ls.every(x => x.pos.approx), ids = ls.map(x => x.id);
    const texte = ls.length > 1 ? `dès ${prixMarq(min, r)} <i>${ls.length}</i>` : prixMarq(min, r);
    const nom = ls.length > 1 ? `${ls.length} annonces ${aLieu(ls[0].commune)}, dès ${eur(min)}${unite}` : `${ls[0].titre}, ${eur(min)}${unite}${approx ? ', position approximative' : ''}`;
    const h = RCH.carte.marqueur(ls[0].pos.lat, ls[0].pos.lng, `<span class="pm${approx ? ' approx' : ''}${ls[0].demo ? ' demo' : ''}">${texte}</span>`, nom), e = h.el;
    e.addEventListener('click', ev => { ev.stopPropagation(); selectionner(ids, true); });
    e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); selectionner(ids, true); } });
    brancher(h, ids);
  }
}
// une carte de la liste et son prix sur la carte s'éclairent ensemble (survol, focus clavier, sélection)
function surligner(id) {
  if (!RCH) return;
  const etat = x => RCH.allumes.has(x) || RCH.sel.includes(x);
  document.querySelector(`.res[data-id="${id}"]`)?.classList.toggle('actif', etat(id));
  const h = RCH.marqueurs.get(id), el = h?.el; if (!el) return;
  const on = (el.dataset.ids || id).split(',').some(etat);
  el.querySelector('.pm')?.classList.toggle('actif', on); h.haut(on);
}
function allumer(ids) {
  if (!RCH) return;
  const avant = [...RCH.allumes]; if (avant.join() === ids.join()) return;
  RCH.allumes = new Set(ids); [...avant, ...ids].forEach(surligner);
}
function selectionner(ids, depuisCarte) {
  const avant = RCH.sel; RCH.sel = ids; [...avant, ...ids].forEach(surligner);
  const ls = ids.map(id => RCH.res.find(x => x.id === id)).filter(Boolean); if (!ls.length) return;
  const ap = $('#apercu');
  const r = RCH.r, loc = enLocation(r);
  ap.innerHTML = `${ls.length > 1 ? `<div class="ap-tete">${ls.length} annonces ${esc(aLieu(ls[0].commune))}</div>` : ''}<div class="${ls.length > 1 ? 'ap-liste' : ''}">${ls.map(l => `<a class="ap-l" href="${l.demo ? '#/recherche' : `#/logement/${l.id}${loc ? '' : qsDates(r)}`}"${l.demo ? ' data-demo' : ''}>
      ${l.photos?.[0] ? `<img src="${esc(photo(l.photos[0]))}" alt="">` : '<span class="ap-vide"></span>'}<span class="ap-c"><b>${esc(l.titre)}</b><span>${esc(TYPES[l.type] || '')} · ${loc ? (l.type === 'terrain' ? `${l.terrain_m2} m²` : `${piecesDe(l)} p.${surfaceDe(l) ? ` · ${surfaceDe(l)} m²` : ''}`) : `${l.voyageurs} voy. · ${l.chambres} ch.`}${l.demo ? ' · exemple' : ''}</span>
      <span class="p">${prixHtml(l, r)}</span>${l.pos?.approx ? '<span>Position approximative</span>' : ''}</span></a>`).join('')}</div>
    <button type="button" class="ap-fermer" id="apFermer" aria-label="Fermer l’aperçu">${ico('fermer')}</button>`;
  ap.hidden = false;
  $('#apFermer').addEventListener('click', fermerApercu);
  if (depuisCarte && matchMedia('(min-width: 1024px)').matches) document.querySelector(`.res[data-id="${ids[0]}"]`)?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function fermerApercu() { if (!RCH) return; const s = RCH.sel; RCH.sel = []; s.forEach(surligner); const ap = $('#apercu'); if (ap) { ap.hidden = true; ap.innerHTML = ''; } }

// ---------------------------------------------------------------- changer les critères (sans recharger la page ni ajouter d'étape à l'historique)
function appliquer(o = {}) {
  if (!RCH) return;
  history.replaceState(history.state, '', adresseRecherche(RCH.r));
  pageEnCours = location.hash;
  RCH.page = PAR_PAGE; fermerApercu(); barreRapide(); rendreListe(); majCarte(!o.garderVue); mesurerBarre();
  if (o.dePanneau) majCompteur(); else majPanneau();
}
// les champs du haut (lieu, dates, voyageurs) reprennent les critères après un « retirer » ou un « tout effacer »
function syncForm() {
  const f = $('#fRech'), r = RCH.r; if (!f) return;
  f.territoire.value = r.territoire || RCH.terr; f.commune.value = r.commune; f.arrivee.value = r.arrivee; f.depart.value = r.depart; f.voyageurs.value = r.voyageurs || '';
  if (RCH.d && !(r.arrivee && r.depart)) RCH.d.libres = null;
  majBarreHaut();
}
function retirerPastille(i) {
  const p = pastilles(RCH.r)[i]; if (!p) return;
  p.off(RCH.r); syncForm(); appliquer({ garderVue: true });
}
function toutEffacer() {
  Object.assign(RCH.r, filtresVides(), { commune: '', arrivee: '', depart: '', voyageurs: null, zone: null, favoris: false });
  RCH.compris = null; const champ = $('#intelQ'); if (champ) champ.value = '';
  syncForm(); appliquer();
}
// bouton du téléphone : « Carte · 7 » ou « Liste · 7 »
function libelleBascule() {
  const b = $('#bascule'); if (!b || !RCH) return;
  const carte = RCH.r.vue === 'carte', n = RCH.d ? RCH.res.length : null, nb = n === null ? '' : ` · ${n}`;
  b.innerHTML = `${ico(carte ? 'liste' : 'carte')} ${carte ? 'Liste' : 'Carte'}${nb}`;
  b.setAttribute('aria-label', carte ? 'Voir la liste des logements' : 'Voir les logements sur la carte');
}
function basculerVue(v) {
  RCH.r.vue = v; document.body.classList.toggle('vue-carte', v === 'carte');
  history.replaceState(history.state, '', adresseRecherche(RCH.r)); pageEnCours = location.hash;
  libelleBascule();
  if (v === 'carte') { if (!RCH.carte) preparerCarte(); else { RCH.carte.taille(); if (!RCH.r.zone) ajusterCarte(); } }
  else { fermerApercu(); window.scrollTo(0, 0); }
}
function brancherPage() {
  const f = $('#fRech'), r = RCH.r;
  brancherVilles(f.territoire, 'villesR');
  brancherFiltres(); placerFiltres();
  basculerVue(r.vue);
  let minuterie = null;
  const lireForm = () => {
    const d = Object.fromEntries(new FormData(f));
    if (d.arrivee && d.depart && d.depart <= d.arrivee) { toast('Le départ doit être après l’arrivée.', true); return false; }
    const lieuChange = d.territoire !== (r.territoire || RCH.terr) || d.commune.trim() !== r.commune;
    Object.assign(r, { territoire: d.territoire || '', commune: d.commune.trim().slice(0, 60), arrivee: d.arrivee, depart: d.depart, voyageurs: Number(d.voyageurs) > 0 ? Math.min(40, Math.round(Number(d.voyageurs))) : null });
    if (lieuChange) r.zone = null;
    if (d.depart) f.depart.min = d.arrivee ? plus(d.arrivee, 1) : auj();
    return true;
  };
  const relancer = async () => {
    if (!lireForm()) return;
    if (RCH?.d) await KazIntel.rafraichirLibres();
    if (RCH) appliquer();
  };
  f.addEventListener('change', relancer);
  f.commune.addEventListener('input', () => { clearTimeout(minuterie); minuterie = setTimeout(relancer, 450); });
  f.addEventListener('submit', e => { e.preventDefault(); relancer(); });
  $('#resume').addEventListener('click', () => { const o = document.querySelector('.rech').classList.toggle('rech-ouvert'); $('#resume').setAttribute('aria-expanded', String(o)); mesurerBarre(); if (o) f.territoire.focus(); });
  $('#bascule').addEventListener('click', () => basculerVue(RCH.r.vue === 'carte' ? 'liste' : 'carte'));
  document.querySelector('.rech-carte').addEventListener('click', e => {
    const m = e.target.closest('[data-moteur]'); if (m) return changerMoteur(m.dataset.moteur === '3d');
    if (e.target.closest('#recentrer')) { $('#zoneBtn').hidden = true; ajusterCarte(); }
  });
  $('#zoneBtn').addEventListener('click', () => {
    r.zone = RCH.carte.bornes(); r.commune = ''; f.commune.value = '';
    $('#zoneBtn').hidden = true; appliquer({ garderVue: true });
  });
  // barre rapide : équipements, types, zone, favoris, filtres
  $('#rechL2').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'ouvrirFiltres') return ouvrirFiltres();
    if (b.id === 'effZone') { r.zone = null; return appliquer(); }
    if (b.id === 'effFav') { r.favoris = false; return appliquer(); }
    if (b.dataset.formule !== undefined) { if (r.formule !== b.dataset.formule) Object.assign(r, { formule: b.dataset.formule, pmin: null, pmax: null, annul: [], meuble: '', dpe: '', dispo: '', duree: null, types: r.types.filter(t => TYPES_MODE[b.dataset.formule].includes(t)) }); return appliquer({ garderVue: true }); }
    if (b.dataset.meuble) { r.meuble = r.meuble === b.dataset.meuble ? '' : b.dataset.meuble; return appliquer({ garderVue: true }); }
    if (b.dataset.annul) { r.annul = r.annul.includes(b.dataset.annul) ? r.annul.filter(x => x !== b.dataset.annul) : [...r.annul, b.dataset.annul]; return appliquer({ garderVue: true }); }
    if (b.dataset.eq) r.eq = r.eq.includes(b.dataset.eq) ? r.eq.filter(x => x !== b.dataset.eq) : [...r.eq, b.dataset.eq];
    appliquer(); $(`#rechL2 [data-eq="${b.dataset.eq}"]`)?.focus();
  });
  // champs du haut : commune, prix, pièces, surface, type
  $('#bhChamps').addEventListener('change', e => {
    const t = e.target, v = t.value, n = x => Number(x) > 0 ? Math.round(Number(x)) : null;
    if (t.id === 'fCommune') { r.commune = v; r.zone = null; f.commune.value = v; return appliquer(); }
    if (t.id === 'fPmin' || t.id === 'fPmax') { r.pmin = n($('#fPmin').value); r.pmax = n($('#fPmax').value); if (r.pmin && r.pmax && r.pmin > r.pmax) [r.pmin, r.pmax] = [r.pmax, r.pmin]; }
    else if (t.id === 'fPieces') r.pieces = n(v);
    else if (t.id === 'fSurf') r.surf = n(v);
    else if (t.id === 'fType') r.types = v ? [v] : [];
    else return;
    appliquer({ garderVue: true });
  });
  // annonces d'exemple : elles montrent la recherche mais n'ouvrent pas de fiche
  document.querySelector('.rech').addEventListener('click', e => {
    if (!e.target.closest('a[data-demo], .res[data-demo]') || e.target.closest('button')) return;
    e.preventDefault(); toast('Annonce d’exemple : les vraies annonces de propriétaires arrivent bientôt. Pour publier la vôtre : rubrique « Propriétaires ».');
  });
  // liste : tri, territoires, plus de résultats, alertes, états vides ; survol et focus éclairent le prix sur la carte
  const liste = $('#rechListe');
  let tx = null;   // balayage horizontal sur la photo d'une annonce : photo suivante ou précédente
  liste.addEventListener('touchstart', e => { tx = e.target.closest('.res-ph') ? e.touches[0].clientX : null; }, { passive: true });
  liste.addEventListener('touchend', e => { const box = e.target.closest('.res-ph'); if (tx === null || !box) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 40) box.querySelector(`[data-ph="${dx < 0 ? 1 : -1}"]`)?.click(); }, { passive: true });
  liste.addEventListener('change', e => { if (e.target.id === 'triRech') { r.tri = e.target.value; appliquer({ garderVue: true }); $('#triRech')?.focus(); } });
  liste.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ph) { const box = b.closest('.res-ph'), l = JSON.parse(box.dataset.photos), i = (Number(box.dataset.i) + Number(b.dataset.ph) + l.length) % l.length;
      box.dataset.i = i; box.querySelector('img').src = l[i]; box.querySelector('.ph-n').textContent = `${i + 1}/${l.length}`; return; }
    if (b.dataset.off !== undefined) return retirerPastille(Number(b.dataset.off));
    if (b.id === 'toutEffacer') return toutEffacer();
    if (b.id === 'effVus') { vusEffacer(); return appliquer({ garderVue: true }); }
    if (b.dataset.terr) { r.territoire = b.dataset.terr; r.zone = null; r.commune = ''; f.commune.value = ''; return appliquer(); }
    if (b.id === 'plusRes') { const avant = RCH.page; RCH.page += PAR_PAGE; $('#resListe').insertAdjacentHTML('beforeend', RCH.res.slice(avant, RCH.page).map(x => carteResultat(x, 9)).join('')); if (RCH.page >= RCH.res.length) b.parentElement.remove(); else b.textContent = `Afficher ${Math.min(PAR_PAGE, RCH.res.length - RCH.page)} annonces de plus`; return; }
    if (b.hasAttribute('data-alerte')) return creerAlerte();
    if (b.hasAttribute('data-partager-rech')) return partagerRecherche();
    const a = b.dataset.act;
    if (a === 'filtres') Object.assign(r, filtresVides());
    else if (a === 'zone') r.zone = null;
    else if (a === 'dates') { r.arrivee = ''; r.depart = ''; f.arrivee.value = ''; f.depart.value = ''; if (RCH.d) RCH.d.libres = null; }
    else if (a === 'commune') { r.commune = ''; f.commune.value = ''; }
    else return;
    appliquer();
  });
  const survol = id => allumer(id ? [id] : []);
  liste.addEventListener('mouseover', e => survol(e.target.closest('.res')?.dataset.id || null));
  liste.addEventListener('mouseleave', () => survol(null));
  liste.addEventListener('focusin', e => survol(e.target.closest('.res')?.dataset.id || null));
}

// ---------------------------------------------------------------- filtres : feuille du bas sur téléphone, colonne à gauche sur grand écran
const COLONNE_FILTRES = '(min-width: 99999px)';   // 27/11 : plus de colonne à gauche, la barre du haut et « Plus de filtres » (fenêtre) la remplacent
const choixRadio = (nom, vals) => `<div class="choix">${vals.map(([v, t]) => `<label><input type="radio" name="${nom}" value="${v}"><span>${t}</span></label>`).join('')}</div>`;
const plusDe = max => [['', 'Indifférent'], ...Array.from({ length: max }, (_, i) => [String(i + 1), `${i + 1} ou plus`])];
function dialogueFiltres(r) {
  return `<dialog class="feuille feuille-filtres" id="dFiltres" aria-labelledby="tFiltres"><form method="dialog" id="fFiltres">
    <div class="feuille-tete"><h2 id="tFiltres" tabindex="-1" autofocus>Filtres</h2><button type="button" class="rond" id="fermerFiltres" aria-label="Fermer les filtres">${ico('fermer')}</button></div>
    <div class="feuille-corps">
      <fieldset class="groupe" id="grpFormule"><legend>Type d’annonce</legend><div class="choix">${[['vente', '🏠 Acheter'], ['location', '🔑 Louer'], ['', '🏝️ Location saisonnière']].map(([v, t]) => `<label data-mode="${v}"><input type="radio" name="formule" value="${v}"><span>${t}</span></label>`).join('')}</div></fieldset>
      <fieldset class="groupe"><legend>Où</legend><div class="budget"><label>Territoire<select name="territoire"><option value="partout">Tous</option>${NOMS_TERRITOIRES.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
        <label>Commune<input name="commune" list="villesF" placeholder="Toutes" autocomplete="off" maxlength="60"></label></div>${listeVilles('villesF', r.territoire || 'Martinique')}</fieldset>
      <fieldset class="groupe"><legend id="lgBudget">Budget par nuit</legend><div class="budget"><label>Minimum (€)<input type="number" name="pmin" min="1" max="50000000" step="1" inputmode="numeric" placeholder="Aucun"></label>
        <label>Maximum (€)<input type="number" name="pmax" min="1" max="50000000" step="1" inputmode="numeric" placeholder="Aucun"></label></div><p class="aide" id="totalSejour" aria-live="polite"></p></fieldset>
      <fieldset class="groupe" data-pour="sejour"><legend>Voyageurs</legend><label class="champ"><span class="sr">Nombre de voyageurs</span><input type="number" name="voyageurs" min="1" max="40" inputmode="numeric" placeholder="Indifférent"></label></fieldset>
      <fieldset class="groupe"><legend>Type de logement</legend><div class="choix">${Object.entries(TYPES).map(([k, t]) => `<label><input type="checkbox" name="types" value="${k}"><span>${esc(t)}</span></label>`).join('')}</div></fieldset>
      <fieldset class="groupe"><legend>Pièces</legend>${choixRadio('pieces', plusDe(6))}</fieldset>
      <fieldset class="groupe"><legend>Chambres</legend>${choixRadio('ch', plusDe(5))}</fieldset>
      <fieldset class="groupe" data-pour="sejour"><legend>Lits</legend>${choixRadio('lits', plusDe(6))}</fieldset>
      <fieldset class="groupe"><legend>Salles d’eau</legend>${choixRadio('sdb', plusDe(4))}</fieldset>
      <fieldset class="groupe"><legend>Équipements</legend><p class="aide">Les logements proposés ont tous les équipements choisis.</p>
        <div class="choix">${EQUIP.map(([k, i, t]) => `<label><input type="checkbox" name="eq" value="${k}"><span><span aria-hidden="true">${i}</span> ${esc(t)}</span></label>`).join('')}</div></fieldset>
      <fieldset class="groupe"><legend>Surface minimum</legend><label class="champ"><span class="sr">Surface minimum en mètres carrés</span><input type="number" name="surf" min="1" max="2000" inputmode="numeric" placeholder="Aucune (m²)"></label></fieldset>
      <div data-pour="location"><fieldset class="groupe"><legend>Meublé ou vide</legend>${choixRadio('meuble', [['', 'Indifférent'], ['oui', 'Meublé'], ['non', 'Vide']])}</fieldset>
        <fieldset class="groupe"><legend>Diagnostic énergétique (DPE)</legend><p class="aide">Cette classe ou mieux.</p>${choixRadio('dpe', [['', 'Indifférent'], ...CLASSES_DPE.map(c => [c, c])])}</fieldset>
        <fieldset class="groupe"><legend>Disponibilité et durée</legend><div class="budget"><label>Disponible au plus tard le<input type="date" name="dispo"></label>
          <label>Durée souhaitée (mois)<input type="number" name="duree" min="1" max="120" inputmode="numeric" placeholder="Indifférent"></label></div></fieldset></div>
      <fieldset class="groupe" data-pour="sejour" data-agence><legend>Annulation</legend><p class="aide">Choisie par l’hôte. Les annonces sans condition indiquée ne sont pas proposées si vous en choisissez une.</p>
        <div class="choix">${Object.entries(ANNULATION).map(([k, [t]]) => `<label><input type="checkbox" name="annul" value="${k}"><span>${esc(t)}</span></label>`).join('')}</div></fieldset>
      <fieldset class="groupe"><legend>Ordre des résultats</legend><label class="champ">Trier par<select name="tri">${opts(TRIS, r.tri)}</select></label>
        <p class="aide">Sans choix : les annonces les plus récentes d’abord. Aucun logement n’est mis en avant contre paiement.</p></fieldset>
    </div>
    <div class="feuille-pied"><button type="button" class="lien" id="effFiltres">Tout effacer</button><button type="submit" class="btn btn-p" id="voirRes">Voir les annonces</button></div></form></dialog>`;
}
const colonneFiltres = () => matchMedia(COLONNE_FILTRES).matches;
// remplit le panneau avec les critères, montre les rubriques de la formule choisie, met à jour le nombre
function majPanneau() {
  const f = $('#fFiltres'); if (!f || !RCH) return;
  const r = RCH.r, loc = enLocation(r);
  f.pmin.value = r.pmin || ''; f.pmax.value = r.pmax || ''; f.surf.value = r.surf || ''; f.voyageurs.value = r.voyageurs || '';
  f.dispo.value = r.dispo; f.duree.value = r.duree || ''; f.commune.value = r.commune; f.territoire.value = r.territoire || RCH.terr;
  f.tri.innerHTML = opts(trisDispo(RCH.d), r.tri); f.tri.value = r.tri;
  f.querySelectorAll('[name=types]').forEach(c => { c.checked = r.types.includes(c.value); });
  f.querySelectorAll('[name=eq]').forEach(c => { c.checked = r.eq.includes(c.value); });
  f.querySelectorAll('[name=annul]').forEach(c => { c.checked = r.annul.includes(c.value); });
  [['ch', r.ch], ['pieces', r.pieces], ['lits', r.lits], ['sdb', r.sdb], ['meuble', r.meuble], ['dpe', r.dpe], ['formule', r.formule]].forEach(([n, v]) => f.querySelectorAll(`[name=${n}]`).forEach(c => { c.checked = c.value === String(v || ''); }));
  f.querySelectorAll('[data-pour]').forEach(g => { g.hidden = (g.dataset.pour === 'sejour' && loc) || (g.dataset.pour === 'location' && r.formule !== 'location') || (g.hasAttribute('data-agence') && !RCH.d?.agence); });
  f.querySelectorAll('[data-mode]').forEach(x => { x.hidden = !modeDispo(x.dataset.mode, RCH.d || { liste: [0] }); });
  f.querySelector('[name=types][value=terrain]')?.closest('label')?.toggleAttribute('hidden', !enVente(r));
  $('#lgBudget').textContent = enVente(r) ? 'Prix de vente' : loc ? 'Loyer par mois' : 'Budget par nuit';
  majCompteur();
}
// « Voir 12 logements » en direct, et le total d'un séjour quand les dates sont choisies
function majCompteur() {
  const r = RCH?.r, b = $('#voirRes'); if (!b) return;
  const n = RCH.res.length;
  b.textContent = RCH.d ? `Voir ${n} annonce${s_(n)}` : 'Voir les annonces';
  KazIntel.marquerPanneau();
  const nn = !enLocation(r) && r.arrivee && r.depart ? nuits(r.arrivee, r.depart) : 0, t = $('#totalSejour');
  if (t) t.textContent = nn > 0 && (r.pmin || r.pmax) ? `Pour ${nn} nuit${s_(nn)} : ${r.pmin ? 'dès ' + eurCourt(r.pmin * nn) : ''}${r.pmin && r.pmax ? ', ' : ''}${r.pmax ? 'jusqu’à ' + eurCourt(r.pmax * nn) : ''} (ménage en plus).`
    : nn > 0 ? `Dates choisies : ${nn} nuit${s_(nn)}. Le total de chaque logement est affiché dans la liste.` : '';
}
// grand écran : le panneau reste ouvert à gauche ; téléphone et tablette : feuille qu'on ouvre avec « Filtres »
function placerFiltres() {
  const d = $('#dFiltres'); if (!d) return;
  if (colonneFiltres()) { if (d.open && d.matches(':modal')) d.close(); if (!d.open) d.show(); }
  else if (d.open) d.close();
}
function brancherFiltres() {
  const d = $('#dFiltres'), f = $('#fFiltres'), r = RCH.r, n = v => Number(v) > 0 ? Math.round(Number(v)) : null;
  const lire = () => {
    const g = new FormData(f), tc = f.territoire.value, cm = f.commune.value.trim().slice(0, 60), formule = g.get('formule') ?? r.formule, change = formule !== r.formule;
    if (change) Object.assign(r, { formule, pmin: null, pmax: null, annul: [], meuble: '', dpe: '', dispo: '', duree: null });   // un loyer, un prix de vente et un prix à la nuit ne se comparent pas   // un loyer n'est pas un prix à la nuit
    if (tc !== (r.territoire || RCH.terr) || cm !== r.commune) r.zone = null;
    Object.assign(r, { ...(tc !== (r.territoire || RCH.terr) ? { territoire: tc } : {}), commune: cm, tri: f.tri.value, types: g.getAll('types'), eq: g.getAll('eq'), ch: n(g.get('ch')), pieces: n(g.get('pieces')), lits: n(g.get('lits')), sdb: n(g.get('sdb')),
      surf: n(f.surf.value), voyageurs: n(f.voyageurs.value), ...(change ? {} : { pmin: n(f.pmin.value), pmax: n(f.pmax.value), annul: g.getAll('annul'), duree: n(f.duree.value),
        dpe: g.get('dpe') || '', meuble: g.get('meuble') || '', dispo: /^\d{4}-\d{2}-\d{2}$/.test(f.dispo.value) ? f.dispo.value : '' }) });
    if (r.pmin && r.pmax && r.pmin > r.pmax) [r.pmin, r.pmax] = [r.pmax, r.pmin];
    syncForm(); appliquer({ garderVue: true, dePanneau: !change });
  };
  let minuterie = null;
  f.addEventListener('change', lire);
  f.addEventListener('input', e => { if (e.target.matches('input[type=number], input[name=commune]')) { clearTimeout(minuterie); minuterie = setTimeout(lire, 450); } });
  f.addEventListener('submit', e => { e.preventDefault(); if (!colonneFiltres()) d.close(); });
  $('#effFiltres').addEventListener('click', () => { Object.assign(r, filtresVides()); appliquer(); });
  $('#fermerFiltres').addEventListener('click', () => d.close());
  d.addEventListener('click', e => { if (e.target === d && !colonneFiltres()) d.close(); });
  d.addEventListener('close', () => { if (!colonneFiltres()) { $('#ouvrirFiltres')?.focus(); if (!r.zone) ajusterCarte(); } });
  brancherVilles(f.territoire, 'villesF');
}
function ouvrirFiltres() {
  const d = $('#dFiltres'); majPanneau();
  if (colonneFiltres()) { if (!d.open) d.show(); $('#tFiltres').focus(); } else if (!d.open) d.showModal();
}

// partage : le lien contient tous les filtres (ils sont dans l'adresse) ; la feuille de partage du téléphone, sinon copie dans le presse-papiers
async function partagerRecherche() {
  const url = `${location.origin}${location.pathname}${adresseRecherche({ ...RCH.r, zone: null })}`, titre = `${RCH.res.length} annonce${s_(RCH.res.length)} sur Kaz An Nou`;
  try { if (navigator.share) await navigator.share({ title: titre, text: 'Ma recherche sur Kaz An Nou', url }); else { await navigator.clipboard.writeText(url); toast('Lien de la recherche copié : collez-le où vous voulez.'); } }
  catch (e) { /* partage annulé */ }
}
// ---------------------------------------------------------------- alertes de recherche (agence.sql) : nom et critères, notification dans le compte
const nomAlerte = (r, terr) => [enVente(r) ? 'Acheter' : r.formule === 'location' ? 'Louer' : '', r.types.length ? r.types.map(t => TYPES[t]).join(' ou ') : 'Logement', r.commune ? aLieu(r.commune) : PREPO[terr] || '', r.pmax ? `jusqu’à ${r.pmax} €` : '',
  r.voyageurs ? `${r.voyageurs} voyageur${s_(r.voyageurs)}` : ''].filter(Boolean).join(', ').slice(0, 80);
async function creerAlerte() {
  if (!exigeCompte() || !RCH) return;
  const r = RCH.r, terr = RCH.terr === 'partout' ? null : RCH.terr;
  try {
    const ligne = { nom: nomAlerte(r, RCH.terr), territoire: terr, commune: r.commune || null, types: r.types, prix_max: r.pmax || null,
      voyageurs: r.voyageurs || null, chambres: r.ch || null, equipements: r.eq };
    if (VENTE_DEPOT_ON) Object.assign(ligne, { formule: r.formule || 'sejour', surface_min: r.surf || null });   // vente.sql : alertes Acheter / Louer
    await q(sb.from('alertes_logement').insert(ligne));
    toast(`Alerte créée${r.zone ? ' (la zone de la carte n’est pas gardée)' : ''} : nous vous prévenons dans votre espace dès qu’une annonce correspond.`);
    document.querySelectorAll('[data-alerte]').forEach(b => { b.disabled = true; b.innerHTML = `${ico('check')} Alerte créée`; });
  } catch (e) { toast(erreur(e), true); }
}
const resumeAlerte = a => [a.formule === 'vente' ? 'Acheter' : a.formule === 'location' ? 'Louer' : '', a.territoire || 'Tous les territoires', a.commune,
  a.types.length ? a.types.map(t => TYPES[t] || t).join(', ') : '', a.prix_max ? `jusqu’à ${eur(a.prix_max)} ${a.formule === 'vente' ? 'à l’achat' : a.formule === 'location' ? '/ mois' : 'la nuit'}` : '',
  a.surface_min ? `${a.surface_min} m² ou plus` : '', a.voyageurs ? `${a.voyageurs} voyageur${s_(a.voyageurs)}` : '', a.chambres ? `${a.chambres} chambre${s_(a.chambres)} ou plus` : '',
  a.equipements.map(e => EQUIP.find(x => x[0] === e)?.[2] || e).join(', ')].filter(Boolean).join(' · ');
const lienAlerte = a => {
  const p = new URLSearchParams(); if (a.territoire) p.set('territoire', a.territoire); if (a.commune) p.set('commune', a.commune);
  if (a.types.length) p.set('types', a.types.join(',')); if (a.prix_max) p.set('pmax', Math.round(a.prix_max));
  if (a.formule === 'location' || a.formule === 'vente') p.set('formule', a.formule); if (a.surface_min) p.set('surf', Math.round(a.surface_min));
  if (a.voyageurs) p.set('voyageurs', a.voyageurs); if (a.chambres) p.set('ch', a.chambres);
  if (a.equipements.length) p.set('eq', a.equipements.join(',')); p.set('alerte', a.id); return '#/recherche?' + p;
};
async function ongletAlertes(c) {
  if (!(await agenceInstallee())) { c.innerHTML = '<h1>Mes alertes</h1><div class="vide-etat"><div class="ico">🔔</div><h3>Les alertes arrivent très bientôt</h3></div>'; return; }
  const a = await q(sb.from('alertes_logement').select('*').order('created_at', { ascending: false }));
  const nouv = await Promise.all(a.map(x => x.active ? q(sb.rpc('logements_alerte', { aid: x.id, depuis: x.vu_le })).then(l => l.length, () => 0) : 0));
  c.innerHTML = `<div class="titre-s"><h1>Mes alertes</h1><a class="btn btn-s" href="#/recherche">${ico('plus')} Nouvelle recherche</a></div>
    <p class="muted">Quand un logement qui répond à une alerte est publié, une notification arrive dans votre espace (Notifications). 10 alertes au plus.</p>
    ${a.length ? a.map((x, i) => `<div class="alerte-l"><div><b>${esc(x.nom)}</b> ${x.active ? (nouv[i] ? `<span class="tag ok">${nouv[i]} nouveauté${s_(nouv[i])}</span>` : '') : '<span class="tag gris">En pause</span>'}
        <div class="muted petit">${esc(resumeAlerte(x))}</div></div>
      <div class="actions"><a class="btn btn-s btn-p" href="${lienAlerte(x)}">Voir les logements</a><button type="button" class="btn btn-s" data-pause="${x.id}" data-actif="${x.active}">${x.active ? 'Mettre en pause' : 'Réactiver'}</button>
        <button type="button" class="btn btn-s btn-ko" data-suppr-alerte="${x.id}" aria-label="Supprimer l’alerte ${esc(x.nom)}">Supprimer</button></div></div>`).join('')
      : `<div class="vide-etat"><div class="ico">🔔</div><h3>Pas encore d’alerte</h3><p class="muted">Faites une recherche, puis touchez « Créer une alerte » : nous vous prévenons dès qu’un logement correspond.</p><a class="btn btn-p" href="#/recherche">Chercher un logement</a></div>`}`;
  c.onclick = async e => {
    const p = e.target.closest('[data-pause]'), s = e.target.closest('[data-suppr-alerte]');
    try {
      if (p) await q(sb.from('alertes_logement').update({ active: p.dataset.actif !== 'true' }).eq('id', p.dataset.pause));
      else if (s) { if (!confirm('Supprimer cette alerte ?')) return; await q(sb.from('alertes_logement').delete().eq('id', s.dataset.supprAlerte)); }
      else return;
      toast('C’est fait.'); ongletAlertes(c);
    } catch (err) { toast(erreur(err), true); }
  };
}
// notifications de Kaz An Nou (alertes) et demandes faites à l'équipe (estimation, accompagnement)
async function ongletNotifs(c) {
  const [n, a] = await Promise.all([
    q(sb.from('notifs').select('*').ilike('lien', 'https://immo.ilo-tech.com/%').order('created_at', { ascending: false }).limit(50)).catch(() => []),
    q(sb.from('assistance').select('id, sujet, message, statut, reponse, created_at, repondu_at').eq('appli', 'kaz').order('created_at', { ascending: false }).limit(20)).catch(() => [])]);
  const local = l => String(l || '').replace(/^https:\/\/immo\.ilo-tech\.com\/(#\/)?/, '#/');
  c.innerHTML = `<h1>Notifications</h1>
    ${n.length ? n.map(x => `<a class="notif-l ${x.lu ? 'lue' : ''}" href="${esc(local(x.lien))}"><span class="pt" aria-hidden="true"></span><span><span>${esc(x.texte)}</span><br><small class="muted">${new Date(x.created_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${x.lu ? '' : ' · nouvelle'}</small></span></a>`).join('')
      : '<div class="vide-etat"><div class="ico">🔔</div><h3>Aucune notification</h3><p class="muted">Les nouveaux logements de vos alertes arriveront ici.</p></div>'}
    ${a.length ? `<h2 style="margin-top:26px">Vos demandes à l’équipe</h2>${a.map(x => `<div class="encadre" style="margin-bottom:10px"><div class="muted petit">${jourLong(x.created_at.slice(0, 10))} · ${x.statut === 'ouverte' ? 'en attente de réponse' : 'répondu'}</div>
      <p style="white-space:pre-line;margin:6px 0">${esc(x.message)}</p>${x.reponse ? `<p style="margin:0"><b>Réponse :</b> ${esc(x.reponse)}</p>` : ''}</div>`).join('')}` : ''}`;
  const nonLues = n.filter(x => !x.lu).map(x => x.id);
  if (nonLues.length) { await sb.from('notifs').update({ lu: true }).in('id', nonLues); compteurs.notifs = 0; nav(); }
}

// ---------------------------------------------------------------- comparateur (jusqu'à 4 logements côte à côte)
let compNuits = 7, compDiff = false;   // réglages du comparateur (nombre de nuits du total, « différences seulement »)
async function pageComparer() {
  const partage = String(param().ids || '').split(',').filter(x => /^[0-9a-f-]{36}$/.test(x)).slice(0, 4);   // lien partagé : #/comparer?ids=…
  const ids = partage.length ? partage : compares();
  if (/^\d+$/.test(param().n || '')) compNuits = Math.max(1, Math.min(60, Number(param().n)));
  if (!ids.length) return vue(`<div class="wrap" style="padding-top:24px"><h1>Comparateur</h1><div class="vide-etat"><div class="ico">⚖️</div><h3>Rien à comparer pour l’instant</h3>
    <p class="muted">Touchez « Comparer » sur 2 à 4 logements (dans la recherche, vos favoris ou une annonce) pour les voir côte à côte.</p>
    <div class="actions"><a class="btn btn-p" href="#/recherche">Chercher des logements</a><a class="btn" href="#/compte/favoris">Mes favoris</a></div></div></div>`);
  vue('<div class="wrap" style="padding-top:24px" aria-busy="true"><i class="sq sq-t"></i><i class="sq" style="height:360px"></i></div>');
  try {
    const avecPoint = await agenceInstallee();
    const l = await q(sb.from('logements').select('*').in('id', ids).eq('statut', 'publie')), n = await notesDe(l.map(x => x.id));
    const ls = ids.map(id => l.find(x => x.id === id)).filter(Boolean);
    const sejour = x => !locSeule(x) && Number(x.prix_nuit) > 0, loyer = x => Number(x.loyer_mois) > 0 && locEstLocation(x);
    const total = x => Number(x.prix_nuit) * compNuits + Number(x.menage || 0);
    const tot = ls.filter(sejour), lyr = ls.filter(loyer), min = (f, a) => Math.min(...a.map(f)), max = (f, a) => Math.max(...a.map(f));
    const mieux = (x, f, sens, a = ls) => a.length > 1 && f(x) === (sens < 0 ? min(f, a) : max(f, a)) ? ' class="mieux"' : '';
    const aero = x => { const a = AEROPORTS[x.territoire], p = positionDe(x); return a && p ? Math.round(distanceKm(p, { lat: a[1], lng: a[2] })) : null; };
    const surf = x => x.surface_m2 ? `${String(x.surface_m2).replace('.', ',').replace(/,0$/, '')} m²` : '—';
    const lignes = [
      ['Photo', x => x.photos?.[0] ? `<img src="${esc(photo(x.photos[0]))}" alt="" width="220" height="165" loading="lazy">` : '—', 1],
      ['Logement', x => `<a href="#/logement/${x.id}"><b>${esc(x.titre)}</b></a><br><span class="muted petit">${esc(TYPES[x.type] || '')}</span>`, 1],
      ['Lieu', x => lieu(x)],
      ...(tot.length ? [['Prix par nuit', x => sejour(x) ? `<span${mieux(x, y => Number(y.prix_nuit), -1, tot)}>${eur(x.prix_nuit)}</span>` : '—'],
        ['Ménage', x => sejour(x) ? (Number(x.menage) > 0 ? eur(x.menage) : 'Compris') : '—'],
        [`Total pour ${compNuits} nuit${s_(compNuits)}`, x => sejour(x) ? `<span class="loc-total${mieux(x, total, -1, tot) ? ' mieux' : ''}">${eur(total(x))}</span><br><span class="muted petit">ménage compris${x.min_nuits > compNuits ? `, mais minimum ${x.min_nuits} nuits` : ''}</span>` : '—'],
        ['Séjour minimum', x => sejour(x) ? `${x.min_nuits} nuit${s_(x.min_nuits)}` : '—']] : []),
      ...(lyr.length ? [['Loyer par mois', x => loyer(x) ? `<span${mieux(x, y => Number(y.loyer_mois), -1, lyr)}>${eur(x.loyer_mois)}</span>` : '—'],
        ['Charges', x => loyer(x) ? (Number(x.charges_mois) > 0 ? `+ ${eur(x.charges_mois)}` : 'Comprises') : '—'],
        ['Surface', x => loyer(x) ? `<span${mieux(x, y => Number(y.surface_m2) || 0, 1, lyr)}>${surf(x)}</span>` : '—'],
        ['DPE', x => loyer(x) && x.dpe ? locPastille('DPE', x.dpe) : '—'], ['Meublé', x => loyer(x) && x.meuble !== null && x.meuble !== undefined ? (x.meuble ? 'Meublé' : 'Vide') : '—'],
        ['Disponible', x => loyer(x) ? locDispo(x) : '—']] : []),
      ...(tot.length ? [['Voyageurs', x => sejour(x) ? `<span${mieux(x, y => y.voyageurs, 1, tot)}>${x.voyageurs}</span>` : '—']] : []),
      ['Chambres · lits', x => `<span${mieux(x, y => y.chambres, 1)}>${x.chambres}</span> · ${x.lits}`], ['Salles d’eau', x => x.sdb],
      ['Note', x => n[x.id] ? `★ ${noteFr(n[x.id].moyenne)} (${n[x.id].nombre} avis)` : 'Pas encore d’avis'],
      ['Aéroport', x => aero(x) !== null ? `${aero(x)} km à vol d’oiseau` : '—'],
      ...(avecPoint ? [['Annulation', x => sejour(x) ? (x.annulation ? ANNULATION[x.annulation][0] : 'À convenir') : '—'], ['N° d’enregistrement', x => x.numero_enregistrement ? esc(x.numero_enregistrement) : '—']] : []),
      ...EQUIP.filter(e => ls.some(x => (x.equipements || []).includes(e[0]))).map(e => [`${e[1]} ${esc(e[2])}`, x => (x.equipements || []).includes(e[0]) ? '✓ Oui' : '<span class="muted">—</span>']),
      ...(partage.length ? [] : [['', x => `<button type="button" class="btn btn-s" data-retirer="${x.id}">Retirer</button>`, 1]])];
    const cellules = lignes.map(([t, f, fixe]) => ({ t, cases: ls.map(x => f(x)), fixe }));
    const lien = `${location.origin}${location.pathname}#/comparer?ids=${ls.map(x => x.id).join(',')}${tot.length ? '&n=' + compNuits : ''}`;
    vue(`<div class="wrap" style="padding:24px 0 40px"><div class="titre-s"><h1>Comparateur</h1><a class="btn btn-s" href="#/recherche">${ico('plus')} Ajouter des logements</a></div>
      <p class="muted">${ls.length} logement${s_(ls.length)} côte à côte. En vert : le meilleur de chaque ligne (prix le plus bas, le plus de voyageurs ou de chambres, la plus grande surface).${ls.length < ids.length ? ' Un logement retiré de la location n’apparaît plus.' : ''}${partage.length ? ' Comparaison partagée par lien.' : ''}</p>
      <div class="comp-outils">${tot.length ? `<label>Total pour <input type="number" id="compN" min="1" max="60" value="${compNuits}" inputmode="numeric" style="width:64px;min-height:40px;border:1px solid var(--ligne2);border-radius:10px;padding:0 8px;font-size:16px"> nuits</label>` : ''}
        <label><input type="checkbox" id="compDiff" ${compDiff ? 'checked' : ''}> Montrer seulement ce qui diffère</label>
        <button type="button" class="btn btn-s" id="compPartage">${ico('partage')} Partager la comparaison</button></div>
      <div class="tableau-defile ${compDiff ? 'diff-seule' : ''}" id="compTab"><table class="comp"><caption class="sr">Comparaison des logements</caption><tbody>
        ${cellules.map(c => `<tr class="${!c.fixe && c.cases.every(x => x === c.cases[0]) && ls.length > 1 ? 'meme' : ''}"><th scope="row">${c.t}</th>${c.cases.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`);
    $('#app').onclick = e => {
      const b = e.target.closest('[data-retirer]'); if (b) { basculerComparer(b.dataset.retirer); pageComparer(); return; }
      if (e.target.closest('#compPartage')) { (navigator.share ? navigator.share({ title: 'Comparaison de logements', url: lien }) : navigator.clipboard.writeText(lien).then(() => toast('Lien de la comparaison copié.'))).catch(() => {}); }
    };
    $('#app').onchange = e => {
      if (e.target.id === 'compN') { compNuits = Math.max(1, Math.min(60, Math.round(Number(e.target.value)) || 7)); pageComparer(); }
      if (e.target.id === 'compDiff') { compDiff = e.target.checked; $('#compTab')?.classList.toggle('diff-seule', compDiff); }
    };
    surDepart(() => { $('#app').onclick = null; $('#app').onchange = null; });
  } catch (e) { vue(`<div class="wrap" style="padding-top:24px">${erreurEtat(e)}</div>`); }
}
