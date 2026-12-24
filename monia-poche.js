/* MONIA Poche — fichier construit par tools/build-poche.mjs. Ne pas modifier ici : modifier poche/app.js ou src/core/. */
/* ---- src/core/util.js ---- */
/* FORTOO — utilitaires purs (sans accès au DOM ni au stockage).
   Chargé en premier. Tout le code FORTOO vit dans l'espace de noms globalThis.FORTOO. */
(function (F) {
  'use strict';

  F.APP = 'MONIA Poste de pilotage';
  F.VERSION = '0.40.0';
  F.VERSION_CODE = 59;          // à augmenter à chaque livraison
  F.SCHEMA = 1;                // version du schéma de données local
  F.BUILD_DATE = '2026-12-13';

  const U = (F.util = {});

  U.uid = function (prefixe) {
    let core;
    try {
      core = globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 20);
    } catch (e) {
      core = (Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).slice(0, 20);
    }
    return (prefixe || 'id') + '_' + core;
  };

  U.maintenant = function () { return new Date().toISOString(); };

  U.fuseau = function () {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'inconnu'; } catch (e) { return 'inconnu'; }
  };

  /* Normalisation française : minuscules, sans accents, apostrophes droites, espaces simples. */
  U.norm = function (s) {
    return String(s == null ? '' : s)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[‘’ʼ`´]/g, "'")
      .replace(/[  ]/g, ' ')
      .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
      .replace(/\s+/g, ' ')
      .trim();
  };

  U.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  /* Empreinte non cryptographique (FNV-1a 32 bits) pour repérer les doublons. */
  U.empreinte = function (s) {
    let h = 0x811c9dc5;
    const t = String(s);
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  };

  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  U.dateCourte = function (iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.getDate() + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear();
  };

  U.heure = function (iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return String(d.getHours()).padStart(2, '0') + ' h ' + String(d.getMinutes()).padStart(2, '0');
  };

  /* MONIA V0.13 : repères de dates pour l'IA locale (elle s'est trompée de jour en calculant « lundi prochain »).
     Renvoie « demain lundi 14 décembre ; mardi 15 décembre ; … » pour les n prochains jours. */
  U.reperesDates = function (d, n) {
    const base = new Date(d || Date.now());
    const l = [];
    for (let i = 1; i <= (n || 14); i++) {
      const j = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, 12);
      const t = j.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      l.push(i === 1 ? 'demain ' + t : t);
    }
    return l.join(' ; ');
  };
  U.dateHeure = function (iso) { return U.dateCourte(iso) + ' à ' + U.heure(iso); };

  U.dateRelative = function (iso, ref) {
    const d = new Date(iso);
    const r = ref ? new Date(ref) : new Date();
    if (isNaN(d)) return '';
    const j0 = new Date(r.getFullYear(), r.getMonth(), r.getDate());
    const j1 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const ecart = Math.round((j0 - j1) / 86400000);
    if (ecart === 0) return "aujourd'hui à " + U.heure(iso);
    if (ecart === 1) return 'hier à ' + U.heure(iso);
    if (ecart > 1 && ecart < 7) return 'il y a ' + ecart + ' jours';
    return 'le ' + U.dateCourte(iso);
  };

  /* Date locale au format AAAA-MM-JJ (jamais toISOString, qui passe en UTC). */
  U.jourLocal = function (iso) {
    const d = iso ? new Date(iso) : new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  /* Mots vides français (forme normalisée). */
  U.MOTS_VIDES = new Set((
    'a au aux avec ce ces cette cet c ca d de des du dans en et est etre il ils elle elles je j la le les l leur leurs lui ma mais me m mes moi mon ne n nos notre nous on ou par pas pour qu que qui sa se s ses son sur ta te t tes toi ton tu un une vos votre vous y ' +
    'ai as avons avez ont suis es sommes etes sont etait etais etions etiez etaient ete fait faire faut plus moins tres bien tout tous toute toutes alors donc comme si car ni or puis aussi encore deja ici la-bas cela ceci celui celle ceux celles quoi dont ' +
    'avoir va vais vas allons allez vont peut peux pouvoir dois doit devoir veux veut vouloir sais sait savoir euh heu bah ben hum voila quand comment pourquoi est-ce'
  ).split(' '));

  /* Racinisation française légère, volontairement prudente. */
  const SUFFIXES = ['issements', 'issement', 'ements', 'ement', 'ations', 'ation', 'atrices', 'atrice', 'ateurs', 'ateur',
    'euses', 'euse', 'ances', 'ance', 'ences', 'ence', 'ites', 'ite', 'ives', 'ive', 'ifs', 'if',
    'ees', 'ee', 'es', 'er', 'ez', 's', 'x', 'e'];
  U.racine = function (mot) {
    let m = mot;
    if (m.length <= 3) return m;
    for (const suf of SUFFIXES) {
      if (m.endsWith(suf) && m.length - suf.length >= 3) { m = m.slice(0, -suf.length); break; }
    }
    return m;
  };

  /* Découpe en mots normalisés ; si garderVides=false, retire les mots vides. */
  U.mots = function (texte, garderVides) {
    const n = U.norm(texte).replace(/[^a-z0-9'\- ]+/g, ' ');
    const brut = n.split(/[\s'\-]+/).filter(Boolean);
    return garderVides ? brut : brut.filter((m) => m.length > 1 && !U.MOTS_VIDES.has(m));
  };

  U.racines = function (texte) {
    return U.mots(texte, false).map(U.racine);
  };

  /* Mots du texte d'origine avec leur position (pour surligner sans altérer le texte). */
  U.motsPositionnes = function (texte) {
    const res = [];
    const re = /[\p{L}\p{N}]+/gu;
    let m;
    const s = String(texte || '');
    while ((m = re.exec(s))) res.push({ mot: m[0], debut: m.index, fin: m.index + m[0].length, racine: U.racine(U.norm(m[0])) });
    return res;
  };

  U.tronquer = function (s, n) {
    const t = String(s || '');
    return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t;
  };

  U.clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  U.entierOuNull = function (v, min, max) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < min || n > max) return null;
    return n;
  };
})(globalThis.FORTOO = globalThis.FORTOO || {});

/* ---- src/core/taches.js ---- */
/* MONIA V0.15 — Liste de tâches commune au PC et au téléphone (MONIA Poche).
   Demande du propriétaire : « une liste que je peux remplir manuellement soit sur le PC soit sur le téléphone,
   avec les boutons d'urgence et d'importance associés à chaque tâche ».
   Fonctions pures (testées sous Node), utilisées des deux côtés. Une tâche supprimée reste une « pierre tombale »
   (supprime: true) pour que la suppression voyage aussi entre le PC et le téléphone. */
(function (F) {
  'use strict';
  const U = F.util;
  const T = (F.taches = {});

  T.NIVEAUX = ['haute', 'moyenne', 'basse'];
  T.NOMS = { haute: 'haute', moyenne: 'moyenne', basse: 'basse' };
  const POIDS = { haute: 3, moyenne: 2, basse: 1 };
  const niveau = (v) => (T.NIVEAUX.includes(v) ? v : 'moyenne');
  /* MONIA V0.17 : plusieurs listes (comme dans la To do list Word) ; couleur et gras d'origine gardés pour repérer ses lignes. */
  T.LISTES = [
    { id: 'a-faire', nom: 'Tâches' }, { id: 'achats', nom: 'Achats' }, { id: 'ventes', nom: 'Ventes' }, { id: 'planifier', nom: 'À planifier' }
  ];
  const liste = (v) => (T.LISTES.some((l) => l.id === v) ? v : 'a-faire');
  const couleur = (v) => (typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v) ? v.toUpperCase() : '');
  const jour = (v) => {   // une vraie date AAAA-MM-JJ, sinon vide
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return '';
    const d = new Date(v + 'T12:00:00');
    return !isNaN(d) && d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') === v ? v : '';
  };
  T.liste = (t) => liste(t && t.liste);
  T.nomListe = (id) => (T.LISTES.find((l) => l.id === liste(id)) || T.LISTES[0]).nom;

  T.creer = function (texte, o) {
    const opt = o || {};
    const le = opt.le || U.maintenant();
    return {
      id: opt.id || U.uid('ta'),
      texte: String(texte || '').trim().slice(0, 500),
      urgence: niveau(opt.urgence), importance: niveau(opt.importance),
      fait: false, supprime: false, creeLe: le, majLe: le,
      origine: opt.origine === 'telephone' ? 'telephone' : opt.origine === 'ia' ? 'ia' : 'pc',
      liste: liste(opt.liste), couleur: couleur(opt.couleur), gras: opt.gras === true, source: String(opt.source || '').slice(0, 160),
      date: jour(opt.date),   // MONIA V0.20 : jour posé sur la frise (AAAA-MM-JJ), ou vide
      echeance: jour(opt.echeance),   // MONIA V0.37 : à faire avant (AAAA-MM-JJ), ou vide
      garderSurPC: opt.garderSurPC === true   // MONIA V0.22 : ne part pas vers le téléphone (règle V3 : au cas par cas)
    };
  };

  /* Modifier une tâche : renvoie une copie datée (majLe), ce qui la fait gagner lors de la fusion. */
  T.modifier = function (t, changements, le) {
    return Object.assign({}, t, changements, { majLe: le || U.maintenant() });
  };

  /* Niveau suivant quand on touche le bouton : haute → basse → moyenne → haute… (ordre simple à mémoriser : monte, descend). */
  T.suivant = (v) => ({ moyenne: 'haute', haute: 'basse', basse: 'moyenne' }[niveau(v)]);

  /* Rang : d'abord l'importance et l'urgence cumulées, puis l'importance, puis la plus ancienne. */
  T.score = (t) => POIDS[niveau(t.importance)] + POIDS[niveau(t.urgence)];
  T.trier = function (liste) {
    return liste.filter((t) => !t.supprime).slice().sort((a, b) =>
      (a.fait === b.fait ? 0 : a.fait ? 1 : -1) ||
      T.score(b) - T.score(a) ||
      POIDS[niveau(b.importance)] - POIDS[niveau(a.importance)] ||
      String(a.creeLe).localeCompare(String(b.creeLe)));
  };
  /* V0.40 (point orange du 24/12 : « la date des tâches renseignée automatiquement, depuis MONIA PC et MONIA Poche ») :
     chaque tâche garde la date où elle a été notée (creeLe, mise toute seule) ; ce texte la montre : « notée le 24 déc. à 15 h 20 ». */
  const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  T.noteeLe = function (t, ref) {
    const d = new Date(t && t.creeLe);
    if (!t || !t.creeLe || isNaN(d)) return '';
    const r = ref instanceof Date ? ref : new Date();
    const memeJour = d.toDateString() === r.toDateString();
    const h = d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0');
    return 'notée ' + (memeJour ? 'aujourd’hui' : 'le ' + d.getDate() + ' ' + MOIS_C[d.getMonth()] + (d.getFullYear() !== r.getFullYear() ? ' ' + d.getFullYear() : '')) + ' à ' + h;
  };
  /* V0.38 : les 4 cases (matrice d'Eisenhower) : urgent = urgence haute, important = importance haute (même règle que le repère). */
  T.QUADRANTS = [
    ['tout-de-suite', '🔥', 'Urgent et important', 'Tout de suite'],
    ['planifier', '📅', 'Important, pas urgent', 'À planifier'],
    ['expedier', '⚡', 'Urgent, pas important', 'À déléguer ou expédier'],
    ['temps', '🌿', 'Ni urgent ni important', 'Quand tu as le temps']
  ];
  T.caseDe = function (t) {
    const u = niveau(t.urgence) === 'haute'; const i = niveau(t.importance) === 'haute';
    return u && i ? 'tout-de-suite' : i ? 'planifier' : u ? 'expedier' : 'temps';
  };
  /* Repère simple (matrice d'Eisenhower). */
  T.quadrant = function (t) {
    const u = niveau(t.urgence) === 'haute'; const i = niveau(t.importance) === 'haute';
    if (u && i) return 'Tout de suite';
    if (i) return 'À planifier';
    if (u) return 'À déléguer ou expédier';
    return 'Quand tu as le temps';
  };

  /* Fusion PC ↔ téléphone : pour chaque tâche, la version modifiée le plus récemment gagne. */
  T.fusionner = function (locales, distantes) {
    const parId = new Map();
    (locales || []).forEach((t) => parId.set(t.id, t));
    let ajoutees = 0; let misesAJour = 0;
    (distantes || []).forEach((d) => {
      if (!d || !d.id) return;
      const l = parId.get(d.id);
      if (!l) { parId.set(d.id, d); ajoutees++; return; }
      if (String(d.majLe) > String(l.majLe)) { parId.set(d.id, d); misesAJour++; }
    });
    return { taches: [...parId.values()], ajoutees, misesAJour };
  };

  /* MONIA V0.16 : importer une liste collée (une tâche par ligne), depuis Keep, Notes, Excel, un e-mail…
     Les puces, numéros et cases à cocher sont retirés ; les doublons (dans la liste ou déjà présents) sont écartés. */
  const cle = (T.cle = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim());
  T.depuisListe = function (texte, existantes) {
    const deja = new Set((existantes || []).filter((t) => !t.supprime).map((t) => cle(t.texte)));
    const nouvelles = []; let doublons = 0;
    String(texte || '').replace(/\r\n?/g, '\n').split('\n').forEach((ligne) => {
      let t = ligne;
      for (let k = 0; k < 3; k++) t = t.replace(/^\s*(?:[-*•●▪◦–—+>]|\d{1,3}\s*[.)\-]|\[\s?[xX✓]?\s?\]|[☐☑✓✔□■])\s*/, '');
      t = t.replace(/\s+/g, ' ').trim();
      if (t.length < 2) return;
      const c = cle(t);
      if (!c || deja.has(c)) { if (c) doublons++; return; }
      deja.add(c); nouvelles.push(t.slice(0, 500));
    });
    return { nouvelles, doublons };
  };

  /* Nettoyage d'une tâche venue d'ailleurs (fichier du téléphone, sauvegarde). */
  T.valider = function (t) {
    if (!t || typeof t !== 'object' || typeof t.id !== 'string' || !/^[a-z]{2,4}_[A-Za-z0-9-]{6,64}$/.test(t.id)) return null;
    const texte = String(t.texte || '').trim().slice(0, 500);
    if (!texte && !t.supprime) return null;
    const d = (x) => (typeof x === 'string' && !isNaN(Date.parse(x)) ? x : U.maintenant());
    return {
      id: t.id, texte, urgence: niveau(t.urgence), importance: niveau(t.importance),
      fait: t.fait === true, supprime: t.supprime === true, creeLe: d(t.creeLe), majLe: d(t.majLe),
      origine: ['pc', 'telephone', 'ia'].includes(t.origine) ? t.origine : 'pc',
      liste: liste(t.liste), couleur: couleur(t.couleur), gras: t.gras === true, source: typeof t.source === 'string' ? t.source.slice(0, 160) : '',
      date: jour(t.date), echeance: jour(t.echeance), garderSurPC: t.garderSurPC === true
    };
  };

  /* MONIA V0.37 (point orange du 22/12 : « une deadline, et un endroit où voir mes listes selon les deadlines, avec des
     niveaux d'alerte ») : niveau d'alerte d'une tâche selon son échéance. retard · aujourdhui · bientot (3 jours) ·
     semaine (7 jours) · plus-tard · '' (pas d'échéance, ou faite). */
  T.ALERTES = [['retard', 'En retard', '🔴'], ['aujourdhui', 'Aujourd’hui', '🟠'], ['bientot', 'Dans 3 jours', '🟡'], ['semaine', 'Cette semaine', '🟢'], ['plus-tard', 'Plus tard', '⚪']];
  T.alerte = function (t, ref) {
    if (!t || t.fait || t.supprime || !t.echeance) return '';
    const r = ref instanceof Date ? ref : new Date();
    const auj = new Date(r.getFullYear(), r.getMonth(), r.getDate());
    const [a, m, j] = t.echeance.split('-').map(Number);
    const n = Math.round((new Date(a, m - 1, j) - auj) / 864e5);
    return n < 0 ? 'retard' : n === 0 ? 'aujourdhui' : n <= 3 ? 'bientot' : n <= 7 ? 'semaine' : 'plus-tard';
  };
})(globalThis.FORTOO = globalThis.FORTOO || {});

/* ---- src/core/poche.js ---- */
/* MONIA V0.15 — Échanges entre MONIA Poche (téléphone) et MONIA sur le PC, par fichier.
   Sans cloud : le téléphone crée un fichier « vers le PC », le propriétaire le passe au PC (Partage à proximité, câble),
   MONIA le range ; le PC crée un fichier « vers le téléphone » (tâches à jour, éléments bien reçus).
   Fonctions pures, testées sous Node, partagées par les deux applications. Réimporter le même fichier ne crée
   aucun doublon (tout est repéré par son identifiant). */
(function (F) {
  'use strict';
  const U = F.util;
  const X = (F.poche = {});

  X.VERS_PC = 'monia.poche-vers-pc';
  X.VERS_POCHE = 'monia.pc-vers-poche';
  X.SCHEMA = 1;
  const RE_ID = /^[a-z]{2,4}_[A-Za-z0-9-]{6,64}$/;
  const date = (x) => (typeof x === 'string' && !isNaN(Date.parse(x)) ? x : null);
  const txt = (x, n) => String(x == null ? '' : x).replace(/\u0000/g, '').slice(0, n);
  const nombre = (x) => { const v = Number(String(x == null ? '' : x).replace(',', '.').replace(/\s/g, '')); return isFinite(v) ? Math.round(v * 100) / 100 : 0; };

  /* ---------- Fiche chantier ---------- */
  X.marge = function (ch) {
    const couts = (ch.couts || []).reduce((a, c) => a + nombre(c.montant), 0);
    const prix = nombre(ch.prixHT);
    return { prix, couts: Math.round(couts * 100) / 100, marge: Math.round((prix - couts) * 100) / 100, taux: prix > 0 ? Math.round(((prix - couts) / prix) * 100) : null };
  };
  X.validerChantier = function (c) {
    if (!c || !RE_ID.test(c.id || '') || !date(c.creeLe)) return null;
    return {
      id: c.id, client: txt(c.client, 120), lieu: txt(c.lieu, 160), date: txt(c.date, 10),
      prixHT: nombre(c.prixHT),
      couts: Array.isArray(c.couts) ? c.couts.slice(0, 30).map((x) => ({ libelle: txt(x && x.libelle, 120), montant: nombre(x && x.montant) })).filter((x) => x.libelle || x.montant) : [],
      notes: txt(c.notes, 8000), creeLe: c.creeLe, majLe: date(c.majLe) || c.creeLe, origine: c.origine === 'pc' ? 'pc' : 'telephone'
    };
  };

  /* ---------- Fichier du téléphone vers le PC ---------- */
  X.paquetVersPC = function (o) {
    return {
      format: X.VERS_PC, schemaVersion: X.SCHEMA, le: o.le || U.maintenant(), versionPoche: o.version || '',
      vrac: (o.vrac || []).map((v) => (v.modifieLe ? { id: v.id, texte: v.texte, le: v.le, modifieLe: v.modifieLe } : { id: v.id, texte: v.texte, le: v.le })),   // V0.39 : modifieLe = pensée corrigée sur le téléphone
      chantiers: (o.chantiers || []).map((c) => Object.assign({}, c)),
      // 1.3 (V0.29.3) : les points orange complets (urgence, importance, type, capture…), comme dans MONIA.
      points: (o.points || []).map((p) => { const x = { id: p.id, note: p.note, texte: p.texte, ecran: p.ecran, le: p.le }; ['point', 'titre', 'attendu', 'categorie', 'urgence', 'importance', 'contexte'].forEach((k) => { if (p[k] !== undefined && p[k] !== null) x[k] = p[k]; }); if (p.capture && p.capture.image) x.capture = { image: p.capture.image, largeur: p.capture.largeur, hauteur: p.capture.hauteur, masques: p.capture.masques || 0 }; return x; }),
      taches: (o.taches || []).map((t) => Object.assign({}, t))
    };
  };
  X.lireVersPC = function (obj) {
    if (!obj || obj.format !== X.VERS_PC) return { ok: false, erreur: 'Ce fichier ne vient pas de MONIA Poche.' };
    if (obj.schemaVersion > X.SCHEMA) return { ok: false, erreur: 'Fichier créé par une version plus récente de MONIA Poche : mets MONIA à jour sur le PC.' };
    const vrac = (Array.isArray(obj.vrac) ? obj.vrac : []).filter((v) => v && RE_ID.test(v.id || '') && date(v.le) && String(v.texte || '').trim())
      .map((v) => ({ id: v.id, texte: txt(v.texte, 20000).trim(), le: v.le, modifieLe: date(v.modifieLe) || '' }));
    const chantiers = (Array.isArray(obj.chantiers) ? obj.chantiers : []).map(X.validerChantier).filter(Boolean);
    const n010 = (v) => (Number.isInteger(v) && v >= 0 && v <= 10 ? v : null);
    const CATS = ['bug', 'ergonomie', 'suggestion', 'manquante', 'comprehension', 'erreur-ia', 'performance', 'pepite'];
    const points = (Array.isArray(obj.points) ? obj.points : []).filter((p) => p && RE_ID.test(p.id || '') && date(p.le) && (String(p.texte || '').trim() || String(p.attendu || '').trim() || n010(p.note) !== null || n010(p.urgence) !== null || n010(p.importance) !== null))
      .map((p) => {
        const x = { id: p.id, note: n010(p.note), texte: txt(p.texte, 5000).trim(), ecran: txt(p.ecran, 60) || 'poche', le: p.le,
          point: /^poche\.[a-z0-9-]{1,30}(\.[a-z0-9-]{1,30})?$/.test(p.point || '') ? p.point : '', titre: txt(p.titre, 120), attendu: txt(p.attendu, 4000).trim(),
          categorie: CATS.includes(p.categorie) ? p.categorie : 'suggestion', urgence: n010(p.urgence), importance: n010(p.importance),
          contexte: p.contexte && typeof p.contexte === 'object' && !Array.isArray(p.contexte) ? Object.fromEntries(Object.entries(p.contexte).slice(0, 12).map(([k, v]) => [txt(k, 30), txt(v, 80)])) : null, capture: null };
        const c = p.capture;
        if (c && typeof c.image === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(c.image) && c.image.length <= 1500000) {
          const n = (v) => (Number.isFinite(v) && v > 0 && v < 5000 ? Math.round(v) : null);
          x.capture = { image: c.image, largeur: n(c.largeur), hauteur: n(c.hauteur), masques: Number.isInteger(c.masques) && c.masques >= 0 ? c.masques : 0, methode: 'dom-svg-canvas' };
        }
        return x;
      });
    const taches = (Array.isArray(obj.taches) ? obj.taches : []).map(F.taches.valider).filter(Boolean);
    return { ok: true, le: date(obj.le) || U.maintenant(), vrac, chantiers, points, taches };
  };

  /* Range un fichier du téléphone dans l'état du PC (sans doublon). Renvoie ce qui a été ajouté. */
  X.appliquerSurPC = function (etat, lu, maintenant) {
    const le = maintenant || U.maintenant();
    const bilan = { vrac: 0, chantiers: 0, points: 0, tachesAjoutees: 0, tachesMisesAJour: 0, conversationId: null };
    etat.vracPoche = etat.vracPoche || []; etat.chantiers = etat.chantiers || []; etat.taches = etat.taches || [];
    // Pensées en vrac : une conversation « Pensées en vrac du téléphone » par jour d'arrivée, pour les retrouver dans Ma mémoire.
    // V0.39 (point orange du 24/12 : « modifier mes enregistrements ») : une pensée corrigée sur le téléphone met à jour celle du PC.
    // Le texte d'origine reste dans Ma mémoire (« corrections » du message), comme une correction faite au clavier.
    bilan.vracModifies = 0;
    lu.vrac.forEach((v) => {
      const x = etat.vracPoche.find((y) => y.id === v.id);
      if (!x || !v.modifieLe || (x.modifieLe && x.modifieLe >= v.modifieLe)) return;
      if (x.texte !== v.texte) {
        x.texte = v.texte;
        const m = (etat.messages || []).find((y) => y.id === x.messageId);
        if (m) { m.corrections = Array.isArray(m.corrections) ? m.corrections : []; m.corrections.push({ texte: v.texte, le: v.modifieLe }); }
        bilan.vracModifies++;
      }
      x.modifieLe = v.modifieLe;
    });
    const nouveaux = lu.vrac.filter((v) => !etat.vracPoche.some((x) => x.id === v.id));
    if (nouveaux.length) {
      const jour = le.slice(0, 10);
      let conv = etat.conversations.find((c) => c.source === 'poche' && String(c.creeLe).slice(0, 10) === jour);
      if (!conv) {
        conv = { id: U.uid('cv'), titre: U.dateCourte(le) + ' · Pensées en vrac du téléphone', mode: 'notes', espace: 'perso', creeLe: le, majLe: le, statut: 'terminee', source: 'poche' };
        etat.conversations.push(conv);
      }
      nouveaux.forEach((v) => {
        const mid = U.uid('msg');
        etat.messages.push({ id: mid, conversationId: conv.id, auteur: 'moi', texteOriginal: v.texte, corrections: [], le: v.le, source: 'téléphone (MONIA Poche)', type: null, moteur: null });
        etat.vracPoche.push({ id: v.id, texte: v.texte, le: v.le, recuLe: le, conversationId: conv.id, messageId: mid, triage: null });
        bilan.vrac++;
      });
      conv.majLe = le;
      bilan.conversationId = conv.id;
    }
    lu.chantiers.forEach((c) => {
      const i = etat.chantiers.findIndex((x) => x.id === c.id);
      if (i < 0) { etat.chantiers.push(c); bilan.chantiers++; } else if (String(c.majLe) > String(etat.chantiers[i].majLe)) etat.chantiers[i] = c;
    });
    lu.points.forEach((p) => {
      if (etat.retours.some((r) => r.id === p.id)) return;
      const r = F.retours.creer({ pointId: p.point || 'poche.' + (p.ecran || 'telephone'), pointNom: 'MONIA Poche — ' + (p.titre ? p.titre + ' · ' : '') + 'écran « ' + ({ vrac: 'Vrac', taches: 'Tâches', chantier: 'Chantier', pc: 'PC' }[p.ecran] || p.ecran || 'téléphone') + ' »', ecran: 'poche', fonctionnalite: 'MONIA Poche',
        observe: p.texte, attendu: p.attendu || '', satisfaction: p.note, urgence: p.urgence, importance: p.importance, categorie: p.categorie || 'suggestion',
        capture: p.capture || null, joindreCapture: !!p.capture });
      r.id = p.id; r.le = p.le; r.application = 'MONIA Poche'; r.contexteTechnique = Object.assign({ appareil: 'téléphone (MONIA Poche)' }, p.contexte || {});
      r.historique = [{ le, statut: 'nouveau', note: 'Venu de MONIA Poche (téléphone).', par: 'utilisateur' }];
      etat.retours.push(r);
      bilan.points++;
    });
    const f = F.taches.fusionner(etat.taches, lu.taches);
    etat.taches = f.taches; bilan.tachesAjoutees = f.ajoutees; bilan.tachesMisesAJour = f.misesAJour;
    return bilan;
  };

  /* ---------- Fichier du PC vers le téléphone ---------- */
  X.paquetVersPoche = function (etat, version, maintenant) {
    return {
      format: X.VERS_POCHE, schemaVersion: X.SCHEMA, le: maintenant || U.maintenant(), versionMONIA: version || '',
      // MONIA V0.22 (règle V3) : une tâche « Garder sur le PC » ne part pas ; seule une pierre tombale sans texte
      // l'efface du téléphone s'il l'avait déjà.
      taches: (etat.taches || []).map((t) => (t.garderSurPC ? { id: t.id, texte: '', supprime: true, creeLe: t.creeLe, majLe: t.majLe, garderSurPC: true } : Object.assign({}, t))),
      recus: { vrac: (etat.vracPoche || []).map((v) => v.id), chantiers: (etat.chantiers || []).map((c) => c.id), points: (etat.retours || []).filter((r) => r.ecran === 'poche').map((r) => r.id),
        vracModifs: Object.fromEntries((etat.vracPoche || []).filter((v) => v.modifieLe).map((v) => [v.id, v.modifieLe])) }   // V0.39
    };
  };
  X.lireVersPoche = function (obj) {
    if (!obj || obj.format !== X.VERS_POCHE) return { ok: false, erreur: 'Ce fichier ne vient pas de MONIA sur le PC.' };
    if (obj.schemaVersion > X.SCHEMA) return { ok: false, erreur: 'Fichier créé par une version plus récente de MONIA : mets MONIA Poche à jour.' };
    const ids = (l) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string' && RE_ID.test(x)) : []);
    const r = obj.recus || {};
    const modifs = {};
    if (r.vracModifs && typeof r.vracModifs === 'object' && !Array.isArray(r.vracModifs)) Object.entries(r.vracModifs).slice(0, 5000).forEach(([k, v]) => { if (RE_ID.test(k) && date(v)) modifs[k] = v; });
    return { ok: true, le: date(obj.le) || U.maintenant(), taches: (Array.isArray(obj.taches) ? obj.taches : []).map(F.taches.valider).filter(Boolean), recus: { vrac: ids(r.vrac), chantiers: ids(r.chantiers), points: ids(r.points), vracModifs: modifs } };
  };

  /* Nom de fichier sûr. */
  /* Le téléphone partage un .txt : Chrome pour Android ne laisse pas partager un .json (Partage à proximité). Le contenu reste du JSON. */
  X.nomFichier = function (sens, le, extension) {
    const d = new Date(le || Date.now());
    const p = (n) => String(n).padStart(2, '0');
    return (sens === 'pc' ? 'MONIA Poche vers PC ' : 'MONIA PC vers Poche ') + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + 'h' + p(d.getMinutes()) + (extension || '.json');
  };
})(globalThis.FORTOO = globalThis.FORTOO || {});

/* ---- poche/app.js ---- */
/* MONIA Poche — application du téléphone (V1, décembre 2026).
   Le téléphone capture, le PC réfléchit, le propriétaire décide.
   - Tout reste dans le téléphone (stockage du navigateur), sans compte : la page ne contacte que son propre site
     et, une fois le téléphone relié (1.2), le relais Google de son propriétaire (règle V3 du 17/12/2026).
   - Pensées en vrac, tâches (urgence / importance), fiches chantier, points orange.
   - Échanges avec MONIA sur le PC : synchro automatique par le relais et le Google Drive du propriétaire (1.2),
     ou par fichier (Partage à proximité ou câble), sans Internet.
   Le cœur partagé (util.js, taches.js, poche.js) est le même que sur le PC. */
(function (F) {
  'use strict';
  const U = F.util;
  const T = F.taches;
  const X = F.poche;
  const VERSION = '1.3.0';   // 1.3.0 : points orange comme dans MONIA (capture, masque, note, urgence, importance, partout) ; 1.2.1 : Kitchen à côté (…/cuisine/), hors du cache de MONIA Poche ; 1.1 : listes Tâches, Achats, Ventes, À planifier ; 1.2 : synchro automatique (relais Google), jour des tâches
  const CLE = 'monia-poche.etat';
  const CLE_BROUILLON = 'monia-poche.brouillon';

  /* ---------- Données ---------- */
  const vide = () => ({ vrac: [], taches: [], chantiers: [], points: [], derniereSortie: null, derniereEntree: null });
  let E = vide();
  try { E = Object.assign(vide(), JSON.parse(localStorage.getItem(CLE) || 'null') || {}); } catch (e) { E = vide(); }
  let persistant = false;
  function ecrire() {
    try { localStorage.setItem(CLE, JSON.stringify(E)); } catch (e) { toast('Mémoire du téléphone pleine : envoie tes notes au PC puis efface ce qui est rangé.'); }
    if (!persistant && navigator.storage && navigator.storage.persist) navigator.storage.persist().then((ok) => { persistant = ok; }).catch(() => {});
  }
  // Chaque changement de l'utilisateur déclenche une synchro 4 secondes plus tard (si le téléphone est relié).
  function sauver() { ecrire(); planifierEchange(); }

  /* ---------- Synchro automatique (1.2, règle V3) ----------
     Le relais Google (Apps Script dans le compte du propriétaire) range le paquet dans « Mon Drive › MONIA › poche »
     et renvoie le fichier préparé par le PC. L'adresse et la clé arrivent par le QR code affiché par MONIA sur le PC ;
     elles restent dans ce téléphone, jamais dans le code. */
  const CLE_RELAIS = 'monia-poche.relais';
  const RE_RELAIS = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,200}\/exec$/;
  const RE_CLE_RELAIS = /^[a-f0-9]{64}$/;
  let R = null;
  try {
    const r = JSON.parse(localStorage.getItem(CLE_RELAIS) || 'null');
    if (r && RE_RELAIS.test(r.u) && RE_CLE_RELAIS.test(r.c) && /^[a-z0-9-]{4,40}$/.test(r.appareil)) R = Object.assign({ actif: true, journal: [], dernier: null, erreur: null, signature: '', pcLe: '' }, r);
  } catch (e) { R = null; }
  const ecrireRelais = () => { try { if (R) localStorage.setItem(CLE_RELAIS, JSON.stringify(R)); else localStorage.removeItem(CLE_RELAIS); } catch (e) { /* rien */ } };
  let etatSync = R ? 'attente' : 'non-relie';
  let enEchange = false;
  let minuterieEchange = null;
  function planifierEchange() {
    if (!R || !R.actif) return;
    clearTimeout(minuterieEchange);
    minuterieEchange = setTimeout(() => echanger(false), 4000);
  }
  const MESSAGES_RELAIS = {
    cle: 'clé refusée : relie à nouveau ce téléphone depuis MONIA sur le PC',
    dossier: 'le relais ne trouve plus Mon Drive › MONIA › poche : relance « installer » dans le script',
    occupe: 'relais occupé, nouvel essai dans un instant',
    taille: 'envoi trop gros',
    format: 'paquet refusé par le relais',
    appareil: 'téléphone non reconnu par le relais'
  };
  const calme = () => !document.querySelector('.feuille-fond') && !(document.activeElement && document.activeElement.matches('input,textarea,select'));

  async function echanger(manuel) {
    if (!R || !R.actif || enEchange) return;
    if (!navigator.onLine) { etatSync = 'hors-ligne'; majBadge(); if (manuel) toast('Pas de réseau : tout partira dès qu’il revient.'); return; }
    enEchange = true; etatSync = 'en-cours'; majBadge();
    const le = U.maintenant();
    const enAttente = (x) => x.etat !== 'range';
    const nouveaux = { vrac: E.vrac.filter((x) => x.etat === 'a-envoyer').length, chantiers: E.chantiers.filter((x) => x.etat === 'a-envoyer').length, points: E.points.filter((x) => x.etat === 'a-envoyer').length };
    const paquet = X.paquetVersPC({ le, version: VERSION, vrac: E.vrac.filter(enAttente), chantiers: E.chantiers.filter(enAttente), points: pointsAEnvoyer(), taches: E.taches });
    const sig = JSON.stringify([paquet.vrac, paquet.chantiers, paquet.points, paquet.taches]);
    const avecPaquet = sig !== R.signature;
    try {
      const rep = await fetch(R.u, { method: 'POST', body: JSON.stringify({ cle: R.c, action: 'echanger', appareil: R.appareil, paquet: avecPaquet ? paquet : null }), redirect: 'follow', cache: 'no-store', credentials: 'omit' });
      if (!rep.ok) throw new Error('le relais ne répond pas (' + rep.status + ')');
      let j;
      try { j = await rep.json(); } catch (e) { throw new Error('réponse illisible du relais'); }
      if (!j || !j.ok) throw new Error(MESSAGES_RELAIS[j && j.erreur] || 'refus du relais');
      const entree = { le: U.maintenant(), parti: null, recu: null };
      if (avecPaquet && j.depose) {
        const nt = E.taches.filter((t) => !E.derniereSortie || String(t.majLe) > String(E.derniereSortie)).length;
        [E.vrac, E.chantiers, E.points].forEach((l) => l.forEach((x) => { if (x.etat === 'a-envoyer') x.etat = 'envoye'; }));
        E.derniereSortie = le; R.signature = sig;
        if (nouveaux.vrac + nouveaux.chantiers + nouveaux.points + nt) entree.parti = Object.assign({ taches: nt }, nouveaux);
      }
      if (j.pc && j.pcLe !== R.pcLe) {
        let lu;
        try { lu = X.lireVersPoche(JSON.parse(String(j.pc).replace(/^\uFEFF/, ''))); } catch (e) { lu = { ok: false }; }
        if (lu.ok) {
          const fu = T.fusionner(E.taches, lu.taches); E.taches = fu.taches;
          let ranges = 0;
          const marquer = (liste, ids, modifs) => liste.forEach((x) => { if (ids.includes(x.id) && x.etat !== 'range' && (!x.modifieLe || !modifs || modifs[x.id] === x.modifieLe)) { x.etat = 'range'; ranges++; } });   // V0.39 : une pensée corrigée n'est « rangée » que quand le PC a sa correction
          marquer(E.vrac, lu.recus.vrac, lu.recus.vracModifs || {}); marquer(E.chantiers, lu.recus.chantiers); marquer(E.points, lu.recus.points); allegerPoints();
          E.derniereEntree = U.maintenant(); R.pcLe = j.pcLe;
          if (fu.ajoutees + fu.misesAJour + ranges) entree.recu = { taches: fu.ajoutees + fu.misesAJour, ranges };
        }
      }
      R.dernier = U.maintenant(); R.erreur = null;
      if (entree.parti || entree.recu) R.journal = [entree].concat(R.journal || []).slice(0, 20);
      ecrire(); ecrireRelais();
      etatSync = 'ok';
      if (manuel) toast('Synchronisé ✓' + (entree.parti ? ' Parti : ' + resumeParti(entree.parti) + '.' : '') + (entree.recu ? ' Reçu : ' + entree.recu.taches + ' tâche(s) à jour.' : ''));
    } catch (e) {
      R.erreur = String(e && e.message ? e.message : 'erreur').slice(0, 160); ecrireRelais();
      etatSync = 'erreur';
      if (manuel) toast('Synchro impossible : ' + R.erreur + '. Tes notes restent ici.');
    }
    enEchange = false;
    if (calme()) rendre(); else majBadge();
  }
  const resumeParti = (p) => [p.vrac ? p.vrac + ' pensée(s)' : '', p.chantiers ? p.chantiers + ' fiche(s) chantier' : '', p.points ? p.points + ' point(s) orange' : '', p.taches ? p.taches + ' tâche(s)' : ''].filter(Boolean).join(', ') || 'mises à jour';
  const aEnvoyer = () => E.vrac.filter((x) => x.etat === 'a-envoyer').length + E.chantiers.filter((x) => x.etat === 'a-envoyer').length + E.points.filter((x) => x.etat === 'a-envoyer').length +
    E.taches.filter((t) => !E.derniereSortie || String(t.majLe) > String(E.derniereSortie)).length;

  /* ---------- Outils d'affichage ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = U.esc;
  const euros = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €';
  let minuterieToast = null;
  function toast(t) { const z = $('#toast'); z.textContent = t; z.classList.add('visible'); clearTimeout(minuterieToast); minuterieToast = setTimeout(() => z.classList.remove('visible'), 3800); }
  const heure = (iso) => U.heure(iso);
  const jour = (iso) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  const badgeEtat = (x) => x.etat === 'range' ? '<span class="badge ok">rangé sur le PC</span>' : x.etat === 'envoye' ? '<span class="badge">envoyé</span>' : '<span class="badge attente">à envoyer</span>';

  function feuille(titre, html) {
    const f = document.createElement('div');
    f.className = 'feuille-fond';
    f.innerHTML = '<div class="feuille" role="dialog" aria-modal="true" aria-label="' + esc(titre) + '"><div class="feuille-tete"><h2>' + esc(titre) + '</h2><button type="button" class="fermer" aria-label="Fermer">✕</button></div><div class="feuille-corps">' + html + '</div></div>';
    document.body.appendChild(f);
    const fermer = () => { f.remove(); };
    f.addEventListener('click', (e) => { if (e.target === f || e.target.closest('.fermer')) fermer(); });
    const premier = f.querySelector('textarea, input, button:not(.fermer)'); if (premier) setTimeout(() => premier.focus(), 50);
    return { corps: f.querySelector('.feuille-corps'), fermer };
  }
  function confirmer(question, oui) {
    return new Promise((ok) => {
      const fe = feuille('Confirmer', '<p>' + esc(question) + '</p><div class="rang"><button type="button" class="btn second" data-non>Annuler</button><button type="button" class="btn danger" data-oui>' + esc(oui || 'Oui') + '</button></div>');
      fe.corps.querySelector('[data-non]').addEventListener('click', () => { fe.fermer(); ok(false); });
      fe.corps.querySelector('[data-oui]').addEventListener('click', () => { fe.fermer(); ok(true); });
    });
  }

  /* ---------- Navigation ---------- */
  const ECRANS = [['vrac', '🧠', 'Vrac'], ['taches', '✅', 'Tâches'], ['chantier', '🏗️', 'Chantier'], ['pc', '🔄', 'PC']];
  let ecran = (location.hash || '').slice(1);
  if (!ECRANS.some(([id]) => id === ecran)) ecran = 'vrac';
  const S = { voirTaches: 'a-faire', liste: 'a-faire', couts: null };

  function rendre() {
    $('#nav').innerHTML = ECRANS.map(([id, ic, nom]) => '<button type="button" data-aller="' + id + '"' + (ecran === id ? ' aria-current="page"' : '') + '><span class="ic">' + ic + '</span><span>' + nom + '</span></button>').join('');
    majBadge();
    // Zone neuve à chaque affichage : les écouteurs ne s'accumulent pas (sinon un toucher compterait plusieurs fois).
    const ancienne = $('#contenu'); const z = ancienne.cloneNode(false); ancienne.replaceWith(z);
    z.innerHTML = VUES[ecran]();
    if (LIENS[ecran]) LIENS[ecran](z);
  }
  function majBadge() {
    const n = aEnvoyer();
    const b = $('#etat-envoi'); if (!b) return;
    let t = n ? '📤 ' + n + ' à envoyer' : '✓ à jour';
    if (R && R.actif) {
      if (etatSync === 'en-cours') t = '🔄 synchro…';
      else if (etatSync === 'hors-ligne') t = n ? '📴 ' + n + ' en attente de réseau' : '📴 hors ligne';
      else if (etatSync === 'erreur') t = '⚠ synchro en panne';
      else if (!n) t = '✓ synchronisé';
    }
    b.textContent = t; b.classList.toggle('attente', !!n || etatSync === 'erreur');
  }
  function aller(id) { ecran = id; try { history.replaceState(null, '', '#' + id); } catch (e) { /* rien */ } rendre(); scrollTo(0, 0); }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-aller]'); if (b) aller(b.dataset.aller); });

  /* ---------- Vrac ---------- */
  const VUES = {};
  const LIENS = {};
  VUES.vrac = () => {
    const recents = E.vrac.slice().sort((a, b) => b.le.localeCompare(a.le)).slice(0, 30);
    let brouillon = ''; try { brouillon = localStorage.getItem(CLE_BROUILLON) || ''; } catch (e) { /* rien */ }
    return '<section class="carte"><h1>Pensées en vrac</h1>' +
      '<p class="sous">Tout ce qui te passe par la tête. Touche le <b>micro 🎤 du clavier</b> pour dicter. MONIA triera au retour, sur le PC.</p>' +
      '<textarea id="vrac" class="grand" rows="8" placeholder="Ex. : penser à commander le terreau, relancer le client pour la haie, idée : proposer l’entretien annuel…">' + esc(brouillon) + '</textarea>' +
      '<button type="button" class="btn primaire large" id="garder-vrac">Garder</button></section>' +
      (recents.length ? '<section class="carte"><h2>Déjà gardé</h2><div class="liste">' + recents.map((v) =>
        '<div class="element" data-vrac="' + esc(v.id) + '"><div class="ligne-meta"><span>' + jour(v.le) + ' · ' + heure(v.le) + '</span>' + badgeEtat(v) + '</div><p class="texte">' + esc(v.texte) + '</p>' +
        // V0.39 (point orange du 24/12) : « Modifier » aussi après l'envoi ; la correction repart au PC, qui met sa pensée à jour.
        '<div class="rang"><button type="button" class="btn texte" data-modif-vrac="' + esc(v.id) + '">✏️ Modifier</button>' + (v.etat === 'a-envoyer' && !v.modifieLe ? '<button type="button" class="btn texte" data-suppr-vrac="' + esc(v.id) + '">Supprimer</button>' : '') + (v.modifieLe ? '<span class="sous">modifiée</span>' : '') + '</div></div>').join('') + '</div></section>' : '');
  };
  LIENS.vrac = (z) => {
    const ta = $('#vrac', z);
    ta.addEventListener('input', () => { try { localStorage.setItem(CLE_BROUILLON, ta.value); } catch (e) { /* rien */ } });
    $('#garder-vrac', z).addEventListener('click', () => {
      const t = ta.value.trim();
      if (!t) { ta.focus(); toast('Écris ou dicte d’abord ta pensée.'); return; }
      E.vrac.push({ id: U.uid('vr'), texte: t.slice(0, 20000), le: U.maintenant(), etat: 'a-envoyer' });
      sauver(); try { localStorage.removeItem(CLE_BROUILLON); } catch (e) { /* rien */ }
      toast(R && R.actif ? 'Gardé ✓ Il part tout seul vers le PC.' : 'Gardé ✓ Il partira au PC au prochain envoi.'); rendre(); const n = $('#vrac'); if (n) n.focus();
    });
    z.addEventListener('click', async (e) => {
      const m = e.target.closest('[data-modif-vrac]'); const s = e.target.closest('[data-suppr-vrac]');
      if (m) {
        const v = E.vrac.find((x) => x.id === m.dataset.modifVrac); if (!v) return;
        const dejaParti = v.etat !== 'a-envoyer' || !!v.modifieLe;
        const fe = feuille('Modifier', (dejaParti ? '<p class="sous">Cette pensée est déjà partie au PC : ta correction repartira toute seule, et le PC mettra sa pensée à jour (l’ancien texte reste dans Ma mémoire).</p>' : '') + '<textarea class="grand" rows="8" data-t>' + esc(v.texte) + '</textarea><button type="button" class="btn primaire large" data-ok>Enregistrer</button>');
        fe.corps.querySelector('[data-ok]').addEventListener('click', () => {
          const t = fe.corps.querySelector('[data-t]').value.trim().slice(0, 20000);
          if (t && t !== v.texte) { v.texte = t; if (dejaParti) { v.modifieLe = U.maintenant(); v.etat = 'a-envoyer'; } sauver(); toast(dejaParti ? 'Modifiée ✓ La correction part vers le PC.' : 'Modifiée ✓'); }
          fe.fermer(); rendre();
        });
      }
      if (s && await confirmer('Supprimer cette pensée ?', 'Supprimer')) { E.vrac = E.vrac.filter((x) => x.id !== s.dataset.supprVrac); sauver(); rendre(); }
    });
  };

  /* ---------- Tâches ---------- */
  const niv = (t, champ) => '<button type="button" class="niveau ' + t[champ] + '" data-niveau="' + champ + '" data-tache="' + esc(t.id) + '">' + (champ === 'urgence' ? '⏱ ' : '★ ') + (champ === 'urgence' ? 'Urgence ' : 'Importance ') + '<b>' + t[champ] + '</b></button>';
  VUES.taches = () => {
    const tous = T.trier(E.taches);
    const toutes = tous.filter((t) => T.liste(t) === S.liste); const aFaire = toutes.filter((t) => !t.fait); const faites = toutes.filter((t) => t.fait);
    const liste = S.voirTaches === 'faites' ? faites : aFaire;
    return '<section class="carte"><h1>Mes tâches</h1><p class="sous">Les mêmes que sur le PC, après chaque échange. Touche ⏱ ou ★ pour changer l’urgence ou l’importance.</p>' +
      '<div class="onglets listes" role="tablist">' + T.LISTES.map((l) => '<button type="button" role="tab" aria-pressed="' + (S.liste === l.id) + '" data-liste="' + l.id + '">' + esc(l.nom) + ' (' + tous.filter((t) => !t.fait && T.liste(t) === l.id).length + ')</button>').join('') + '</div>' +
      '<form id="ajout-tache" class="ajout"><input type="text" id="nouvelle" maxlength="500" placeholder="Nouvelle tâche…" aria-label="Nouvelle tâche" enterkeyhint="done">' +
      '<div class="rang"><label class="mini">⏱ Urgence<select id="u"><option value="haute">haute</option><option value="moyenne" selected>moyenne</option><option value="basse">basse</option></select></label>' +
      '<label class="mini">★ Importance<select id="i"><option value="haute">haute</option><option value="moyenne" selected>moyenne</option><option value="basse">basse</option></select></label></div>' +
      '<button class="btn primaire large" type="submit">Ajouter</button></form></section>' +
      '<section class="carte"><div class="onglets" role="tablist"><button type="button" role="tab" aria-pressed="' + (S.voirTaches === 'a-faire') + '" data-voir="a-faire">À faire (' + aFaire.length + ')</button><button type="button" role="tab" aria-pressed="' + (S.voirTaches === 'faites') + '" data-voir="faites">Faites (' + faites.length + ')</button></div>' +
      (liste.length ? '<div class="liste">' + liste.map((t) => '<div class="tache' + (t.fait ? ' faite' : '') + '"><button type="button" class="case" data-faite="' + esc(t.id) + '" aria-label="' + (t.fait ? 'Remettre à faire' : 'Marquer comme faite') + '">' + (t.fait ? '✓' : '') + '</button>' +
        '<div class="t-corps"><div class="t-texte' + (t.gras ? ' gras' : '') + '">' + (t.couleur ? '<span class="pastille" style="background:' + esc(t.couleur) + '"></span>' : '') + esc(t.texte) + '</div><div class="t-niveaux">' + niv(t, 'urgence') + niv(t, 'importance') + '</div><div class="sous petit">' + esc(T.quadrant(t)) + (T.noteeLe ? ' · 📝 ' + esc(T.noteeLe(t)) : '') + '</div></div>' +   // V0.40 : la date où elle a été notée
        '<button type="button" class="suppr" data-suppr-tache="' + esc(t.id) + '" aria-label="Supprimer">✕</button></div>').join('') + '</div>'
        : '<p class="sous">' + (S.voirTaches === 'faites' ? 'Rien de fait dans cette liste.' : 'Rien à faire dans cette liste.') + '</p>') + '</section>';
  };
  LIENS.taches = (z) => {
    $('#ajout-tache', z).addEventListener('submit', (e) => {
      e.preventDefault();
      const v = $('#nouvelle', z).value.trim(); if (!v) { $('#nouvelle', z).focus(); return; }
      E.taches.push(T.creer(v, { urgence: $('#u', z).value, importance: $('#i', z).value, origine: 'telephone', liste: S.liste }));
      sauver(); rendre(); const n = $('#nouvelle'); if (n) n.focus();
    });
    z.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const idx = (id) => E.taches.findIndex((t) => t.id === id);
      if (b.dataset.voir) { S.voirTaches = b.dataset.voir; rendre(); return; }
      if (b.dataset.liste) { S.liste = b.dataset.liste; S.voirTaches = 'a-faire'; rendre(); return; }
      if (b.dataset.niveau) { const i = idx(b.dataset.tache); if (i >= 0) { E.taches[i] = T.modifier(E.taches[i], { [b.dataset.niveau]: T.suivant(E.taches[i][b.dataset.niveau]) }); sauver(); rendre(); } return; }
      if (b.dataset.faite) { const i = idx(b.dataset.faite); if (i >= 0) { E.taches[i] = T.modifier(E.taches[i], { fait: !E.taches[i].fait }); sauver(); rendre(); } return; }
      if (b.dataset.supprTache) { const i = idx(b.dataset.supprTache); if (i >= 0 && await confirmer('Supprimer « ' + U.tronquer(E.taches[i].texte, 80) + ' » ? Elle sera aussi supprimée sur le PC au prochain échange.', 'Supprimer')) { E.taches[i] = T.modifier(E.taches[i], { supprime: true }); sauver(); rendre(); } }
    });
  };

  /* ---------- Chantier ---------- */
  const ligneCout = (c, i) => '<div class="cout"><input type="text" data-cout-lib="' + i + '" value="' + esc(c.libelle) + '" placeholder="Ex. location mini-pelle" aria-label="Coût ' + (i + 1) + ' : quoi">' +
    '<input type="text" inputmode="decimal" data-cout-mt="' + i + '" value="' + esc(c.montant === '' ? '' : String(c.montant)) + '" placeholder="€ HT" aria-label="Coût ' + (i + 1) + ' : montant HT"></div>';
  VUES.chantier = () => {
    if (!S.couts) S.couts = [{ libelle: '', montant: '' }, { libelle: '', montant: '' }];
    const fiches = E.chantiers.slice().sort((a, b) => b.creeLe.localeCompare(a.creeLe)).slice(0, 20);
    return '<section class="carte"><h1>Fiche chantier</h1><p class="sous">Les chiffres sont hors taxes. Le reste est calculé tout seul.</p>' +
      '<form id="form-chantier" class="formulaire">' +
      '<label>Client<input type="text" id="ch-client" maxlength="120" autocomplete="off"></label>' +
      '<label>Lieu<input type="text" id="ch-lieu" maxlength="160" autocomplete="off"></label>' +
      '<label>Date<input type="date" id="ch-date" value="' + new Date().toISOString().slice(0, 10) + '"></label>' +
      '<label>Prix pour le client (€ HT)<input type="text" inputmode="decimal" id="ch-prix" placeholder="Ex. 891"></label>' +
      '<fieldset><legend>Coûts (€ HT)</legend><div id="couts">' + S.couts.map(ligneCout).join('') + '</div><button type="button" class="btn texte" id="plus-cout">+ Ajouter un coût</button></fieldset>' +
      '<div class="reste" id="reste"></div>' +
      '<label>Notes<textarea id="ch-notes" rows="4" maxlength="8000" placeholder="Accès, matériel, ce qui reste à faire…"></textarea></label>' +
      '<button class="btn primaire large" type="submit">Garder la fiche</button></form></section>' +
      (fiches.length ? '<section class="carte"><h2>Fiches gardées</h2><div class="liste">' + fiches.map((c) => { const m = X.marge(c); return '<button type="button" class="element cliquable" data-voir-chantier="' + esc(c.id) + '"><div class="ligne-meta"><span>' + esc(c.date || jour(c.creeLe)) + '</span>' + badgeEtat(c) + '</div><div class="t-texte">' + esc(c.client || 'Client ?') + (c.lieu ? ' · ' + esc(c.lieu) : '') + '</div><div class="sous">Reste ' + euros(m.marge) + (m.taux !== null ? ' (' + m.taux + ' %)' : '') + '</div></button>'; }).join('') + '</div></section>' : '');
  };
  function lireCouts(z) { return S.couts.map((c, i) => ({ libelle: ($('[data-cout-lib="' + i + '"]', z) || {}).value || '', montant: ($('[data-cout-mt="' + i + '"]', z) || {}).value || '' })); }
  LIENS.chantier = (z) => {
    const majReste = () => {
      S.couts = lireCouts(z);
      const m = X.marge({ prixHT: $('#ch-prix', z).value, couts: S.couts });
      $('#reste', z).innerHTML = m.prix || m.couts ? 'Prix ' + euros(m.prix) + ' − coûts ' + euros(m.couts) + ' = <b>reste ' + euros(m.marge) + (m.taux !== null ? ' (' + m.taux + ' %)' : '') + '</b><br><span class="sous petit">Avant carburant, consommables et charges, sauf si tu les ajoutes.</span>' : '';
    };
    z.addEventListener('input', (e) => { if (e.target.closest('#form-chantier')) majReste(); });
    $('#plus-cout', z).addEventListener('click', () => { S.couts = lireCouts(z); S.couts.push({ libelle: '', montant: '' }); $('#couts', z).innerHTML = S.couts.map(ligneCout).join(''); const d = z.querySelectorAll('[data-cout-lib]'); d[d.length - 1].focus(); });
    $('#form-chantier', z).addEventListener('submit', (e) => {
      e.preventDefault();
      const client = $('#ch-client', z).value.trim(); const prix = $('#ch-prix', z).value.trim();
      if (!client && !prix) { $('#ch-client', z).focus(); toast('Indique au moins le client ou le prix.'); return; }
      const le = U.maintenant();
      const c = X.validerChantier({ id: U.uid('ch'), client, lieu: $('#ch-lieu', z).value.trim(), date: $('#ch-date', z).value, prixHT: prix, couts: lireCouts(z), notes: $('#ch-notes', z).value.trim(), creeLe: le, majLe: le, origine: 'telephone' });
      c.etat = 'a-envoyer';
      E.chantiers.push(c); S.couts = null; sauver();
      toast('Fiche gardée ✓'); rendre();
    });
    z.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-voir-chantier]'); if (!b) return;
      const c = E.chantiers.find((x) => x.id === b.dataset.voirChantier); if (!c) return;
      const m = X.marge(c);
      const fe = feuille(c.client || 'Fiche chantier', '<p><b>' + esc(c.lieu || '') + '</b> ' + esc(c.date || '') + '</p><p>Prix : ' + euros(m.prix) + ' HT<br>' + c.couts.map((x) => esc(x.libelle || 'coût') + ' : ' + euros(x.montant)).join('<br>') + '<br><b>Reste : ' + euros(m.marge) + (m.taux !== null ? ' (' + m.taux + ' %)' : '') + '</b></p>' +
        (c.notes ? '<p class="texte">' + esc(c.notes) + '</p>' : '') + '<p>' + badgeEtat(c) + '</p>' +
        (c.etat === 'a-envoyer' ? '<button type="button" class="btn danger" data-suppr>Supprimer la fiche</button>' : ''));
      const s = fe.corps.querySelector('[data-suppr]');
      if (s) s.addEventListener('click', async () => { if (await confirmer('Supprimer cette fiche chantier ?', 'Supprimer')) { E.chantiers = E.chantiers.filter((x) => x.id !== c.id); sauver(); fe.fermer(); rendre(); } });
    });
  };

  /* ---------- Échanges avec le PC ---------- */
  VUES.pc = () => {
    const nv = E.vrac.filter((x) => x.etat === 'a-envoyer').length; const nc = E.chantiers.filter((x) => x.etat === 'a-envoyer').length; const np = E.points.filter((x) => x.etat === 'a-envoyer').length;
    const nt = E.taches.filter((t) => !E.derniereSortie || String(t.majLe) > String(E.derniereSortie)).length;
    const ranges = E.vrac.filter((x) => x.etat === 'range').length + E.chantiers.filter((x) => x.etat === 'range').length + E.points.filter((x) => x.etat === 'range').length;
    return carteSynchro() + '<section class="carte"><h1>' + (R ? 'À la main, par fichier' : 'Échanges avec le PC') + '</h1><p class="sous">' + (R ? 'Utile sans réseau ou si le relais est en panne. ' : '') + 'Sans Internet : par <b>Partage à proximité</b> (Quick Share) ou par câble.</p>' +
      '<p>À envoyer : <b>' + nv + '</b> pensée(s) en vrac, <b>' + nc + '</b> fiche(s) chantier, <b>' + np + '</b> point(s) orange, <b>' + nt + '</b> tâche(s) nouvelle(s) ou modifiée(s).</p>' +
      '<button type="button" class="btn primaire large" id="envoyer">📤 Envoyer au PC</button>' +
      '<p class="sous petit">Choisis « Partage à proximité » puis ton PC. Sur le PC, glisse le fichier reçu dans MONIA. Le fichier sert aussi de sauvegarde : tout y est.</p></section>' +
      '<section class="carte"><h2>Recevoir du PC</h2><p class="sous">Sur le PC : MONIA › Mon téléphone › « Préparer le fichier pour le téléphone », puis envoie-le ici. Tes tâches seront à jour.</p>' +
      '<label class="btn second large">📥 Ouvrir le fichier du PC<input type="file" id="recevoir" accept=".json,.txt,application/json,text/plain" hidden></label>' +
      (E.derniereEntree ? '<p class="sous petit">Dernier fichier du PC : ' + jour(E.derniereEntree) + ' à ' + heure(E.derniereEntree) + '.</p>' : '') + '</section>' +
      '<section class="carte"><h2>Ce téléphone</h2>' +
      '<p class="sous">Tes notes restent dans ce téléphone, dans MONIA Poche. Personne d’autre n’y a accès ; elles ne vont sur le PC que par la synchro (ton relais et ton Drive) ou par tes envois de fichier.</p>' +
      (ranges ? '<button type="button" class="btn second" id="effacer-ranges">Effacer ce qui est rangé sur le PC (' + ranges + ')</button>' : '') +
      '<p class="sous petit">MONIA Poche ' + VERSION + ' · Pour l’installer : menu ⋮ de Chrome › « Ajouter à l’écran d’accueil ». Pour dicter sans Internet : clavier Google › Paramètres › Saisie vocale › hors connexion › Français.</p></section>';
  };
  function carteSynchro() {
    if (!R) return '<section class="carte"><h1>Synchro automatique</h1><p class="sous">Pas encore reliée. Sur le PC : MONIA › Mon téléphone › « Relier un téléphone », puis vise le QR code avec l’appareil photo de ce téléphone. Ensuite, tes notes partent toutes seules dès qu’il y a du réseau, et tes tâches reviennent.</p></section>';
    const j = (R.journal || []).slice(0, 8);
    const etat = !R.actif ? 'Coupée : rien ne part tout seul.' : etatSync === 'erreur' ? '⚠ En panne : ' + R.erreur + '.' : etatSync === 'hors-ligne' ? '📴 Pas de réseau : tout partira dès qu’il revient.' : R.dernier ? '✓ Dernier échange : ' + jour(R.dernier) + ' à ' + heure(R.dernier) + '.' : 'Premier échange dans un instant.';
    return '<section class="carte"><h1>Synchro automatique</h1>' +
      '<p class="sous">Par ton relais Google et ton Drive (Mon Drive › MONIA › poche), vers MONIA sur le PC. Rien d’autre.</p>' +
      '<p><b>' + esc(etat) + '</b></p>' +
      '<div class="rang"><button type="button" class="btn primaire" id="synchro-maintenant"' + (R.actif ? '' : ' disabled') + '>🔄 Synchroniser maintenant</button>' +
      (R.actif ? '<button type="button" class="btn second" id="synchro-couper">Couper</button>' : '<button type="button" class="btn primaire" id="synchro-reactiver">Réactiver</button>') + '</div>' +
      '<h2>Ce qui est passé</h2>' + (j.length ? '<div class="liste">' + j.map((x) => '<div class="element"><div class="ligne-meta"><span>' + jour(x.le) + ' · ' + heure(x.le) + '</span></div><p class="texte">' +
        (x.parti ? '📤 Parti : ' + esc(resumeParti(x.parti)) : '') + (x.parti && x.recu ? '<br>' : '') + (x.recu ? '📥 Reçu : ' + x.recu.taches + ' tâche(s) à jour, ' + x.recu.ranges + ' élément(s) rangé(s) sur le PC' : '') + '</p></div>').join('') + '</div>' : '<p class="sous">Rien n’est encore passé.</p>') +
      '<p class="sous petit"><button type="button" class="btn texte" id="synchro-delier">Délier ce téléphone</button> (oublie la clé ; tes notes restent ici).</p></section>';
  }

  async function envoyer() {
    const le = U.maintenant();
    const enAttente = (x) => x.etat !== 'range';
    const paquet = X.paquetVersPC({ le, version: VERSION, vrac: E.vrac.filter(enAttente), chantiers: E.chantiers.filter(enAttente), points: pointsAEnvoyer(), taches: E.taches });
    const nom = X.nomFichier('pc', le, '.txt');
    const fichier = new File([JSON.stringify(paquet)], nom, { type: 'text/plain' });
    let partage = false;
    try {
      if (navigator.canShare && navigator.canShare({ files: [fichier] })) { await navigator.share({ files: [fichier], title: 'MONIA Poche vers PC' }); partage = true; }
    } catch (e) {
      if (e && e.name === 'AbortError') { toast('Envoi annulé : rien n’a changé.'); return; }
    }
    if (!partage) {
      const url = URL.createObjectURL(fichier);
      const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast('Fichier enregistré dans Téléchargements : partage-le vers ton PC.');
    } else toast('Envoyé ✓ Sur le PC, glisse le fichier dans MONIA.');
    [E.vrac, E.chantiers, E.points].forEach((l) => l.forEach((x) => { if (x.etat === 'a-envoyer') x.etat = 'envoye'; }));
    E.derniereSortie = le; sauver(); rendre();
  }
  LIENS.pc = (z) => {
    const sm = $('#synchro-maintenant', z); if (sm) sm.addEventListener('click', () => echanger(true));
    const sc = $('#synchro-couper', z); if (sc) sc.addEventListener('click', () => { R.actif = false; ecrireRelais(); rendre(); toast('Synchro coupée : rien ne part tout seul.'); });
    const sr = $('#synchro-reactiver', z); if (sr) sr.addEventListener('click', () => { R.actif = true; ecrireRelais(); rendre(); echanger(true); });
    const sd = $('#synchro-delier', z);
    if (sd) sd.addEventListener('click', async () => {
      if (!(await confirmer('Délier ce téléphone ? Il oublie la clé du relais. Tes notes restent ici ; pour relier à nouveau, scanne le QR code du PC.', 'Délier'))) return;
      R = null; ecrireRelais(); etatSync = 'non-relie'; rendre(); toast('Téléphone délié.');
    });
    $('#envoyer', z).addEventListener('click', envoyer);
    $('#recevoir', z).addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      let lu;
      try { lu = X.lireVersPoche(JSON.parse(await f.text())); } catch (err) { lu = { ok: false, erreur: 'Fichier illisible.' }; }
      if (!lu.ok) { toast(lu.erreur); return; }
      const fu = T.fusionner(E.taches, lu.taches); E.taches = fu.taches;
      let ranges = 0;
      const marquer = (liste, ids, modifs) => liste.forEach((x) => { if (ids.includes(x.id) && x.etat !== 'range' && (!x.modifieLe || !modifs || modifs[x.id] === x.modifieLe)) { x.etat = 'range'; ranges++; } });   // V0.39 : une pensée corrigée n'est « rangée » que quand le PC a sa correction
      marquer(E.vrac, lu.recus.vrac, lu.recus.vracModifs || {}); marquer(E.chantiers, lu.recus.chantiers); marquer(E.points, lu.recus.points); allegerPoints();
      E.derniereEntree = U.maintenant(); sauver(); rendre();
      toast('Reçu du PC ✓ ' + (fu.ajoutees + fu.misesAJour) + ' tâche(s) mise(s) à jour, ' + ranges + ' élément(s) bien rangé(s) sur le PC.');
    });
    const ef = $('#effacer-ranges', z);
    if (ef) ef.addEventListener('click', async () => {
      if (!(await confirmer('Effacer de ce téléphone ce qui est déjà rangé sur le PC ? Ça reste sur le PC.', 'Effacer'))) return;
      E.vrac = E.vrac.filter((x) => x.etat !== 'range'); E.chantiers = E.chantiers.filter((x) => x.etat !== 'range'); E.points = E.points.filter((x) => x.etat !== 'range');
      sauver(); rendre();
    });
  };

  /* ---------- Point orange (améliorer MONIA Poche) ----------
     1.3 (MONIA V0.29.3) : comme dans MONIA et Kitchen (capture, masque, note, urgence, importance…) : voir poche/points.js. */
  F.pocheApp = { etat: () => E, sauver, feuille, toast, esc, ecran: () => ecran, nomEcran: () => (ECRANS.find(([id]) => id === ecran) || [, , ecran])[2], rendre };
  // Les points à envoyer, captures comprises, sans dépasser ≈ 1,2 Mo par envoi (le reste part au suivant).
  function pointsAEnvoyer () {
    let taille = 0
    return E.points.filter((x) => x.etat !== 'range').filter((x) => { const n = x.capture && x.capture.image ? x.capture.image.length : 0; if (taille && taille + n > 1200000) return false; taille += n; return true })
  }
  // Une fois rangés sur le PC, les points ne gardent plus leur image sur le téléphone (place).
  function allegerPoints () { E.points.forEach((x) => { if (x.etat === 'range' && x.capture && x.capture.image) x.capture = { largeur: x.capture.largeur, hauteur: x.capture.hauteur, masques: x.capture.masques || 0, envoyee: true } }) }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const f = document.querySelector('.feuille-fond'); if (f) f.remove(); } });

  /* ---------- Hors ligne ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  /* ---------- Relier ce téléphone (lien du QR code affiché par MONIA sur le PC) ---------- */
  function lireLienRelier(h) {
    const m = /^#relier=([A-Za-z0-9_-]{20,2000})$/.exec(h || '');
    if (!m) return null;
    try {
      const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
      const o = JSON.parse(atob(b64 + '==='.slice((b64.length + 3) % 4)));
      if (!o || o.v !== 1 || !RE_RELAIS.test(o.u) || !RE_CLE_RELAIS.test(o.c)) return null;
      return { u: o.u, c: o.c };
    } catch (e) { return null; }
  }
  const lienRelier = /^#relier=/.test(location.hash) ? lireLienRelier(location.hash) : null;
  if (/^#relier=/.test(location.hash)) {
    // La clé quitte tout de suite la barre d'adresse et l'historique.
    try { history.replaceState(null, '', location.pathname + location.search + '#pc'); } catch (e) { /* rien */ }
    ecran = 'pc';
  }
  rendre();
  if (lienRelier) {
    const fe = feuille('Relier ce téléphone ?', '<p>Ce téléphone enverra tout seul tes notes (pensées en vrac, tâches, fiches chantier, points orange) vers MONIA sur ton PC, par ton relais Google et ton Drive, dès qu’il a du réseau. Tes tâches reviendront du PC.</p>' +
      '<p class="sous">La clé reste dans ce téléphone. Tu peux couper ou délier à tout moment (écran PC).</p>' +
      '<div class="rang"><button type="button" class="btn second" data-non>Annuler</button><button type="button" class="btn primaire" data-oui>Relier</button></div>');
    fe.corps.querySelector('[data-non]').addEventListener('click', () => { fe.fermer(); toast('Rien n’a changé.'); });
    fe.corps.querySelector('[data-oui]').addEventListener('click', () => {
      const ancien = R;
      const hasard = (crypto.getRandomValues ? Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => x.toString(16).padStart(2, '0')).join('') : Math.random().toString(16).slice(2, 14));
      R = { u: lienRelier.u, c: lienRelier.c, appareil: (ancien && ancien.appareil) || ('tel-' + hasard), actif: true, journal: (ancien && ancien.journal) || [], dernier: null, erreur: null, signature: '', pcLe: '' };
      ecrireRelais(); fe.fermer(); rendre(); toast('Téléphone relié ✓ Première synchro…');
      echanger(true);
    });
  }

  /* ---------- Quand synchroniser ---------- */
  setTimeout(() => echanger(false), 1500);
  window.addEventListener('online', () => echanger(false));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) echanger(false); });
  setInterval(() => { if (!document.hidden) echanger(false); }, 2 * 60 * 1000);
})(globalThis.FORTOO);

/* ---- poche/points.js ---- */
/* MONIA Poche 1.3 (MONIA V0.29.3) — les points orange comme dans MONIA et Kitchen (demande du propriétaire du 19/12).
   - Capture de l'écran prise sur le téléphone AVANT la fenêtre : tes pensées, tâches, fiches et champs de saisie sont
     masqués (blocs) ; jointe par défaut (règle V3) ; « Masquer une zone » au doigt ; « Supprimer l'image ».
   - Note de 0 à 10, idée, urgence et importance (0 à 10 en couleurs), type, ce que j'attendais, contexte technique.
   - Le point part au PC avec le prochain envoi (capture comprise), et arrive dans le Centre des points orange.
   - « 🟠 Points orange partout » : un petit point dans le coin de chaque bouton, le temps d'une séance d'idées.
   Rien ne part vers une IA. */
(function (F) {
  'use strict';
  const A = F.pocheApp;
  const U = F.util;
  if (!A) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const BLOC = '█';
  const CLE_PARTOUT = 'monia-poche.points-partout';
  const LIBELLES = {
    urgence: { titre: 'Urgence de la correction', reperes: ['0 · quand tu veux', '5 · ces jours-ci', '10 · tout de suite'] },
    importance: { titre: 'Importance de l’amélioration', reperes: ['0 · négligeable', '5 · utile', '10 · prioritaire'] }
  };
  const CATEGORIES = [['bug', 'Un bug'], ['ergonomie', 'Une amélioration ergonomique'], ['suggestion', 'Une suggestion'], ['manquante', 'Une fonctionnalité manquante'], ['comprehension', 'Un problème de compréhension'], ['erreur-ia', 'Une erreur de l’IA ou du classement'], ['performance', 'Un problème de performance'], ['pepite', 'Un élément à conserver']];
  let dernierBouton = null;
  document.addEventListener('pointerdown', (e) => { const b = e.target.closest && e.target.closest('button'); if (b) dernierBouton = b; }, true);

  /* ---------- Capture de l'écran, sur le téléphone ---------- */
  function regles(liste) {
    let t = '';
    for (const r of liste) {
      if (r.selectorText) t += r.selectorText.split(',').map((x) => x.trim().replace(/^:root/, '.pcapture').replace(/^html/, '.pcapture').replace(/^body/, '.pcorps')).join(',') + '{' + r.style.cssText + '}\n';
      else if (r.cssRules && r.conditionText) t += '@media ' + r.conditionText + '{' + regles(r.cssRules) + '}\n';
    }
    return t;
  }
  function css() { let t = ''; for (const f of Array.from(document.styleSheets)) { try { t += regles(f.cssRules); } catch (e) { /* ignorée */ } } return t; }
  function masquer(racine) {
    const m = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT); const l = [];
    while (m.nextNode()) l.push(m.currentNode);
    l.forEach((n) => { n.nodeValue = n.nodeValue.replace(/\S/g, BLOC); });
  }
  async function capturer(cible) {
    try {
      const W = innerWidth; const H = innerHeight;
      const marque = cible && cible.closest && cible.closest('.element, .rang, .carte, label');
      if (marque) marque.classList.add('cible-signalee');
      const clone = document.body.cloneNode(true);
      if (marque) marque.classList.remove('cible-signalee');
      clone.querySelectorAll('.feuille-fond, #toast, script, iframe, video, audio, canvas').forEach((x) => x.remove());
      // Tes contenus : pensées, tâches, fiches (masqués à la source, comme dans MONIA).
      clone.querySelectorAll('[data-sensible], .liste, .t-texte, .texte').forEach(masquer);
      clone.querySelectorAll('input,textarea,select').forEach((c) => {
        if (c.type === 'checkbox' || c.type === 'radio') return;
        if (c.type === 'file') { c.remove(); return; }
        const v = c.value || '';
        c.setAttribute('value', v ? BLOC.repeat(Math.min(12, v.length)) : '');
        if (c.tagName === 'TEXTAREA') c.textContent = v ? BLOC.repeat(Math.min(24, v.length)) : '';
      });
      clone.querySelectorAll('img').forEach((i) => { if (!/^data:image\//.test(i.getAttribute('src') || '')) i.removeAttribute('src'); });
      const corps = document.createElement('div');
      corps.className = 'pcorps';
      while (clone.firstChild) corps.appendChild(clone.firstChild);
      const html = new XMLSerializer().serializeToString(corps);
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><foreignObject x="0" y="0" width="100%" height="100%">' +
        '<div xmlns="http://www.w3.org/1999/xhtml" class="pcapture" style="width:' + W + 'px;height:' + H + 'px;overflow:hidden;position:relative;background:#0d1124;color:#eef0fa;font-family:system-ui,sans-serif">' +
        '<style>' + css().replace(/&/g, '&amp;').replace(/</g, '&lt;') + '.cible-signalee{outline:3px solid #F08A3C;outline-offset:3px;border-radius:12px}.pcorps .tete,.pcorps .nav,.pcorps .point-orange{position:absolute}</style>' +
        '<div style="transform:translateY(-' + scrollY + 'px)">' + html + '</div></div></foreignObject></svg>';
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await img.decode();
      const e = Math.min(1.6, 720 / W); const c = document.createElement('canvas');
      c.width = Math.round(W * e); c.height = Math.round(H * e);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0d1124'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return { image: c.toDataURL('image/jpeg', 0.72), largeur: c.width, hauteur: c.height, masques: 0, methode: 'dom-svg-canvas' };
    } catch (e) {
      return { image: null, raison: 'La capture n’a pas pu être faite sur ce téléphone.' };
    }
  }

  /* ---------- Masquer une zone à la main ---------- */
  function editeurMasques(capture, zone, fini) {
    const img = new Image();
    img.src = capture.image;
    img.decode().then(() => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight; c.className = 'pt-masquage';
      c.setAttribute('aria-label', 'Glisse le doigt pour masquer une zone');
      const ctx = c.getContext('2d'); const rects = [];
      const dessiner = (tmp) => { ctx.drawImage(img, 0, 0); ctx.fillStyle = '#111'; rects.concat(tmp ? [tmp] : []).forEach((r) => ctx.fillRect(r.x, r.y, r.w, r.h)); };
      let d = null;
      const pos = (ev) => { const b = c.getBoundingClientRect(); return { x: (ev.clientX - b.left) * c.width / b.width, y: (ev.clientY - b.top) * c.height / b.height }; };
      const rect = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) });
      c.addEventListener('pointerdown', (ev) => { d = pos(ev); c.setPointerCapture(ev.pointerId); ev.preventDefault(); });
      c.addEventListener('pointermove', (ev) => { if (d) dessiner(rect(d, pos(ev))); });
      c.addEventListener('pointerup', (ev) => { if (!d) return; const r = rect(d, pos(ev)); d = null; if (r.w > 4 && r.h > 4) rects.push(r); dessiner(); });
      dessiner();
      zone.innerHTML = '<p class="sous">Glisse le doigt sur ce qu’il faut cacher.</p>';
      zone.appendChild(c);
      const barre = document.createElement('div');
      barre.className = 'rang';
      barre.innerHTML = '<button type="button" class="btn second" data-pt-annuler>Annuler le dernier masque</button><button type="button" class="btn primaire" data-pt-fini>Terminer le masquage</button>';
      zone.appendChild(barre);
      barre.querySelector('[data-pt-annuler]').addEventListener('click', () => { rects.pop(); dessiner(); });
      barre.querySelector('[data-pt-fini]').addEventListener('click', () => { capture.image = c.toDataURL('image/jpeg', 0.72); capture.masques = (capture.masques || 0) + rects.length; fini(); });
    });
  }

  /* ---------- Le formulaire (comme dans MONIA) ---------- */
  function continuum(cle) {
    const L = LIBELLES[cle];
    let b = '';
    for (let i = 0; i <= 10; i++) b += '<button type="button" class="pt-n pt-c' + i + '" role="radio" aria-checked="false" aria-label="' + i + ' sur 10" data-pt-n="' + i + '">' + i + '</button>';
    return '<div class="pt-continuum" data-pt-continuum="' + cle + '" data-valeur=""><div class="pt-titre">' + L.titre + ' <output>Non renseignée</output></div>' +
      '<div class="pt-graduation" role="radiogroup" aria-label="' + L.titre + ', de 0 à 10">' + b + '</div>' +
      '<div class="pt-reperes"><span>' + L.reperes[0] + '</span><span>' + L.reperes[1] + '</span><span>' + L.reperes[2] + '</span></div>' +
      '<button type="button" class="pt-sans" aria-pressed="true">Je ne réponds pas</button></div>';
  }
  function fixer(el, v) {
    el.dataset.valeur = v === null ? '' : String(v);
    el.querySelector('output').textContent = v === null ? 'Non renseignée' : v + '/10';
    el.querySelectorAll('.pt-n').forEach((b) => { const n = Number(b.dataset.ptN); b.setAttribute('aria-checked', String(n === v)); b.classList.toggle('pt-avant', v !== null && n <= v); });
    el.querySelector('.pt-sans').setAttribute('aria-pressed', String(v === null));
  }
  const lire = (racine, cle) => { const el = racine.querySelector('[data-pt-continuum="' + cle + '"]'); return el && el.dataset.valeur !== '' ? Number(el.dataset.valeur) : null; };
  function contexte() {
    const ua = navigator.userAgent;
    return { application: 'MONIA Poche', version: '1.3.0', ecran: A.nomEcran(), fenetre: innerWidth + '×' + innerHeight, navigateur: /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome/.test(ua) ? 'Chrome' : /Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'autre', systeme: /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : 'autre', installee: matchMedia('(display-mode: standalone)').matches ? 'oui' : 'non' };
  }

  async function ouvrir(pointId, titre) {
    const cible = dernierBouton;
    const capture = await capturer(cible);
    const ecran = A.nomEcran(); const ctx = contexte(); const esc = A.esc;
    const nom = String(titre || '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Tout l’écran';
    const fe = A.feuille('Améliorer MONIA Poche',
      '<p class="pt-ou"><span class="sous">Où ?</span> <b>' + esc(nom) + '</b> <span class="sous">· écran « ' + esc(ecran) + ' »</span></p>' +
      '<div class="pt-champ"><span>Ta note pour cet endroit, de 0 à 10</span><div class="notes" role="group" aria-label="Note de 0 à 10">' + Array.from({ length: 11 }, (_, i) => '<button type="button" data-pt-note="' + i + '">' + i + '</button>').join('') + '</div>' +
      '<div class="pt-reperes"><span>0 : pas du tout</span><span>10 : parfait</span></div></div>' +
      '<label class="pt-champ"><span>Ton idée pour l’améliorer</span><textarea class="grand" rows="4" data-pt-idee placeholder="Ex. : le bouton est trop petit, je le voudrais deux fois plus grand."></textarea></label>' +
      '<p class="sous petit">Pour dicter : le micro 🎤 du clavier.</p>' +
      continuum('urgence') + continuum('importance') +
      '<details class="pt-capture"><summary>Capture de l’écran : <span data-pt-resume></span></summary><div data-pt-zone></div></details>' +
      '<details class="pt-plus"><summary>Plus de détails (facultatif)</summary>' +
        '<div class="pt-champ"><span>Type de retour</span><div class="pt-choix">' + CATEGORIES.map(([id, n]) => '<button type="button" data-pt-cat="' + id + '">' + esc(n) + '</button>').join('') + '</div></div>' +
        '<label class="pt-champ"><span>Ce que j’attendais</span><textarea rows="3" data-pt-attendu placeholder="Ex. : un bouton deux fois plus grand."></textarea></label>' +
        '<details><summary>Contexte technique joint</summary><pre class="pt-code">' + esc(Object.entries(ctx).map(([k, v]) => k + ' : ' + v).join('\n')) + '</pre>' +
        '<label class="pt-case"><input type="checkbox" data-pt-ctx checked> Joindre ces informations techniques (aucun contenu personnel)</label></details>' +
      '</details>' +
      '<div class="rang"><button type="button" class="btn second" data-pt-partout>' + (partout() ? '🟠 Points partout : Terminer' : '🟠 Points orange partout') + '</button><button type="button" class="btn primaire" data-pt-envoyer>✓ Envoyer</button></div>' +
      '<p class="sous petit">Il part au PC avec le prochain envoi, capture comprise si la case est cochée, et arrive dans ton Centre des points orange.</p>');
    const c = fe.corps;
    const zone = c.querySelector('[data-pt-zone]'); const resume = c.querySelector('[data-pt-resume]');
    const joint = () => !!(capture && capture.image && c.querySelector('[data-pt-joindre]') && c.querySelector('[data-pt-joindre]').checked);
    const resumer = () => { resume.textContent = capture && capture.image ? (joint() ? 'jointe' : 'non jointe') : 'aucune'; };
    const rendreCapture = () => {
      if (!capture || !capture.image) { zone.innerHTML = '<p class="sous">' + esc((capture && capture.raison) || 'Aucune capture.') + ' Le formulaire fonctionne sans image.</p>'; resumer(); return; }
      zone.innerHTML = '<img class="pt-apercu" alt="Aperçu de la capture, tes contenus masqués" src="' + capture.image + '">' +
        '<label class="pt-case"><input type="checkbox" data-pt-joindre checked><span><b>Joindre cette capture</b><br><span class="sous petit">Cochée par défaut (règle V3). Tes pensées, tâches et fiches sont masquées (blocs). Décoche pour un écran sensible.</span></span></label>' +
        '<div class="rang"><button type="button" class="btn second" data-pt-masquer>Masquer une zone</button><button type="button" class="btn second" data-pt-supprimer>Supprimer l’image</button></div>' +
        (capture.masques ? '<p class="sous petit">' + capture.masques + ' zone(s) masquée(s) à la main.</p>' : '');
      zone.querySelector('[data-pt-masquer]').addEventListener('click', () => editeurMasques(capture, zone, rendreCapture));
      zone.querySelector('[data-pt-supprimer]').addEventListener('click', () => { capture.image = null; capture.raison = 'Image supprimée.'; rendreCapture(); });
      zone.querySelector('[data-pt-joindre]').addEventListener('change', resumer);
      resumer();
    };
    rendreCapture();
    let note = null; let categorie = null;
    c.querySelectorAll('[data-pt-note]').forEach((b) => b.addEventListener('click', () => { note = Number(b.dataset.ptNote); c.querySelectorAll('[data-pt-note]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }));
    c.querySelectorAll('[data-pt-cat]').forEach((b) => b.addEventListener('click', () => { categorie = b.dataset.ptCat; c.querySelectorAll('[data-pt-cat]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }));
    c.querySelectorAll('.pt-continuum').forEach((el) => {
      el.querySelectorAll('.pt-n').forEach((b) => b.addEventListener('click', () => fixer(el, Number(b.dataset.ptN))));
      el.querySelector('.pt-sans').addEventListener('click', () => fixer(el, null));
    });
    c.querySelector('[data-pt-partout]').addEventListener('click', () => { fe.fermer(); basculerPartout(!partout()); });
    c.querySelector('[data-pt-envoyer]').addEventListener('click', () => {
      const texte = c.querySelector('[data-pt-idee]').value.trim().slice(0, 5000);
      const attendu = c.querySelector('[data-pt-attendu]').value.trim().slice(0, 4000);
      const urgence = lire(c, 'urgence'); const importance = lire(c, 'importance');
      if (!texte && !attendu && note === null && urgence === null && importance === null && !categorie) { A.toast('Donne au moins une note ou écris ton idée.'); return; }
      const p = { id: U.uid('rt'), point: pointId || 'poche.' + A.ecran() + '.ecran', titre: nom, note, texte, attendu, categorie: categorie || 'suggestion', urgence, importance, ecran: A.ecran(), le: U.maintenant(), etat: 'a-envoyer', contexte: c.querySelector('[data-pt-ctx]').checked ? ctx : null };
      if (joint()) p.capture = { image: capture.image, largeur: capture.largeur, hauteur: capture.hauteur, masques: capture.masques || 0, methode: 'dom-svg-canvas' };
      A.etat().points.push(p);
      A.sauver(); fe.fermer(); A.rendre();
      merci(p);
    });
  }
  function merci(p) {
    const fe = A.feuille('Merci !', '<div class="pt-merci"><svg viewBox="0 0 120 120" aria-hidden="true" width="96" height="96"><circle cx="60" cy="60" r="54" fill="#E3C58A"/><circle cx="60" cy="60" r="54" fill="none" stroke="#B88E46" stroke-width="4"/><circle cx="42" cy="50" r="6" fill="#171D3C"/><circle cx="78" cy="50" r="6" fill="#171D3C"/><circle cx="32" cy="70" r="7" fill="#F08A4B" opacity=".55"/><circle cx="88" cy="70" r="7" fill="#F08A4B" opacity=".55"/><path d="M38 72 Q60 96 82 72" fill="none" stroke="#171D3C" stroke-width="6" stroke-linecap="round"/></svg>' +
      '<p><b>Ton idée est bien gardée.</b></p><p class="sous">Elle part au PC avec le prochain envoi' + (p.note !== null ? ', avec ta note de ' + p.note + '/10' : '') + ', et arrive dans ton Centre des points orange.</p>' +
      '<div class="rang"><button type="button" class="btn primaire" data-ok>Fermer</button></div></div>');
    fe.corps.querySelector('[data-ok]').addEventListener('click', fe.fermer);
  }

  /* ---------- « 🟠 Points orange partout » ---------- */
  const partout = () => { try { return localStorage.getItem(CLE_PARTOUT) === 'oui'; } catch (e) { return false; } };
  function basculerPartout(v) {
    try { localStorage.setItem(CLE_PARTOUT, v ? 'oui' : 'non'); } catch (e) { /* rien */ }
    A.rendre(); decorer();
    A.toast(v ? '🟠 Un petit point dans le coin de chaque bouton : touche-le pour donner ton idée.' : 'Points orange partout : terminé.');
  }
  const slug = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'bouton';
  function decorer() {
    const actif = partout();
    document.documentElement.classList.toggle('points-partout', actif);
    let bandeau = $('#bandeau-points');
    if (actif && !bandeau) {
      bandeau = document.createElement('div');
      bandeau.id = 'bandeau-points'; bandeau.className = 'pt-bandeau';
      bandeau.innerHTML = '<span>🟠 Demandes d’amélioration : touche un <b>●</b> à côté de ce que tu veux changer.</span><button type="button" data-pt-fin>Terminer</button>';
      document.body.insertBefore(bandeau, $('#contenu'));
      bandeau.querySelector('[data-pt-fin]').addEventListener('click', () => basculerPartout(false));
    }
    if (!actif) { if (bandeau) bandeau.remove(); document.querySelectorAll('.pt-mini').forEach((x) => x.remove()); document.querySelectorAll('.pt-porte').forEach((x) => x.classList.remove('pt-porte')); return; }
    for (const b of document.querySelectorAll('#contenu button, #nav button, .tete button')) {
      if (b.classList.contains('point-orange') || b.classList.contains('fermer') || b.querySelector('.pt-mini') || b.closest('.feuille-fond')) continue;
      const nom = (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const mini = document.createElement('span');
      mini.className = 'pt-mini'; mini.setAttribute('role', 'button'); mini.tabIndex = 0; mini.textContent = '●';
      mini.dataset.ptCible = 'poche.' + A.ecran() + '.' + slug(nom); mini.dataset.ptNom = nom;
      mini.setAttribute('aria-label', 'Améliorer « ' + nom + ' »');
      b.classList.add('pt-porte'); b.appendChild(mini);
    }
  }
  document.addEventListener('click', (e) => {
    const m = e.target.closest && e.target.closest('.pt-mini');
    if (!m) return;
    e.preventDefault(); e.stopPropagation();
    dernierBouton = m.parentElement || m;
    ouvrir(m.dataset.ptCible, 'Bouton « ' + m.dataset.ptNom + ' »');
  }, true);
  let attente = 0;
  new MutationObserver(() => { if (!partout()) return; clearTimeout(attente); attente = setTimeout(decorer, 30); }).observe(document.body, { childList: true, subtree: true });

  /* ---------- Le gros point orange flottant ---------- */
  $('#point-orange').addEventListener('click', () => ouvrir(null, ''));
  setTimeout(decorer, 300);
  F.pochePoints = { ouvrir, capturer, decorer, basculerPartout, partout };
})(globalThis.FORTOO);
