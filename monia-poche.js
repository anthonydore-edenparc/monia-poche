/* MONIA Poche — fichier construit par tools/build-poche.mjs. Ne pas modifier ici : modifier poche/app.js ou src/core/. */
/* ---- src/core/util.js ---- */
/* FORTOO — utilitaires purs (sans accès au DOM ni au stockage).
   Chargé en premier. Tout le code FORTOO vit dans l'espace de noms globalThis.FORTOO. */
(function (F) {
  'use strict';

  F.APP = 'MONIA Poste de pilotage';
  F.VERSION = '0.28.0';
  F.VERSION_CODE = 38;          // à augmenter à chaque livraison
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
      date: jour(t.date), garderSurPC: t.garderSurPC === true
    };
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
      vrac: (o.vrac || []).map((v) => ({ id: v.id, texte: v.texte, le: v.le })),
      chantiers: (o.chantiers || []).map((c) => Object.assign({}, c)),
      points: (o.points || []).map((p) => ({ id: p.id, note: p.note, texte: p.texte, ecran: p.ecran, le: p.le })),
      taches: (o.taches || []).map((t) => Object.assign({}, t))
    };
  };
  X.lireVersPC = function (obj) {
    if (!obj || obj.format !== X.VERS_PC) return { ok: false, erreur: 'Ce fichier ne vient pas de MONIA Poche.' };
    if (obj.schemaVersion > X.SCHEMA) return { ok: false, erreur: 'Fichier créé par une version plus récente de MONIA Poche : mets MONIA à jour sur le PC.' };
    const vrac = (Array.isArray(obj.vrac) ? obj.vrac : []).filter((v) => v && RE_ID.test(v.id || '') && date(v.le) && String(v.texte || '').trim())
      .map((v) => ({ id: v.id, texte: txt(v.texte, 20000).trim(), le: v.le }));
    const chantiers = (Array.isArray(obj.chantiers) ? obj.chantiers : []).map(X.validerChantier).filter(Boolean);
    const points = (Array.isArray(obj.points) ? obj.points : []).filter((p) => p && RE_ID.test(p.id || '') && date(p.le) && String(p.texte || '').trim())
      .map((p) => ({ id: p.id, note: Number.isInteger(p.note) && p.note >= 0 && p.note <= 10 ? p.note : null, texte: txt(p.texte, 5000).trim(), ecran: txt(p.ecran, 60) || 'poche', le: p.le }));
    const taches = (Array.isArray(obj.taches) ? obj.taches : []).map(F.taches.valider).filter(Boolean);
    return { ok: true, le: date(obj.le) || U.maintenant(), vrac, chantiers, points, taches };
  };

  /* Range un fichier du téléphone dans l'état du PC (sans doublon). Renvoie ce qui a été ajouté. */
  X.appliquerSurPC = function (etat, lu, maintenant) {
    const le = maintenant || U.maintenant();
    const bilan = { vrac: 0, chantiers: 0, points: 0, tachesAjoutees: 0, tachesMisesAJour: 0, conversationId: null };
    etat.vracPoche = etat.vracPoche || []; etat.chantiers = etat.chantiers || []; etat.taches = etat.taches || [];
    // Pensées en vrac : une conversation « Pensées en vrac du téléphone » par jour d'arrivée, pour les retrouver dans Ma mémoire.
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
      const r = F.retours.creer({ pointId: 'poche.' + (p.ecran || 'telephone'), pointNom: 'MONIA Poche — ' + (p.ecran || 'téléphone'), ecran: 'poche', observe: p.texte, satisfaction: p.note });
      r.id = p.id; r.le = p.le; r.application = 'MONIA Poche'; r.contexteTechnique = { appareil: 'téléphone (MONIA Poche)' };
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
      recus: { vrac: (etat.vracPoche || []).map((v) => v.id), chantiers: (etat.chantiers || []).map((c) => c.id), points: (etat.retours || []).filter((r) => r.ecran === 'poche').map((r) => r.id) }
    };
  };
  X.lireVersPoche = function (obj) {
    if (!obj || obj.format !== X.VERS_POCHE) return { ok: false, erreur: 'Ce fichier ne vient pas de MONIA sur le PC.' };
    if (obj.schemaVersion > X.SCHEMA) return { ok: false, erreur: 'Fichier créé par une version plus récente de MONIA : mets MONIA Poche à jour.' };
    const ids = (l) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string' && RE_ID.test(x)) : []);
    const r = obj.recus || {};
    return { ok: true, le: date(obj.le) || U.maintenant(), taches: (Array.isArray(obj.taches) ? obj.taches : []).map(F.taches.valider).filter(Boolean), recus: { vrac: ids(r.vrac), chantiers: ids(r.chantiers), points: ids(r.points) } };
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
  const VERSION = '1.2.1';   // 1.2.1 : Kitchen à côté (…/cuisine/), hors du cache de MONIA Poche ; 1.1 : listes Tâches, Achats, Ventes, À planifier ; 1.2 : synchro automatique (relais Google), jour des tâches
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
    const paquet = X.paquetVersPC({ le, version: VERSION, vrac: E.vrac.filter(enAttente), chantiers: E.chantiers.filter(enAttente), points: E.points.filter(enAttente), taches: E.taches });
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
          const marquer = (liste, ids) => liste.forEach((x) => { if (ids.includes(x.id) && x.etat !== 'range') { x.etat = 'range'; ranges++; } });
          marquer(E.vrac, lu.recus.vrac); marquer(E.chantiers, lu.recus.chantiers); marquer(E.points, lu.recus.points);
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
        (v.etat === 'a-envoyer' ? '<div class="rang"><button type="button" class="btn texte" data-modif-vrac="' + esc(v.id) + '">Modifier</button><button type="button" class="btn texte" data-suppr-vrac="' + esc(v.id) + '">Supprimer</button></div>' : '') + '</div>').join('') + '</div></section>' : '');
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
        const fe = feuille('Modifier', '<textarea class="grand" rows="8" data-t>' + esc(v.texte) + '</textarea><button type="button" class="btn primaire large" data-ok>Enregistrer</button>');
        fe.corps.querySelector('[data-ok]').addEventListener('click', () => { const t = fe.corps.querySelector('[data-t]').value.trim(); if (t) { v.texte = t; sauver(); } fe.fermer(); rendre(); });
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
        '<div class="t-corps"><div class="t-texte' + (t.gras ? ' gras' : '') + '">' + (t.couleur ? '<span class="pastille" style="background:' + esc(t.couleur) + '"></span>' : '') + esc(t.texte) + '</div><div class="t-niveaux">' + niv(t, 'urgence') + niv(t, 'importance') + '</div><div class="sous petit">' + esc(T.quadrant(t)) + '</div></div>' +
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
    const paquet = X.paquetVersPC({ le, version: VERSION, vrac: E.vrac.filter(enAttente), chantiers: E.chantiers.filter(enAttente), points: E.points.filter(enAttente), taches: E.taches });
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
      const marquer = (liste, ids) => liste.forEach((x) => { if (ids.includes(x.id) && x.etat !== 'range') { x.etat = 'range'; ranges++; } });
      marquer(E.vrac, lu.recus.vrac); marquer(E.chantiers, lu.recus.chantiers); marquer(E.points, lu.recus.points);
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

  /* ---------- Point orange (améliorer MONIA Poche) ---------- */
  $('#point-orange').addEventListener('click', () => {
    let note = null;
    const fe = feuille('Point orange', '<p class="sous">Ce qui te plaît ou pas ici (écran « ' + esc(ECRANS.find(([id]) => id === ecran)[2]) + ' »), et ton idée. Il partira au PC avec le prochain envoi.</p>' +
      '<div class="notes" role="group" aria-label="Note de 0 à 10">' + Array.from({ length: 11 }, (_, i) => '<button type="button" data-note="' + i + '">' + i + '</button>').join('') + '</div>' +
      '<textarea class="grand" rows="5" data-t placeholder="Ton idée d’amélioration…"></textarea><button type="button" class="btn primaire large" data-ok>Garder</button>');
    fe.corps.querySelector('.notes').addEventListener('click', (e) => { const b = e.target.closest('[data-note]'); if (!b) return; note = Number(b.dataset.note); fe.corps.querySelectorAll('[data-note]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    fe.corps.querySelector('[data-ok]').addEventListener('click', () => {
      const t = fe.corps.querySelector('[data-t]').value.trim();
      if (!t) { toast('Écris ton idée.'); return; }
      E.points.push({ id: U.uid('rt'), note, texte: t.slice(0, 5000), ecran, le: U.maintenant(), etat: 'a-envoyer' });
      sauver(); fe.fermer(); rendre(); toast('Point orange gardé ✓ Merci !');
    });
  });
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
