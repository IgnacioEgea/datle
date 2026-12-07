(function () {
  "use strict";

  // ---- Settings that are easy to change -------------------------------------
  const CONFIG = {
    maxTries: 3,                 // 4 options: 2 hints + last try
    launch: "2026-11-28",        // day #1 (local date)
    defaultLang: "es",
    logScale: [24, 25],          // charts drawn on a log Y axis
    stepLine: [21],              // record progressions: draw as steps
    // Daily order: easy charts first, then mixed.
    order: [4, 2, 13, 8, 18, 6, 26, 5, 27, 12, 1, 24, 21, 7, 9, 14, 28, 19, 3, 23, 11, 20, 30, 16, 10, 29, 22, 17, 15, 25],
  };
  const STORE_KEY = "datle:v2";

  const T = {
    es: {
      langBtn: "EN", day: (n) => `n.º ${n}`, go: "Probar", placeholder: "¿Qué muestra esta gráfica?",
      region: "Región", category: "Categoría", finalHint: "Pista",
      next: [
        "Si fallas, verás la región y la categoría.",
        "Si fallas, verás una pista.",
        "Último intento.",
      ],
      pickFromList: "Elige una opción de la lista.",
      already: "Ya lo has probado.",
      won: (n) => n === 1 ? "¡A la primera!" : `¡Acertaste en ${n} intentos!`,
      lost: "Esta vez no.",
      answerWas: "Era:",
      source: "Fuente",
      share: "Compartir resultado",
      copied: "Resultado copiado",
      copyFail: "No se pudo copiar; selecciona el texto",
      nextIn: "Siguiente gráfica en",
      helpTitle: "Cómo se juega",
      help: [
        "Cada día hay una gráfica real, sin título.",
        "Mira los números y los años, y elige qué crees que muestra entre 4 opciones.",
        "Si fallas, se revela la región y la categoría; si vuelves a fallar, una pista.",
        "Tienes 3 intentos. La gráfica cambia a medianoche.",
      ],
      helpNote: "Datos abiertos de Our World in Data, INE, Eurostat y otras fuentes oficiales.",
      statsTitle: "Estadísticas",
      stats: ["Jugadas", "% aciertos", "Racha", "Mejor racha"],
      foot: "Datos abiertos: Our World in Data · INE · Eurostat",
      practice: "Modo prueba",
      langLabel: "Cambiar idioma a inglés",
    },
    en: {
      langBtn: "ES", day: (n) => `#${n}`, go: "Guess", placeholder: "What does this chart show?",
      region: "Region", category: "Category", finalHint: "Hint",
      next: [
        "Miss and you'll see the region and category.",
        "Miss and you'll see a hint.",
        "Last try.",
      ],
      pickFromList: "Pick an option from the list.",
      already: "You already tried that.",
      won: (n) => n === 1 ? "First try!" : `Got it in ${n} tries!`,
      lost: "Not this time.",
      answerWas: "It was:",
      source: "Source",
      share: "Share result",
      copied: "Result copied",
      copyFail: "Couldn't copy; select the text",
      nextIn: "Next chart in",
      helpTitle: "How to play",
      help: [
        "Every day there's one real chart, with no title.",
        "Look at the numbers and years, and pick what you think it shows from 4 options.",
        "Miss once and you'll see the region and category; miss again for a hint.",
        "You have 3 tries. The chart changes at midnight.",
      ],
      helpNote: "Open data from Our World in Data, INE, Eurostat and other official sources.",
      statsTitle: "Statistics",
      stats: ["Played", "Win %", "Streak", "Best streak"],
      foot: "Open data: Our World in Data · INE · Eurostat",
      practice: "Practice mode",
      langLabel: "Switch language to Spanish",
    },
  };

  // ---- Storage (never trusted to exist) ------------------------------------
  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ }
  }
  const store = load();
  store.games = store.games || {};
  if (store.lang === undefined) { try { const old = JSON.parse(localStorage.getItem("datle:v1")); if (old && old.lang) store.lang = old.lang; } catch (e) { /* ignore */ } }
  let lang = store.lang || CONFIG.defaultLang;

  // ---- Data -----------------------------------------------------------------
  const CHARTS = {};
  (window.DATLE_CHARTS || []).forEach((c) => { CHARTS[c.id] = c; });

  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9₂%]+/g, " ").trim();

  // Option labels without the country, so the right answer doesn't stand out.
  const SHORT = {
    4: ["Tasa de paro", "Unemployment rate"], 5: ["Nacimientos", "Births"],
    6: ["Llegadas de turistas internacionales", "International tourist arrivals"],
    7: ["Precio de la vivienda", "House prices"], 8: ["Esperanza de vida", "Life expectancy"],
    10: ["Líneas de teléfono fijo", "Landline phone subscriptions"],
    12: ["Peso del carbón en la electricidad", "Coal's share of electricity"],
    13: ["Coches eléctricos sobre las ventas de coches nuevos", "Electric cars' share of new car sales"],
    15: ["Cigarrillos vendidos por adulto y día", "Cigarettes sold per adult per day"],
    16: ["Edad media de emancipación", "Average age of leaving the parental home"],
    17: ["Peso de las renovables en el consumo de energía", "Renewables' share of energy consumption"],
    18: ["Inflación", "Inflation"], 19: ["Deuda pública", "Government debt"],
    20: ["Muertes en accidentes de tráfico", "Road traffic deaths"], 23: ["Espectadores de cine", "Cinema admissions"],
    27: ["Población urbana", "Urban population share"], 30: ["Población extranjera", "Foreign nationals"],
  };
  // Label for an option key.
  function labelOf(key, l) {
    const p = key.split(":");
    const c = CHARTS[+p[1]];
    if (!c) return key;
    if (p[0] === "a") return (SHORT[c.id] && SHORT[c.id][l === "es" ? 0 : 1]) || (l === "es" ? c.ans_es : c.ans_en);
    const d = c.distractors[+p[2]];
    return d ? d[l] : key;
  }

  // ---- Which day / chart ----------------------------------------------------
  function localDayNumber(date) {
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
  }
  const [ly, lm, ld] = CONFIG.launch.split("-").map(Number);
  const launchDay = Math.floor(Date.UTC(ly, lm - 1, ld) / 864e5);
  const realDay = Math.max(0, localDayNumber(new Date()) - launchDay);
  let practice = false;
  let day = realDay;
  const hashDay = /^#d(\d{1,3})$/.exec(location.hash);
  if (hashDay) { day = Math.max(0, +hashDay[1] - 1); practice = day !== realDay; }
  const chart = CHARTS[CONFIG.order[day % CONFIG.order.length]];
  const game = store.games[day] || (store.games[day] = { guesses: [], done: false, won: false });

  // ---- Anonymous usage events (no cookies, no personal data) -----------------
  // A random id kept in this browser only, to count returning players.
  // Open the site once with ?notrack to stop counting your own visits.
  if (/[?&]notrack\b/.test(location.search)) { try { localStorage.setItem("datle:notrack", "1"); } catch (e) { /* ignore */ } }
  const noTrack = (() => { try { return localStorage.getItem("datle:notrack") === "1" || navigator.doNotTrack === "1"; } catch (e) { return true; } })();
  if (!store.aid) { store.aid = Math.random().toString(36).slice(2, 12); store.firstDay = realDay; save(); }
  function track(type, props) {
    if (noTrack || !/\.vercel\.app$|datle/.test(location.hostname)) return;
    const body = JSON.stringify(Object.assign({ t: type, aid: store.aid, day: day + 1, chart: chart.id, lang, practice,
      mobile: matchMedia("(pointer: coarse)").matches }, props || {}));
    try {
      if (!(navigator.sendBeacon && navigator.sendBeacon("/api/e", new Blob([body], { type: "application/json" }))))
        fetch("/api/e", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
    } catch (e) { /* ignore */ }
  }
  const startedAt = Date.now();

  // Four options: the answer and its three distractors, in an order fixed per day.
  function seeded(n) { let x = (n * 2654435761) >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const options = ["a:" + chart.id, ...chart.distractors.map((_, i) => "d:" + chart.id + ":" + i)];
  { const r = seeded(day + 7); for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; } }

  // ---- Elements -------------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  const el = {
    dayLabel: $("day-label"), lang: $("btn-lang"), help: $("btn-help"), statsBtn: $("btn-stats"),
    head: $("sheet-head"), chart: $("chart"), caption: $("caption"), tries: $("tries"), nextHint: $("next-hint"),
    choices: $("choices"),
    end: $("end"), foot: $("foot"), dlgHelp: $("dlg-help"), dlgStats: $("dlg-stats"), toast: $("toast"),
  };

  // ---- Chart drawing --------------------------------------------------------
  function xValue(x) {
    if (typeof x === "number") return x;
    const m = /^(\d{4})-(\d{2})$/.exec(x); if (m) return +m[1] + (+m[2] - 1) / 12;
    const q = /^(\d{4})-T(\d)$/.exec(x); if (q) return +q[1] + (+q[2] - 1) / 4;
    return parseFloat(x);
  }
  function niceStep(span, target) {
    const raw = span / target;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / mag;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag;
  }
  function fmtY(v, step) {
    if (chart.id === 21) {
      const h = Math.floor(v + 1e-9); const m = Math.round((v - h) * 60);
      return h + ":" + String(m).padStart(2, "0");
    }
    const abs = Math.abs(v);
    const loc = lang === "es" ? "es-ES" : "en-GB";
    if (abs >= 1e5) return new Intl.NumberFormat(loc, { notation: "compact", maximumFractionDigits: 1 }).format(v);
    const dec = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)));
    return new Intl.NumberFormat(loc, { maximumFractionDigits: dec, minimumFractionDigits: dec }).format(v);
  }

  let shownLevel = null; // last level painted, so only new labels animate
  const fresh = (k, level) => shownLevel !== null && level >= k && shownLevel < k ? " reveal" : "";
  function drawChart(level, finished) {
    // Draw at the real pixel width so labels stay 12px on any screen.
    const W = Math.max(280, Math.round(el.chart.clientWidth || 600));
    const H = Math.round(Math.max(220, Math.min(340, W * 0.6)));
    const M = { l: 52, r: 12, t: 26, b: 30 };
    const pts = chart.series.map((p) => [xValue(p.x), p.y]).filter((p) => isFinite(p[0]) && isFinite(p[1]));
    const log = CONFIG.logScale.includes(chart.id);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    let yTicks = [];
    if (log) {
      y0 = Math.pow(10, Math.floor(Math.log10(y0))); y1 = Math.pow(10, Math.ceil(Math.log10(y1)));
      const decades = Math.log10(y1) - Math.log10(y0);
      const every = decades > 6 ? 2 : 1;
      for (let e = Math.log10(y0); e <= Math.log10(y1) + 1e-9; e += every) yTicks.push(+Math.pow(10, Math.round(e)).toPrecision(1));
    } else {
      if (y0 >= 0 && y0 < 0.35 * y1) y0 = 0;
      const pad = (y1 - y0) * 0.06 || 1;
      if (y0 !== 0) y0 -= pad; y1 += pad;
      const st = niceStep(y1 - y0, 5);
      y0 = Math.floor(y0 / st) * st; y1 = Math.ceil(y1 / st) * st;
      if (chart.unit_es.includes("%") && Math.max(...ys) <= 100 && y1 > 100) y1 = 100;
      for (let v = y0; v <= y1 + st / 2; v += st) yTicks.push(+v.toFixed(10));
      yTicks.step = st;
    }
    const sx = (x) => M.l + ((x - x0) / (x1 - x0 || 1)) * (W - M.l - M.r);
    const sy = log
      ? (y) => H - M.b - ((Math.log10(y) - Math.log10(y0)) / (Math.log10(y1) - Math.log10(y0))) * (H - M.t - M.b)
      : (y) => H - M.b - ((y - y0) / (y1 - y0)) * (H - M.t - M.b);

    const xStep = Math.max(1, niceStep(x1 - x0, W < 420 ? 4 : 6));
    const xTicks = [];
    for (let v = Math.ceil(x0 / xStep) * xStep; v <= x1 + 1e-9; v += xStep) xTicks.push(v);

    let path = "";
    const step = CONFIG.stepLine.includes(chart.id);
    pts.forEach((p, i) => {
      const X = sx(p[0]).toFixed(1), Y = sy(p[1]).toFixed(1);
      if (i === 0) path += `M${X},${Y}`;
      else if (step) path += `H${X}V${Y}`;
      else path += `L${X},${Y}`;
    });
    if (step) path += `H${sx(x1).toFixed(1)}`;
    const base = sy(log ? y0 : Math.max(y0, Math.min(0, y1)));
    const area = path + `L${sx(x1).toFixed(1)},${base.toFixed(1)}L${sx(x0).toFixed(1)},${base.toFixed(1)}Z`;
    const last = pts[pts.length - 1];

    const showY = true, showX = true;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${finished ? esc(answer(lang)) : (lang === "es" ? "Gráfica misteriosa" : "Mystery chart")}">`;
    yTicks.forEach((v) => {
      const Y = sy(v).toFixed(1);
      s += `<line class="gridline" x1="${M.l}" x2="${W - M.r}" y1="${Y}" y2="${Y}"/>`;
      if (showY) s += `<text class="tick${fresh(1, level)}" x="${M.l - 8}" y="${Y}" text-anchor="end" dominant-baseline="middle">${log ? fmtLog(v) : fmtY(v, yTicks.step)}</text>`;
    });
    xTicks.forEach((v) => {
      const X = sx(v).toFixed(1);
      s += `<line class="gridline" x1="${X}" x2="${X}" y1="${M.t}" y2="${H - M.b}"/>`;
      if (showX) s += `<text class="tick${fresh(2, level)}" x="${X}" y="${H - M.b + 18}" text-anchor="middle">${Math.round(v)}</text>`;
    });
    s += `<line class="axis" x1="${M.l}" x2="${W - M.r}" y1="${H - M.b}" y2="${H - M.b}"/>`;
    s += `<line class="axis" x1="${M.l}" x2="${M.l}" y1="${M.t}" y2="${H - M.b}"/>`;
    if (showY) s += `<text class="unit${fresh(1, level)}" x="${M.l}" y="${M.t - 10}">${esc(chart["unit_" + lang])}</text>`;
    s += `<path class="area" d="${area}"/><path class="line" d="${path}"/>`;
    s += `<circle class="dot" cx="${sx(last[0]).toFixed(1)}" cy="${sy(last[1]).toFixed(1)}" r="4"/>`;
    s += "</svg>";
    el.chart.innerHTML = s;
  }
  function fmtLog(v) {
    const e = Math.round(Math.log10(v));
    const sup = "⁰¹²³⁴⁵⁶⁷⁸⁹";
    if (e < 0) return String(v).replace(".", lang === "es" ? "," : ".");
    return e <= 3 ? String(v) : "10" + String(e).split("").map((d) => sup[+d]).join("");
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
  const answer = (l) => chart["ans_" + l];

  // ---- Rendering ------------------------------------------------------------
  function misses() { return game.guesses.filter((k) => k !== "a:" + chart.id).length; }

  function render() {
    const t = T[lang];
    document.documentElement.lang = lang;
    el.lang.textContent = t.langBtn;
    el.lang.setAttribute("aria-label", t.langLabel);
    el.dayLabel.textContent = t.day(day + 1) + (practice ? " · " + t.practice : "");
    el.choices.setAttribute("aria-label", t.placeholder);
    el.foot.textContent = t.foot;

    const level = misses();
    const finished = game.done;

    // Header tags and title
    let head = "";
    if (finished) head += `<h2 class="sheet-title">${esc(answer(lang))}</h2>`;
    head += tag(t.region, chart["reg_" + lang], level >= 1 || finished, fresh(1, level));
    head += tag(t.category, chart["cat_" + lang], level >= 1 || finished, fresh(1, level));
    el.head.innerHTML = head;

    drawChart(level, finished);

    if (level >= 2 || finished) {
      el.caption.hidden = false;
      el.caption.innerHTML = `<span class="caption-label">${t.finalHint}</span>${esc(chart["hint_" + lang])}`;
    } else el.caption.hidden = true;

    // Tries
    let tries = "";
    for (let i = 0; i < CONFIG.maxTries; i++) {
      const k = game.guesses[i];
      tries += `<span class="try ${k ? (k === "a:" + chart.id ? "hit" : "miss") : ""}"></span>`;
    }
    el.tries.innerHTML = tries;
    el.nextHint.textContent = finished ? "" : t.next[Math.min(level, t.next.length - 1)];

    // Options
    el.choices.innerHTML = options.map((k) => {
      const picked = game.guesses.includes(k), right = k === "a:" + chart.id;
      const cls = picked ? (right ? "hit" : "miss") : (finished && right ? "hit reveal-ans" : "");
      return `<button type="button" class="choice ${cls}" data-k="${k}" ${picked || finished ? "disabled" : ""} aria-pressed="${picked}">${esc(labelOf(k, lang))}</button>`;
    }).join("");

    shownLevel = level;
    renderEnd();
  }
  function tag(label, value, on, anim) {
    return `<span class="tag ${on ? "on" : ""}${on ? anim.replace("reveal", "stamp") : ""}">${esc(on ? value : label + " ?")}</span>`;
  }

  function shareText() {
    const t = T[lang];
    const sq = game.guesses.map((k) => (k === "a:" + chart.id ? "🟩" : "🟥"));
    while (sq.length < CONFIG.maxTries) sq.push("⬜");
    const score = game.won ? game.guesses.length : "X";
    const url = location.href.split("#")[0];
    return `Datle ${t.day(day + 1)} · ${score}/${CONFIG.maxTries}\n${sq.join("")}\n${url}`;
  }

  let countdownTimer = null;
  function renderEnd() {
    const t = T[lang];
    if (!game.done) { el.end.hidden = true; return; }
    el.end.hidden = false;
    const src = `<p class="source">${t.source}: <a href="${esc(chart.url)}" target="_blank" rel="noopener">${esc(chart.source)}</a></p>`;
    el.end.innerHTML =
      `<h2>${game.won ? t.won(game.guesses.length) : t.lost}</h2>` +
      (game.won ? "" : `<p>${t.answerWas} <strong>${esc(answer(lang))}</strong></p>`) +
      src +
      `<pre class="share-preview" id="share-text">${esc(shareText())}</pre>` +
      `<div class="end-row"><button class="share" id="btn-share" type="button">${t.share}</button>` +
      `<span class="countdown" id="countdown"></span></div>`;
    $("btn-share").addEventListener("click", share);
    tick();
    clearInterval(countdownTimer);
    countdownTimer = setInterval(tick, 1000);
  }
  function tick() {
    const c = $("countdown"); if (!c) return;
    const now = new Date();
    const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const s = Math.max(0, Math.floor((mid - now) / 1000));
    const hh = String(Math.floor(s / 3600)).padStart(2, "0"), mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0"), ss = String(s % 60).padStart(2, "0");
    c.textContent = `${T[lang].nextIn} ${hh}:${mm}:${ss}`;
  }

  async function share() {
    track("share");
    const text = shareText();
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ text }); return; }
    } catch (e) { /* fall back to copy */ }
    try { await navigator.clipboard.writeText(text); toast(T[lang].copied); }
    catch (e) {
      const pre = $("share-text");
      const r = document.createRange(); r.selectNodeContents(pre);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      toast(T[lang].copyFail);
    }
  }
  let toastTimer;
  function toast(msg) {
    el.toast.textContent = msg; el.toast.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.toast.hidden = true; }, 2200);
  }

  // ---- Guessing ---------------------------------------------------------------
  el.choices.addEventListener("click", (e) => {
    const b = e.target.closest("button.choice");
    if (!b || b.disabled || game.done) return;
    const k = b.dataset.k;
    if (game.guesses.includes(k)) return;
    game.guesses.push(k);
    if (k === "a:" + chart.id) { game.done = true; game.won = true; }
    else if (game.guesses.length >= CONFIG.maxTries) { game.done = true; game.won = false; }
    if (game.done) game.finishedAt = Date.now();
    save();
    track("guess", { n: game.guesses.length, ok: k === "a:" + chart.id });
    if (game.done) track("end", { won: game.won, tries: game.guesses.length, secs: Math.round((Date.now() - startedAt) / 1000) });
    render();
    if (game.done) setTimeout(() => el.end.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
    else { const nb = el.choices.querySelector("button.choice:not([disabled])"); if (nb) nb.focus(); }
  });

  // ---- Language, help, stats --------------------------------------------------
  el.lang.addEventListener("click", () => {
    lang = lang === "es" ? "en" : "es";
    store.lang = lang; save();
    track("lang");
    render();
  });

  function openHelp() {
    const t = T[lang];
    $("help-title").textContent = t.helpTitle;
    $("help-body").innerHTML = `<ol>${t.help.map((p) => `<li>${esc(p)}</li>`).join("")}</ol><p class="source">${esc(t.helpNote)}</p>`;
    el.dlgHelp.showModal();
  }
  function openStats() {
    const t = T[lang];
    const games = Object.entries(store.games).map(([d, g]) => [+d, g]).filter(([d, g]) => g.done && d <= realDay).sort((a, b) => a[0] - b[0]);
    const played = games.length, wins = games.filter(([, g]) => g.won).length;
    let best = 0, run = 0, prev = null;
    games.forEach(([d, g]) => {
      run = g.won ? (prev !== null && d === prev + 1 && run > 0 ? run + 1 : 1) : 0;
      best = Math.max(best, run); prev = d;
    });
    const lastDay = games.length ? games[games.length - 1][0] : null;
    const streak = lastDay !== null && lastDay >= realDay - 1 ? run : 0;
    const dist = Array(CONFIG.maxTries).fill(0);
    games.forEach(([, g]) => { if (g.won) dist[g.guesses.length - 1]++; });
    const max = Math.max(1, ...dist);
    $("stats-title").textContent = t.statsTitle;
    $("stats-grid").innerHTML = [played, played ? Math.round((wins / played) * 100) : 0, streak, best]
      .map((v, i) => `<div><b>${v}</b><span>${t.stats[i]}</span></div>`).join("");
    $("stats-dist").innerHTML = dist.map((v, i) => {
      const today = game.won && game.guesses.length === i + 1;
      return `<div class="dist-row"><span>${i + 1}</span><span class="dist-bar ${today ? "today" : ""}" style="width:${Math.max(8, (v / max) * 100)}%">${v}</span></div>`;
    }).join("");
    el.dlgStats.showModal();
  }
  el.help.addEventListener("click", () => { track("help"); openHelp(); });
  el.statsBtn.addEventListener("click", () => { track("stats"); openStats(); });
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
  document.querySelectorAll("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));

  window.addEventListener("hashchange", () => location.reload());
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => drawChart(misses(), game.done), 120);
  });
  render();
  track("visit", { returning: store.firstDay !== realDay, done: game.done, ref: document.referrer ? new URL(document.referrer).hostname : "" });
  if (!store.seenHelp) { store.seenHelp = true; save(); openHelp(); }
})();
