/* Série 21 · stockage
   - copie locale immédiate (localStorage) ;
   - dépôt GitHub privé pour les plans (lecture) et les séances (écriture à la soumission) ;
   - file d'attente hors ligne rejouée au retour du réseau.
   Le jeton reste dans le localStorage du téléphone, jamais dans le code. */
var Store = (function () {
  var LS = window.localStorage, API = "https://api.github.com";
  var DEF_REPO = "dasilvamark15-collab/serie21-data";
  var K = { token: "serie21-token", repo: "serie21-repo", cache: "serie21-cache", out: "serie21-outbox", cur: "serie21-cur" };

  function jget(k, d) { try { var v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { LS.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return ("0" + n).slice(-2); }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function enc(s) { return btoa(unescape(encodeURIComponent(s))); }
  function dec(b) { return decodeURIComponent(escape(atob(String(b).replace(/\s/g, "")))); }

  function cfg() { return { token: (LS.getItem(K.token) || "").trim(), repo: (LS.getItem(K.repo) || DEF_REPO).trim() }; }
  function setCfg(token, repo) {
    try { if (token) LS.setItem(K.token, token.trim()); else LS.removeItem(K.token); LS.setItem(K.repo, (repo || DEF_REPO).trim()); } catch (e) {}
  }

  // ---- API GitHub (Contents) ----
  function api(method, path, body) {
    var c = cfg();
    if (!c.token) { var e = new Error("Pas de jeton"); e.code = "notoken"; return Promise.reject(e); }
    return fetch(API + "/repos/" + c.repo + "/contents/" + path, {
      method: method, cache: "no-store",
      headers: { Authorization: "Bearer " + c.token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) { var e = new Error("GitHub " + r.status); e.status = r.status; throw e; }
      return r.json();
    });
  }

  // cache : { chemin: { sha, data } }
  function cache() { return jget(K.cache, {}); }
  function cacheSet(path, sha, data) { var c = cache(); if (sha) c[path] = { sha: sha, data: data }; else delete c[path]; jset(K.cache, c); }

  // lit un fichier JSON ; hors ligne, renvoie la copie en cache
  function get(path) {
    return api("GET", path).then(function (r) {
      if (!r) { cacheSet(path, null); return null; }
      var data = JSON.parse(dec(r.content));
      cacheSet(path, r.sha, data);
      return data;
    }, function (e) {
      var c = cache()[path];
      if (c) return c.data;
      throw e;
    });
  }

  // petits fichiers à la racine (profil, exercices créés, avis) : ce qui attend d'être envoyé, sinon la copie en cache
  function doc(path) { var o = outbox()[path]; if (o) return o.data; var c = cache()[path]; return c ? c.data : null; }
  function loadDocs() { return Promise.all(["profil.json", "exercices.json", "avis.json"].map(function (p) { return pending(p) ? null : get(p).catch(function () {}); })); }

  // liste un dossier : [{name, sha}] (null si le dossier n'existe pas)
  function ls(dir) {
    return api("GET", dir).then(function (r) {
      return Array.isArray(r) ? r.filter(function (f) { return f.type === "file"; }).map(function (f) { return { name: f.name, sha: f.sha }; }) : [];
    });
  }

  // ---- envoi : file d'attente { chemin: { v, data } } ----
  var seq = Date.now(), busy = {};
  function outbox() { return jget(K.out, {}); }
  function pending(path) { return !!outbox()[path]; }
  function put(path, data) {
    var o = outbox(); o[path] = { v: ++seq, data: data }; jset(K.out, o);
    return send(path);
  }
  function send(path) {
    if (busy[path]) return busy[path].then(function () { return pending(path) ? send(path) : true; });
    var o = outbox()[path]; if (!o) return Promise.resolve(true);
    var id = path.split("/").pop().replace(/\.json$/, "");
    if (o.data === null) return del(path, o);
    function attempt(sha, retry) {
      var body = { message: (path.indexOf("plans/") === 0 ? "Plan " : path.indexOf("/") < 0 ? "Réglages " : "Séance ") + id,content: enc(JSON.stringify(o.data, null, 1) + "\n") };
      if (sha) body.sha = sha;
      return api("PUT", path, body).then(function (r) {
        cacheSet(path, r && r.content ? r.content.sha : sha, o.data);
        var cur = outbox(); if (cur[path] && cur[path].v === o.v) { delete cur[path]; jset(K.out, cur); }
        return true;
      }, function (e) {
        // fichier modifié ailleurs ou sha inconnu : on relit le sha et on réessaie une fois
        if (retry && (e.status === 409 || e.status === 422)) {
          return api("GET", path).then(function (r) { return attempt(r ? r.sha : null, false); });
        }
        throw e;
      });
    }
    var c = cache()[path];
    var p = attempt(c ? c.sha : null, true).then(function (ok) { delete busy[path]; return ok; }, function (e) { delete busy[path]; throw e; });
    busy[path] = p.catch(function () {});
    return p;
  }
  // suppression d'un fichier (séance) : DELETE avec son sha ; déjà absent = réussi
  function del(path, o) {
    function attempt(sha, retry) {
      var go = sha ? Promise.resolve(sha) : api("GET", path).then(function (r) { return r ? r.sha : null; });
      return go.then(function (s) {
        if (!s) return true;
        return api("DELETE", path, { message: "Suppression " + path.split("/").pop().replace(/\.json$/, ""), sha: s }).then(function () { return true; }, function (e) {
          if (retry && (e.status === 409 || e.status === 422)) return attempt(null, false);
          throw e;
        });
      });
    }
    var c = cache()[path];
    var p = attempt(c ? c.sha : null, true).then(function () {
      cacheSet(path, null);
      var cur = outbox(); if (cur[path] && cur[path].v === o.v) { delete cur[path]; jset(K.out, cur); }
      delete busy[path]; return true;
    }, function (e) { delete busy[path]; throw e; });
    busy[path] = p.catch(function () {});
    return p;
  }
  function remove(path) { cacheSet(path, cache()[path] ? cache()[path].sha : null, null); return put(path, null); }
  function flushAll() {
    var keys = Object.keys(outbox()), p = Promise.resolve(), sent = 0;
    keys.forEach(function (k) { p = p.then(function () { return send(k).then(function () { sent++; }, function () {}); }); });
    return p.then(function () { return { sent: sent, left: Object.keys(outbox()).length }; });
  }

  // ---- séances ----
  function local(includeOut) {
    var c = cache(), o = outbox(), m = {};
    Object.keys(c).forEach(function (k) { if (k.indexOf("sessions/") === 0) m[k] = c[k].data; });
    if (includeOut) Object.keys(o).forEach(function (k) { if (k.indexOf("sessions/") === 0) { if (o[k].data === null) delete m[k]; else m[k] = o[k].data; } });
    Object.keys(m).forEach(function (k) { if (m[k] === null) delete m[k]; });
    return Object.keys(m).map(function (k) { return { id: k.slice(9).replace(/\.json$/, ""), d: m[k] || {} }; });
  }
  // toutes les séances du dépôt ; ne retélécharge que les fichiers modifiés
  function listSessions() {
    return ls("sessions").then(function (files) {
      var c = cache(), seen = {};
      var jobs = files.filter(function (f) { return /\.json$/.test(f.name); }).map(function (f) {
        var p = "sessions/" + f.name; seen[p] = 1;
        return c[p] && c[p].sha === f.sha ? null : get(p);
      }).filter(Boolean);
      return Promise.all(jobs).then(function () {
        var c2 = cache(); Object.keys(c2).forEach(function (k) { if (k.indexOf("sessions/") === 0 && !seen[k]) delete c2[k]; }); jset(K.cache, c2);
        return local(true);
      });
    }, function () { return local(true); });
  }

  // ---- plans ----
  function cachedPlan(date) { var c = cache()["plans/" + date + ".json"]; return c ? c.data : null; }
  function addDays(s, n) { var p = s.split("-"); return ymd(new Date(+p[0], +p[1] - 1, +p[2] + n)); }
  // plan du jour ; sinon le plus récent des 3 derniers jours pas encore fait ; sinon rien
  function pickPlan(day, names) {
    var dates = names.map(function (n) { return n.replace(/\.json$/, ""); }).filter(function (d) { return /^\d{4}-\d\d-\d\d$/.test(d); }).sort();
    if (dates.indexOf(day) >= 0) return day;
    var done = {}; local(true).forEach(function (x) { if (x.d && x.d.sub) done[x.id] = 1; });
    var min = addDays(day, -3);
    var c = dates.filter(function (d) { return d < day && d >= min && !done[d]; });
    return c.length ? c[c.length - 1] : null;
  }
  function loadPlan(day) {
    return ls("plans").then(function (files) {
      var names = files.map(function (f) { return f.name; });
      function use(d) { jset("serie21-plandate-" + day, d); return d ? get("plans/" + d + ".json") : null; }
      var d = pickPlan(day, names);
      // programme d'un jour passé : on relit d'abord les séances du dépôt, pour ne pas reproposer une séance déjà faite
      if (d && d !== day) return listSessions().then(function () { return use(pickPlan(day, names)); });
      return use(d);
    });
  }
  function cachedPlanFor(day) {
    var d = jget("serie21-plandate-" + day, undefined);
    if (d === undefined) d = cachedPlan(day) ? day : null;
    return d ? cachedPlan(d) : null;
  }

  // ---- statut affiché dans l'en-tête ----
  function status(session, st) {
    if (!st || !st.sub) return "Local";
    if (pending("sessions/" + session + ".json")) return "En attente";
    return cfg().token ? "Synchronisé" : "Local";
  }
  // séance en cours (pour la retrouver après minuit ou un redémarrage)
  function markCurrent(session, planDate, st) {
    if (st && st.start && !st.sub) jset(K.cur, { s: session, p: planDate }); else if ((jget(K.cur, {}) || {}).s === session) LS.removeItem(K.cur);
    jset("serie21-last", { s: session, p: planDate }); // dernière séance ouverte (2e séance du jour, etc.)
  }

  function test() {
    return ls("sessions").then(function (f) { return f.filter(function (x) { return /\.json$/.test(x.name); }).length; });
  }

  // ---- démarrage : choisit la séance et le plan, puis lance l'appli ----
  function boot(start) {
    var today = ymd(new Date()), cur = jget(K.cur, null), session = today, planDate = null, started = false;
    if (cur && cur.s && cur.s !== today) {
      var st = jget("carnet-salle-" + cur.s, null);
      if (st && st.start && !st.sub) { session = cur.s; planDate = cur.p || null; }
    }
    // 2e séance du jour (2026-12-09-2…) : on rouvre la dernière, pas la première
    var last = jget("serie21-last", null);
    if (!planDate && last && last.s && last.s !== today && last.s.slice(0, 10) === today && LS.getItem("carnet-salle-" + last.s)) session = last.s;
    function go(plan) {
      if (started) return; started = true;
      Store.session = session; Store.planDate = plan && plan.date || null;
      start(plan, session);
    }
    if (planDate) { go(cachedPlan(planDate)); return; }
    var day = session.slice(0, 10), cached = cachedPlanFor(day);
    if (cached) go(cached);
    else setTimeout(function () { go(cachedPlanFor(day)); }, 6000);
    loadPlan(day).then(function (plan) {
      if (!started) { go(plan); return; }
      // plan modifié depuis la dernière ouverture : on recharge si la séance n'a pas commencé
      var st = jget("carnet-salle-" + session, null);
      if (JSON.stringify(plan) !== JSON.stringify(cached) && !(st && st.start)) location.reload();
    }, function () { go(cachedPlanFor(day)); });
    flushAll();
  }

  // tirer pour rafraîchir : relit le plan (du jour et de la séance ouverte), les séances, et envoie la file d'attente.
  // Le cache local est mis à jour ; il suffit ensuite de recharger la page.
  function refresh() {
    var days = {}; days[ymd(new Date())] = 1; if (Store.session) days[String(Store.session).slice(0, 10)] = 1;
    var jobs = Object.keys(days).map(function (d) { return loadPlan(d).catch(function () {}); });
    if (Store.planDate) jobs.push(get("plans/" + Store.planDate + ".json").catch(function () {}));
    jobs.push(loadDocs(), listSessions().catch(function () {}), flushAll().catch(function () {}));
    return Promise.all(jobs);
  }

  return {
    refresh: refresh, doc: doc, loadDocs: loadDocs,
    cfg: cfg, setCfg: setCfg, get: get, put: put, remove: remove, flushAll: flushAll, listSessions: listSessions,
    local: local, outboxCount: function () { return Object.keys(outbox()).length; },
    status: status, markCurrent: markCurrent, test: test, boot: boot, ymd: ymd
  };
})();
