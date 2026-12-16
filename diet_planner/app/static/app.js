"use strict";
/* Diet Planner – interfejs. Wszystkie adresy są względne (działa pod Ingress HA). */

const SLOTS = { sniadanie: "Śniadanie", przekaska: "Przekąska", obiad: "Obiad", kolacja: "Kolacja" };
const DEPT_ORDER = ["Warzywa i owoce", "Mięso i ryby", "Nabiał i jaja", "Pieczywo i produkty zbożowe",
  "Produkty suche, mrożonki i konserwy", "Tłuszcze i przyprawy", "Inne"];
const TAGS = ["gluten", "laktoza", "jaja", "ryby", "orzechy", "mięso"];
const MONTHS = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
const K = {
  sex: "Dane podstawowe / Płeć", age: "Dane podstawowe / Wiek", height: "Dane podstawowe / Wzrost (cm)",
  weight: "Dane podstawowe / Aktualna waga (kg)", activity: "Dane podstawowe / Poziom aktywności",
  goal: "Cel / Cel główny", kcal: "Zapotrzebowanie / Zapotrzebowanie kaloryczne (kcal/dzień)",
  source: "Zapotrzebowanie / Źródło wartości", protein: "Zapotrzebowanie / Białko (g/dzień)",
  carbs: "Zapotrzebowanie / Węglowodany (g/dzień)", fat: "Zapotrzebowanie / Tłuszcze (g/dzień)",
  fiber: "Zapotrzebowanie / Błonnik (g/dzień)",
};
const ACTIVITY = [["bardzo", 1.9, "bardzo wysoka"], ["wysok", 1.725, "wysoka"], ["umiark", 1.55, "umiarkowana"], ["lekk", 1.375, "lekka"], ["siedz", 1.2, "siedzący tryb"]];
const TEXTAREA_RE = /^(Lubi|Nie lubi|Alergie|Nietolerancje|Ograniczenia medyczne|Treningi|Uwagi|Dni specjalne|Ulubione kuchnie|Preferowane|Używane suplementy)/;
const NUMBER_RE = /\((cm|kg|g\/dzień|l\/dzień|kcal\/dzień)\)|^Wiek$|^Waga/;
const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const CHEVRON = '<svg class="chevron" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
/* Ikony liniowe – jeden styl z menu, zamiast emoji w elementach interfejsu */
const ICON = {
  knife: '<path d="M4 20 17 7a2.8 2.8 0 0 1 4 4L9 15"/><path d="M4 20l5-5"/>',
  meat: '<path d="M14.5 4.5a5 5 0 0 1 5 5c0 4-4.5 8-9 8a4 4 0 0 1-2.8-1.2L5 19l-2-2 2.7-2.7A4 4 0 0 1 4.5 11.5c0-4.5 6-7 10-7z"/><circle cx="14" cy="10" r="1.6"/>',
  pot: '<path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M2 10h20M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2"/>',
  snow: '<path d="M12 2v20M4 7l16 10M20 7 4 17M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5"/>',
  box: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M3 11h18M10 15h4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  pieces: '<circle cx="8" cy="12" r="4"/><circle cx="16" cy="12" r="4"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  move: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M9 15h6M13 13l2 2-2 2"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.1 8.1 20 20M8.1 15.9 20 4"/>',
  flame: '<path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8a7 7 0 0 0 7 7z"/>',
  pan: '<circle cx="10" cy="12" r="6"/><path d="M16 12h6"/>',
  blender: '<path d="M7 3h10l-2 11H9z"/><rect x="7" y="14" width="10" height="7" rx="2"/>',
  bowl: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 20h8"/>',
  chef: '<path d="M7 14a4 4 0 0 1-1-7.9A5 5 0 0 1 16 5a4 4 0 0 1 1 7.9V20H7z"/><path d="M7 16h10"/>',
  fridge: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 9h12M9 5v2M9 12v3"/>',
  scale: '<path d="M5 20h14l-2-11H7z"/><circle cx="12" cy="6" r="2"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  cart: '<path d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  inbox: '<path d="M4 13l2.5-8h11L20 13v6H4z"/><path d="M4 13h5a3 3 0 0 0 6 0h5"/>',
  books: '<path d="M5 4h4v16H5zM11 4h4v16h-4zM17.5 5.5l3.2.8-3.6 13.6-3.2-.8"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2h.01"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2.5 2.5 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
  salt: '<path d="M8 9h8l-1 11H9zM9 9V6.5a3 3 0 0 1 6 0V9M11 13h.01M13 15h.01M11 17h.01"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  up: '<path d="M7 11v9H4v-9zM7 11l4-8c2 0 3 1.3 2.5 3.5L13 9h5.5a2 2 0 0 1 2 2.4l-1.3 6.5a2 2 0 0 1-2 1.6H7"/>',
  down: '<path d="M7 13V4H4v9zM7 13l4 8c2 0 3-1.3 2.5-3.5L13 15h5.5a2 2 0 0 0 2-2.4l-1.3-6.5a2 2 0 0 0-2-1.6H7"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>',
  square: '<rect x="5" y="5" width="14" height="14" rx="3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"/>',
  retry: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v3.5h3.5M4 13a8 8 0 0 0 14.6 4.5M20 20v-3.5h-3.5"/>',
  egg: '<path d="M12 3.5c3.5 0 6 5 6 9a6 6 0 0 1-12 0c0-4 2.5-9 6-9z"/>',
  apple: '<path d="M12 7c-1.5-1.2-5-1.2-6 1.5-1.2 3.3.5 8 3 10 1.2 1 2 .5 3 0 1 .5 1.8 1 3 0 2.5-2 4.2-6.7 3-10C17 5.8 13.5 5.8 12 7zM12 7c0-2 1-3.5 3-4"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  plate: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  prev: '<path d="M15 6l-6 6 6 6"/>',
  next: '<path d="M9 6l6 6-6 6"/>',
};
const ic = (n, cls = "") => `<svg class="ic${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ""}</svg>`;

const S = {
  rtab: "lib", inbox: null, books: null, booksAi: null, instr: null, instrAt: 0, instrModel: "import",
  fb: { q: "", book: "", status: "" }, fi: { q: "", book: "", slot: "", warn: "" }, sel: { books: new Set(), inbox: new Set() }, bopen: new Set(),
  data: null, view: "dzis", week: null, weekSel: null, wday: null, nextPrep: null, plan: null, planWeek: null, day: null,
  open: new Set(), person: null, edits: {}, rfilter: "", rsearch: "", busy: false, lastPlanJson: "",
  stab: "osoby", mtab: {}, mperson: null,
  miseOpen: new Set(), rprodOpen: false, rprods: [], rmode: "all", psearch: "", pdept: "", tr: null, trAt: 0, trModel: "import",
};

/* ---------- Motyw jak w Home Assistant ---------- */
// W panelu HA (iframe Ingress) – hass.themes.darkMode rodzica, poza HA – prefers-color-scheme. Jasny = atrybut dom-jasny
// (tak jak tokeny TOK/TOK_J w HAOS dom-ui.js). Sprawdzane co 3 s, bo motyw HA zmienia się bez zdarzenia w iframe.
const MQ_LIGHT = matchMedia("(prefers-color-scheme: light)");
function motyw() {
  let dark, inHA = false;
  try { const ha = parent !== window && parent.document.querySelector("home-assistant"); inHA = !!ha; dark = ha?.hass?.themes?.darkMode; } catch { /* inny origin */ }
  if (typeof dark !== "boolean") dark = !MQ_LIGHT.matches;
  const root = document.documentElement;
  root.toggleAttribute("w-ha", inHA); // w panelu HA dok HAOS zajmuje dół ekranu – CSS zostawia pod nim zapas
  if (root.hasAttribute("dom-jasny") === !dark) return;
  root.toggleAttribute("dom-jasny", !dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue("--primary-background-color").trim();
}
motyw(); setInterval(motyw, 3000); MQ_LIGHT.addEventListener?.("change", motyw);
{ const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue("--primary-background-color").trim(); }

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = v => parseFloat(String(v ?? "").replace(",", "."));
const fmt = n => Math.round(n).toLocaleString("pl-PL");

async function api(path, body) {
  const opt = body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const r = await fetch(path, opt);
  const ct = r.headers.get("content-type") || "";
  const out = ct.includes("json") ? await r.json() : await r.text();
  if (!r.ok) { const e = new Error((out && out.error) || r.statusText); e.status = r.status; throw e; }
  return out;
}

let toastTimer;
function toast(msg, err = false, action = null) {  // action: {label, fn} – np. „Cofnij”
  const t = $("#toast");
  t.textContent = msg; t.className = "toast" + (err ? " err" : "");
  if (action) {
    const b = document.createElement("button"); b.type = "button"; b.className = "toast-act"; b.textContent = action.label;
    b.addEventListener("click", () => { t.hidden = true; action.fn(); }); t.append(" ", b);
  }
  t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), err || action ? 5000 : 2600);
}
/* ---------- Daty i tygodnie ---------- */
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(w).padStart(2, "0")}`;
}
function weekStart(week) {
  const [y, w] = [+week.slice(0, 4), +week.slice(-2)];
  const jan4 = new Date(Date.UTC(y, 0, 4)); const d = jan4.getUTCDay() || 7;
  return new Date(Date.UTC(y, 0, 4 - d + 1 + (w - 1) * 7));
}
function shiftWeek(week, n) { const d = weekStart(week); d.setUTCDate(d.getUTCDate() + 7 * n + 3); return isoWeek(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
function weekRange(week) {
  const a = weekStart(week), b = new Date(a); b.setUTCDate(a.getUTCDate() + 6);
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}`
    : `${a.getUTCDate()} ${MONTHS[a.getUTCMonth()]} – ${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}`;
}
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/* ---------- Biblioteka ---------- */
const prodMap = () => Object.fromEntries(S.data.products.map(p => [p.name, p]));
const recipeMap = () => Object.fromEntries(S.data.recipes.map(r => [r.id, r]));
function nutr(ingr) {
  const P = prodMap(); const t = [0, 0, 0, 0];
  for (const [k, g] of Object.entries(ingr)) { const p = P[k]; if (!p) continue;
    t[0] += p.kcal * g / 100; t[1] += p.protein * g / 100; t[2] += p.carbs * g / 100; t[3] += p.fat * g / 100; }
  return t;
}
const recipeIngr = r => Object.fromEntries(r.ingredients.map(i => [i.product, i.grams]));
function recipeTags(r) { const P = prodMap(); return [...new Set(r.ingredients.flatMap(i => (P[i.product] || {}).tags || []))].filter(t => t !== "mięso"); }
function recipeExcluded(r) {
  const ex = S.data.exclusions, P = prodMap();
  return r.ingredients.some(i => ((P[i.product] || {}).tags || []).some(t => ex.tags.includes(t)) || ex.words.some(w => i.product.toLowerCase().includes(w)));
}
function amountText(prod, g) {  // jak amount_text w nutrition.py: pełne gramy, od 1000 – kg / l
  prod = prod || {};
  if (prod.piece) return `${Math.round(g / prod.piece)} ${prod.piece_name || "szt."}`;
  const unit = prod.unit || "g";
  if (g >= 1000) return `${String(+(g / 1000).toFixed(2)).replace(".", ",")} ${unit === "ml" ? "l" : "kg"}`;
  return `${Math.round(g)} ${unit}`;
}

/* ---------- Nazwy i źródła ---------- */
const MON_SHORT = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
function weekLabel(week) {
  const a = weekStart(week), b = new Date(a); b.setUTCDate(a.getUTCDate() + 6);
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${b.getUTCDate()} ${MON_SHORT[b.getUTCMonth()]}`
    : `${a.getUTCDate()} ${MON_SHORT[a.getUTCMonth()]} – ${b.getUTCDate()} ${MON_SHORT[b.getUTCMonth()]}`;
}
function niceName(n) {  // tytuły z książek pisane WIELKIMI LITERAMI → zwykłe zdanie
  n = String(n || "").trim();
  const letters = n.replace(/[^A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]/g, "");
  if (letters.length > 3 && letters === letters.toUpperCase()) n = n.toLowerCase().replace(/^./, c => c.toUpperCase());
  return n;
}
function bookTitle(b) {  // nazwa pliku książki → czytelny tytuł
  let t = String(b || "").trim();
  if (!t || /^\(?anonymous\)?$/i.test(t)) return "";
  t = t.replace(/\.(pdf|epub|mobi|azw3?)$/i, "").replace(/-([a-z0-9]{6})$/i, (m, x) => /\d|[bcdfghjklmnpqrstvwxz]{3}/i.test(x) ? "" : m).replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (t === t.toUpperCase() || t === t.toLowerCase()) t = t.toLowerCase();
  return t.replace(/^./, c => c.toUpperCase());
}
function exclusionHits(r) {
  const ex = S.data.exclusions, P = prodMap(), hits = new Set();
  for (const i of r.ingredients) {
    for (const t of (P[i.product] || {}).tags || []) if (ex.tags.includes(t)) hits.add(t);
    for (const w of ex.words) if (i.product.toLowerCase().includes(w)) hits.add(i.product);
  }
  return [...hits];
}

/* ---------- Ładowanie ---------- */
async function loadState() { S.data = await api("api/state"); S.person ??= S.data.persons[0]?.id; }
async function loadPlan(week, quiet = false) {
  try {
    const p = await api(`api/plans/${week}`);
    const j = JSON.stringify(p);
    if (quiet && j === S.lastPlanJson) return false;
    S.plan = p; S.lastPlanJson = j;
  } catch (e) { if (e.status === 404) { S.plan = null; S.lastPlanJson = ""; } else throw e; }
  S.planWeek = week;
  return true;
}
function setPlan(p) { S.plan = p; S.lastPlanJson = JSON.stringify(p); S.planWeek = p.week; updateBadge(); }

/* ---------- Router ---------- */
async function route() {
  let v = (location.hash.replace(/^#\/?/, "").split("/")[0]) || "dzis";
  if (v === "plan") v = "tydzien";
  if (v === "profile") { v = "ustawienia"; S.stab = "osoby"; }
  S.view = ["dzis", "tydzien", "zakupy", "przepisy", "ustawienia"].includes(v) ? v : "dzis";
  // „Dziś” zawsze pokazuje bieżący tydzień; „Tydzień” i „Zakupy” – tydzień wybrany strzałkami.
  if (S.view === "dzis") S.week = S.data.current_week;
  else if (S.view === "tydzien" || S.view === "zakupy") S.week = S.weekSel || S.data.current_week;
  document.querySelectorAll(".zakl a").forEach(a => { const on = a.dataset.view === S.view; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); if (on) a.scrollIntoView?.({ block: "nearest", inline: "center" }); });
  if (["dzis", "tydzien", "zakupy"].includes(S.view) && S.planWeek !== S.week) await loadPlan(S.week);
  if (S.view === "dzis") await loadNextPrep();
  if (S.view === "przepisy" && S.rtab !== "lib") await loadRecipeTab();
  render();
}
/* ---------- Ekran nie gaśnie podczas gotowania (Wake Lock; iPadOS 16.4+) ---------- */
const WAKE = { lock: null, want: localStorage.getItem("dp.wake") === "1" };
const wakeOk = () => "wakeLock" in navigator;
const cookView = () => S.view === "dzis" || (S.view === "tydzien" && S.wday != null);
function wakeBtn() {
  return wakeOk() ? `<button class="btn small wakebtn ${WAKE.want ? "on" : ""}" data-act="wake" aria-pressed="${WAKE.want}">${ic("sun")} ${WAKE.want ? "Ekran nie gaśnie" : "Nie wygaszaj ekranu"}</button>` : "";
}
async function syncWake() {
  if (!wakeOk()) return;
  const need = WAKE.want && cookView() && document.visibilityState === "visible";
  try {
    if (need && !WAKE.lock) { WAKE.lock = await navigator.wakeLock.request("screen"); WAKE.lock.addEventListener("release", () => { WAKE.lock = null; }); }
    else if (!need && WAKE.lock) { await WAKE.lock.release(); WAKE.lock = null; }
  } catch { WAKE.lock = null; }
}
function toggleWake() {
  WAKE.want = !WAKE.want; localStorage.setItem("dp.wake", WAKE.want ? "1" : "0");
  $$("[data-act=wake]").forEach(b => { b.classList.toggle("on", WAKE.want); b.setAttribute("aria-pressed", WAKE.want); b.innerHTML = `${ic("sun")} ${WAKE.want ? "Ekran nie gaśnie" : "Nie wygaszaj ekranu"}`; });
  syncWake();
}
document.addEventListener("visibilitychange", syncWake);
function render() {
  const v = { dzis: viewToday, tydzien: viewWeek, zakupy: viewShop, przepisy: viewRecipes, ustawienia: viewSettings }[S.view];
  const dl = $(".duplist"), dlTop = dl ? dl.scrollTop : 0;
  $("#view").innerHTML = v();
  const gl = $("#gl"), hd = $("#view > .head"); // nagłówek strony nad paskiem zakładek (wzór: rama aplikacji HAOS)
  gl.replaceChildren(...(hd ? [hd] : []));
  document.body.dataset.view = S.view;
  if (dlTop) { const n = $(".duplist"); if (n) n.scrollTop = dlTop; }
  syncWake();
  updateBadge();
  if (S.view === "ustawienia" && S.stab === "osoby") validateProfile();
  if (S.view === "ustawienia" && S.stab === "posilki") validateMeals();
  if (S.pendingAnchor) requestAnimationFrame(flashAnchor);
}
function updateBadge() {
  const items = S.plan?.shopping.items || [];
  const left = items.filter(i => !i.checked).length;
  $("#cart-badge").textContent = S.plan && S.planWeek === S.week && left ? left : "";
  const rb = $("#recipe-badge"); if (rb) rb.textContent = S.data?.inbox_count || "";
}

/* ---------- Widok: Plan ---------- */
function weekHead(title, menu = false) {
  const cw = S.data.current_week;
  const when = S.week === cw ? "Ten tydzień" : S.week === shiftWeek(cw, 1) ? "Przyszły tydzień" : S.week === shiftWeek(cw, -1) ? "Poprzedni tydzień" : weekRange(S.week);
  return `<div class="head"><div><h1>${title}</h1><p class="sub">${when}</p></div>
    <div class="row"><div class="weeknav"><button class="btn ghost icon" data-act="week" data-n="-1" aria-label="Poprzedni tydzień">${ic("prev")}</button>
    <span>${weekLabel(S.week)}</span><button class="btn ghost icon" data-act="week" data-n="1" aria-label="Następny tydzień">${ic("next")}</button></div>
    ${menu ? `<button class="btn ghost icon more" data-act="planmenu" aria-label="Opcje planu" title="Opcje planu">${ic("more")}</button>` : ""}</div></div>`;
}
function planStale(p) {
  const why = [];
  const meals = (S.data.settings.meals || []).filter(m => m.name.trim());
  if (meals.length) {
    const tot = meals.reduce((a, m) => a + (num(m.share) || 0), 0) || 1;
    const cur = meals.map(m => `${m.name.trim().toLowerCase()}|${m.time || ""}|${Math.round((num(m.share) || 0) / tot * 100)}`).join(";");
    const was = p.slots.map(x => `${x.name.trim().toLowerCase()}|${x.time || ""}|${Math.round(x.share * 100)}`).join(";");
    if (cur !== was) why.push("posiłki");
  }
  if (S.data.persons.some(pe => p.targets[pe.id] && p.targets[pe.id].kcal !== pe.target.kcal)) why.push("cele kcal");
  return why;
}
function minutesOf(t) { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; }

const DAY_FULL = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
const plural = (n, one, few, many) => n === 1 ? one : ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : many);
const fmtMin = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? " " + (m % 60) + " min" : ""}` : `${m} min`;
const shortDate = iso => `${+iso.slice(8)}.${iso.slice(5, 7)}`;
function addDays(iso, n) { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
function tolerance() {  // „Dopuszczalne odchylenie od celu kcal” z ustawień, domyślnie ±5%
  const f = S.data.settings?.fields || {}, k = Object.keys(f).find(x => /odchylenie/i.test(x));
  const v = num(String(f[k]?.value || "").replace(/[^\d,.]/g, ""));
  return v > 0 ? v : 5;
}
const curTarget = (p, id) => S.data.persons.find(pe => pe.id === id)?.target.kcal ?? p.targets[id]?.kcal;
function staleText(p) {
  const kc = S.data.persons.filter(pe => p.targets[pe.id] && p.targets[pe.id].kcal !== pe.target.kcal);
  const out = [];
  if (kc.length) out.push(`Zmienił się cel kcal. ${kc.map(pe => `${pe.name}: było ${fmt(p.targets[pe.id].kcal)}, teraz ${fmt(pe.target.kcal)}`).join("; ")}.`);
  if (planStale(p).includes("posiłki")) out.push("Zmieniły się godziny lub udziały posiłków w ustawieniach.");
  return out.join(" ");
}
function staleBanner(p) {
  const t = staleText(p);
  return t ? `<div class="banner"><span>${esc(t)} Przeliczenie zmieni tylko gramatury, dania zostaną te same.</span>
    <button class="btn small primary" data-act="refreshplan">Przelicz porcje</button></div>` : "";
}
function emptyPlan(text) {
  return `<div class="card empty"><div class="big">${ic("cal")}</div><h2 style="justify-content:center">Brak planu na ten tydzień</h2>
    <p>${text}</p><button class="btn primary" data-act="plansheet">Ułóż plan</button></div>`;
}
function offDayHtml(di) {  // dzień tygodnia bez planu (ułożono plan tylko na część dni)
  return `<div class="card empty"><h2 style="justify-content:center">Ten dzień jest poza planem</h2>
    <p>Plan ułożono na inne dni tego tygodnia. Możesz dopisać ten dzień – pozostałe zostaną bez zmian.</p>
    <button class="btn primary" data-act="plansheet" data-day="${di}">Zaplanuj</button></div>`;
}
const SHORT_DAYS = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];
function weekdayIdx(d = new Date()) { return (d.getDay() + 6) % 7; }
function defaultGenDays() {  // N dni z ustawień – w bieżącym tygodniu od dziś, w innych od poniedziałku
  const n = Math.max(1, Math.min(7, S.data.plan_length || 7)), start = S.week === isoWeek(new Date()) ? weekdayIdx() : 0;
  return Array.from({ length: Math.min(7, start + n) - start }, (_, i) => start + i);
}
const activeDays = p => p.days.map((d, i) => d.off ? -1 : i).filter(i => i >= 0);
function dropSheet(day) {  // D3: usuwanie wybranych dni z istniejącego planu
  const p = S.plan, act = activeDays(p);
  S.dropDays = day != null && act.includes(day) ? [day] : [];
  openModal(`<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>Usuń dni z planu</h2>
    <p class="sub">Zaznacz dni, których nie planujesz (np. wyjazd).</p>
    <div class="filters daypick">${p.days.map((d, i) => d.off
      ? `<button class="off-day" disabled title="Ten dzień jest już poza planem">${SHORT_DAYS[i]} <small>${+d.date.slice(8)}</small></button>`
      : `<button class="danger" data-act="droppick" data-d="${i}" aria-pressed="false">${SHORT_DAYS[i]} <small>${+d.date.slice(8)}</small></button>`).join("")}</div>
    <p class="sub">Dania z tych dni znikną, a lista zakupów zmniejszy się o ich składniki (odhaczenia pozostałych pozycji zostają). Obiad na zapas z innym dniem zostaje w tamtym dniu. Dzień możesz potem zaplanować od nowa.</p>
    <p class="alert dropErr" hidden></p>
    <div class="row" style="margin-top:14px"><span class="spacer"></span><button class="btn" data-act="close">Anuluj</button>
      <button class="btn danger" data-act="dodrop"></button></div>`);
  renderDropDays();
}
function renderDropDays() {
  $$("#modal [data-act=droppick]").forEach(b => { const on = S.dropDays.includes(+b.dataset.d); b.classList.toggle("active", on); b.setAttribute("aria-pressed", on); });
  const n = S.dropDays.length, btn = $("#modal [data-act=dodrop]");
  if (btn) btn.textContent = n ? `Usuń ${n} ${plural(n, "dzień", "dni", "dni")}` : "Usuń dni";
  const e = $("#modal .dropErr"); if (e) e.hidden = true;
}
function renderGenDays() {
  $$("#modal [data-act=daypick]").forEach(b => { const on = S.genDays.includes(+b.dataset.d); b.classList.toggle("active", on); b.setAttribute("aria-pressed", on); });
  const e = $("#modal .daysErr"); if (e && S.genDays.length) e.hidden = true;
  const g = $("#modal .mgrid"); if (g) g.outerHTML = mealGridHtml();
}
/* M1: posiłki w dniach – wiersz na dzień, kolumna na posiłek z Ustawień; wyłączony posiłek = pominięty w tym dniu */
function genSlots() { return S.data.meal_slots?.length ? S.data.meal_slots : (S.plan?.slots || []); }
function initGenSkip() {
  const slots = genSlots(), p = S.plan && S.planWeek === S.week ? S.plan : null;
  S.genSkip = {};
  if (!p) return;
  p.days.forEach((d, di) => {
    if (d.off) return;
    const names = d.meals.filter(m => m.skip).map(m => (p.slots[m.slot]?.name || "").trim().toLowerCase());
    const si = slots.map((s, i) => names.includes(s.name.trim().toLowerCase()) ? i : -1).filter(i => i >= 0);
    if (si.length && si.length < slots.length) S.genSkip[di] = si;
  });
}
const SLOT_SHORT = { "śniadanie": "Śniad.", "ii śniadanie": "II śn.", "drugie śniadanie": "II śn.", "obiad": "Obiad", "podwieczorek": "Podw.", "kolacja": "Kol." };
function slotShort(n) { const k = n.trim().toLowerCase(); return SLOT_SHORT[k] || (n.length > 7 ? n.slice(0, 6) + "." : n); }
function mealGridHtml() {
  const slots = genSlots(), n = slots.length, days = [...S.genDays].sort((a, b) => a - b), ws = weekStart(S.week);
  if (!n || !days.length) return `<div class="mgrid" hidden></div>`;
  const date = i => { const d = new Date(ws); d.setUTCDate(ws.getUTCDate() + i); return `${d.getUTCDate()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const on = (d, j) => !(S.genSkip[d] || []).includes(j);
  const rows = days.map(d => { const c = slots.filter((_, j) => on(d, j)).length;
    return `<div class="mg-r"><b>${SHORT_DAYS[d]}<small>${date(d)}</small></b>${slots.map((s, j) => `<button class="cell ${on(d, j) ? "on" : ""}" data-act="mealcell" data-d="${d}" data-j="${j}" aria-pressed="${on(d, j)}" aria-label="${SHORT_DAYS[d]} – ${esc(s.name)}">${on(d, j) ? CHECK : ""}</button>`).join("")}<span class="cnt ${c < n ? "less" : ""}">${c}</span></div>`; }).join("");
  const tot = days.reduce((a, d) => a + slots.filter((_, j) => on(d, j)).length, 0);
  const less = days.filter(d => (S.genSkip[d] || []).length).map(d => `${SHORT_DAYS[d]} ${n - S.genSkip[d].length}`);
  return `<div class="mgrid" style="--n:${n}"><div class="mg-h"><span>Dzień</span>${slots.map(s => `<span title="${esc(s.name)}">${esc(slotShort(s.name))}</span>`).join("")}<span>Ile</span></div>${rows}
    <div class="mg-f"><button class="btn small" data-act="mealset" data-set="copy">Jak ${SHORT_DAYS[days[0]].toLowerCase()} → wszystkie</button><button class="btn small" data-act="mealset" data-set="all">Wszystkie posiłki</button></div>
    <p class="sub mg-sum">${tot} ${plural(tot, "posiłek", "posiłki", "posiłków")} w planie${less.length ? ` · mniej: ${less.join(", ")}` : " · wszystkie dni pełne"}. Kalorie dnia bez zmian – rozkładają się na pozostałe posiłki.</p></div>`;
}
async function loadNextPrep() {
  // W niedzielę „Dziś” pokazuje sesję meal prepu z planu na następny tydzień.
  S.nextPrep = null;
  if (new Date().getDay() !== 0) return;
  const w = shiftWeek(S.data.current_week, 1);
  try { const p = await api(`api/plans/${w}`); if (p.prep_mode === "weekly" && p.prep?.sessions?.some(x => x.day < 0)) S.nextPrep = { week: w, ses: p.prep.sessions.find(x => x.day < 0) }; }
  catch { /* brak planu na przyszły tydzień */ }
}
function sessionLine(ses, extra = "") {
  const done = ses.tasks.filter(x => x.checked).length;
  return `ok. <b>${fmtMin(ses.minutes)}</b>${ses.active && ses.active < ses.minutes ? ` · przy kuchni ~${fmtMin(ses.active)}` : ""} · ${ses.tasks.length} ${plural(ses.tasks.length, "zadanie", "zadania", "zadań")}${done ? ` · ${done}/${ses.tasks.length} ${ic("check")}` : ""}${extra}`;
}

/* ---------- Widok: Dziś ---------- */
function viewToday() {
  const cw = S.data.current_week, today = todayIso(), now = new Date();
  let h = `<div class="head"><div><h1>Dziś</h1><p class="sub">${DAY_FULL[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}</p></div>
    <div class="row">${wakeBtn()}<a class="btn ghost" href="#/tydzien">Cały tydzień</a></div></div>`;
  const extra = S.nextPrep ? [todoRow("chef", "Meal prep na przyszły tydzień", sessionLine(S.nextPrep.ses),
    `<button class="btn small primary" data-act="openprep" data-w="${S.nextPrep.week}">Zaczynam</button>`)] : [];
  const p = S.plan && S.planWeek === cw ? S.plan : null;
  if (!p) return h + (extra.length ? `<section class="todo">${extra.join("")}</section>` : "") + emptyPlan("Ułóż plan na ten tydzień – aplikacja dobierze dania, przeliczy porcje i przygotuje listę zakupów.");
  const di = p.days.findIndex(d => d.date === today);
  if (di < 0) return h + `<div class="card empty"><p>Dzisiejszego dnia nie ma w planie.</p><a class="btn" href="#/tydzien">Zobacz tydzień</a></div>`;
  if (p.days[di].off) return h + (extra.length ? `<section class="todo">${extra.join("")}</section>` : "") + offDayHtml(di);
  S.day = di;
  return h + dayHtml(p, di, { extra, stale: true });
}
/* ---------- Widok: Tydzień ---------- */
function viewWeek() {
  let h = weekHead("Tydzień", !!S.plan);
  const p = S.plan;
  if (!p) return h + emptyPlan("Aplikacja dobierze dania według ustawień i profili, przeliczy porcje dla każdej osoby i przygotuje listę zakupów.");
  h += staleBanner(p);
  const prep = p.prep_mode === "weekly" ? p.prep : null;
  if (S.wday === "prep" && prep?.sessions?.length) {
    return h + `<div class="daynav"><button class="btn small ghost" data-act="backweek">← Tydzień</button></div>` + backBar() + prepView(p);
  }
  if (typeof S.wday === "number" && S.wday >= 0 && S.wday < p.days.length) {
    const i = S.wday, d = p.days[i];
    S.day = i;
    return h + `<div class="daynav"><button class="btn small ghost" data-act="backweek">← Tydzień</button><span class="spacer"></span>
      <button class="btn ghost icon" data-act="day" data-i="${i - 1}" ${i ? "" : "disabled"} aria-label="Poprzedni dzień">‹</button>
      <b>${esc(d.name)} ${shortDate(d.date)}</b>
      <button class="btn ghost icon" data-act="day" data-i="${i + 1}" ${i < p.days.length - 1 ? "" : "disabled"} aria-label="Następny dzień">›</button></div>` + backBar() + dayHtml(p, i)
      + (!d.off && activeDays(p).length > 1 ? `<div class="row dropday"><span class="spacer"></span><button class="btn small danger" data-act="dropsheet" data-day="${i}">Usuń ten dzień z planu</button></div>` : "");
  }
  h += cookingCard(p);
  if (p.warnings.length && !staleText(p)) h += `<details class="alert"><summary>${p.warnings.length === 1 ? "1 uwaga do planu" : p.warnings.length + " uwagi do planu"}</summary>${p.warnings.map(w => `<p>${esc(w)}</p>`).join("")}</details>`;
  const today = todayIso(), tol = tolerance();
  const kcalDots = d => p.persons.map((pe, k) => {  // T3: kropka = w granicy ±tol% od aktualnego celu
    const v = (d.totals[pe.id] || [0])[0], tg = curTarget(p, pe.id) || 1, off = Math.abs(v / tg * 100 - 100) > tol;
    return `<span class="kd" title="${esc(pe.name)}: ${fmt(v)} z ${fmt(tg)} kcal${off ? ", poza granicą" : ""}"><i class="dot ${off ? "off" : "ok"}"></i><b class="pc p${k % 2}">${esc(pe.name[0])}</b> ${fmt(v)}</span>`;
  }).join("");
  const anyBatch = !prep && p.days.some(d => d.meals.some(m => m.batch?.length > 1));
  h += `<div class="legend">${anyBatch ? `<span><i class="sw"></i>obiad gotowany raz na kilka dni</span>` : ""}<span><i class="dot ok"></i>kcal w granicy ±${String(tol).replace(".", ",")}% celu</span><span><i class="dot off"></i>poza granicą</span></div>`;
  h += weekMatrix(p, kcalDots);
  h += `<div class="weekgrid">${p.days.map((d, i) => {
    if (d.off) return `<div class="card dayrow off ${d.date === today ? "today" : ""}"><div class="dr-head"><b>${esc(d.name)}</b><span class="sub">${shortDate(d.date)}</span><span class="spacer"></span>
      <span class="sub">poza planem</span><button class="btn small ghost" data-act="plansheet" data-day="${i}">Zaplanuj</button></div></div>`;
    const fresh = prep?.fresh?.[String(i)] || {};
    return `<div class="card dayrow ${d.date === today ? "today" : ""}" data-act="day" data-i="${i}" role="button" tabindex="0">
      <div class="dr-head"><b>${esc(d.name)}</b><span class="sub">${shortDate(d.date)}</span>${d.date === today ? '<span class="chip on">dziś</span>' : ""}${mealCountChip(d)}<span class="spacer"></span>
        <span class="dr-kcal">${kcalDots(d)}</span></div>
      <ul class="dr-meals">${d.meals.map(m => { const sl = p.slots[m.slot], sp = m.split, f = fresh[String(m.slot)];
        if (m.skip) return `<li class="skip"><span class="t">${esc(sl.time || "")}</span><span class="n">Pominięto: ${esc(sl.name)}</span></li>`;
        const fi = f ? (f.from_freezer.length ? ic("snow") : f.from_fridge.length ? ic("box") : "") : "";
        const batch = !prep && m.batch?.length > 1;
        const chip = !sp ? "" : sp.mode === "shared" ? `${ic("pot")} ${p.persons.map(pe => sp.parts[pe.id]).join(":")}` : `${ic("pieces")} ${p.persons.map(pe => sp.counts[pe.id]).join("+")}`;
        return `<li class="${batch ? "batch" : ""}"><span class="t">${esc(sl.time || "")}</span><span class="n">${esc(niceName(m.name))}</span>${fi ? `<span title="Z meal prepu">${fi}</span>` : ""}${batch ? `<small class="spl">na zapas</small>` : chip ? `<small class="spl">${chip}</small>` : ""}</li>`; }).join("")}</ul></div>`;
  }).join("")}</div>`;
  return h;
}
function mealCountChip(d) {  // M2: „4 posiłki”, gdy dzień ma mniej posiłków niż w Ustawieniach
  const n = d.meals.filter(m => !m.skip).length;
  return n < d.meals.length ? `<span class="chip new">${n} ${plural(n, "posiłek", "posiłki", "posiłków")}</span>` : "";
}
function cookingCard(p) {  // gotowanie „na zapas” jest w tabeli tygodnia (T2); tu zostają tylko sesje meal prep
  if (p.prep_mode === "weekly" && p.prep?.sessions?.length) {
    const sun = addDays(p.days[0].date, -1);
    return `<div class="card cooking"><h2>${ic("chef")} Gotowanie w tym tygodniu${p.prep_limit ? ` <small>limit niedzieli ${fmtMin(p.prep_limit)}</small>` : ""}</h2>${p.prep.sessions.map(ses => `<div class="ck-row">
      <div><b>${ses.day < 0 ? `Niedziela ${shortDate(sun)}` : `Środa wieczorem ${shortDate(p.days[2].date)}`}</b><br><small class="sub">${sessionLine(ses)}</small></div>
      <button class="btn small ${ses.day < 0 ? "primary" : ""}" data-act="day" data-i="prep">Lista zadań</button></div>`).join("")}
      <p class="sub">Reszta to szybkie wykończenia w dniu posiłku – zobaczysz je przy daniach.</p></div>`;
  }
  return "";
}
function weekMatrix(p, kcalDots) {  // T1: dni w wierszach, pory posiłków w kolumnach; obiad na kilka dni = jedno scalone pole
  const today = todayIso(), prep = p.prep_mode === "weekly" ? p.prep : null, ns = p.slots.length;
  let h = `<div class="wm-wrap"><div class="wm" style="--cols:${ns}"><div class="wm-h" style="grid-row:1;grid-column:1"></div>`
    + p.slots.map((s, k) => `<div class="wm-h" style="grid-row:1;grid-column:${k + 2}">${esc(s.name)}<b>${esc(s.time || "")}</b></div>`).join("")
    + `<div class="wm-h" style="grid-row:1;grid-column:${ns + 2}">kcal</div>`;
  p.days.forEach((d, di) => {
    const row = di + 2, fresh = prep?.fresh?.[String(di)] || {}, isT = d.date === today;
    h += `<button class="wm-d ${isT ? "today" : ""} ${d.off ? "off" : ""}" style="grid-row:${row};grid-column:1" data-act="day" data-i="${di}"><b>${esc(d.name)}</b><small>${shortDate(d.date)}${isT ? ", dziś" : ""}</small></button>`;
    if (d.off) {
      h += `<div class="wm-off" style="grid-row:${row};grid-column:2 / span ${ns + 1}"><span>poza planem</span><button class="btn small ghost" data-act="plansheet" data-day="${di}">Zaplanuj</button></div>`;
      return;
    }
    d.meals.forEach(m => {
      if (m.skip) { h += `<div class="wm-c skip" style="grid-row:${row};grid-column:${m.slot + 2}" title="Pominięto: ${esc(p.slots[m.slot].name)}">—</div>`; return; }
      const b = !prep && m.batch?.length > 1 ? m.batch : null;
      const run = b && b.every((x, j) => !j || x === b[j - 1] + 1);
      if (run && b[0] !== di) return;  // dzień objęty scalonym polem z wcześniejszego wiersza
      let note = "";
      if (b) {
        const c = p.schedule.filter(c => c.name === m.name && Math.max(0, c.cook_day) <= b[0]).pop();
        note = `<small class="wm-n">${ic("pot")} ${c ? `gotujesz: ${esc(c.label)}, ok. ${c.time} min` : `na zapas: ${b.map(x => p.days[x].short).join(" + ")}`}</small>`;
      } else if (m.split) {
        const sp = m.split;
        note = `<small class="wm-n">${sp.mode === "shared" ? `${ic("pot")} garnek ${p.persons.map(pe => sp.parts[pe.id]).join(" : ")}` : `${ic("pieces")} ${p.persons.map(pe => sp.counts[pe.id]).join(" + ")} szt.`}</small>`;
      }
      const f = fresh[String(m.slot)];
      if (f && (f.from_freezer.length || f.from_fridge.length)) note += `<small class="wm-n">${f.from_freezer.length ? `${ic("snow")} z zamrażarki` : `${ic("box")} z lodówki`}</small>`;
      h += `<button class="wm-c ${b ? "batch" : ""}" style="grid-row:${row} / span ${run ? b.length : 1};grid-column:${m.slot + 2}" data-act="day" data-i="${di}"><span>${esc(niceName(m.name))}</span>${note}</button>`;
    });
    h += `<div class="wm-k" style="grid-row:${row};grid-column:${ns + 2}">${kcalDots(d)}</div>`;
  });
  return h + `</div></div>`;
}
/* ---------- Jeden dzień (Dziś i podgląd dnia w Tygodniu) ---------- */
function todoRow(icon, title, sub = "", end = "") {
  return `<div class="todo-r">${ic(icon, "todo-i")}<div class="todo-t"><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</div>${end ? `<div class="todo-e">${end}</div>` : ""}</div>`;
}
function portionBar(p, m, full) {  // podział porcji między osoby: pasek w kolorach osób + kcal
  const sp = m.split, shared = sp?.mode === "shared";
  const n = pe => !sp ? 0 : shared ? sp.parts[pe.id] || 0 : sp.counts[pe.id] || 0;
  const kc = pe => fmt((m.nutrition[pe.id] || [0])[0]);
  const how = !sp ? "" : shared ? `garnek ${p.persons.map(n).join(" : ")}` : `${p.persons.map(n).join(" + ")} szt.`;
  const bar = sp ? `<span class="pbar" role="img" aria-label="Podział: ${esc(p.persons.map(pe => `${pe.name} ${n(pe)}`).join(", "))}">${p.persons.map((pe, i) =>
    `<i class="p${i % 2}" style="flex:${n(pe) || 0.001}"></i>`).join("")}</span>` : "";
  const leg = p.persons.map((pe, i) => `<span class="pt p${i % 2}"><b>${esc(pe.name)}</b> ${full && sp
    ? (shared ? `${n(pe)} ${plural(n(pe), "część", "części", "części")}, ` : `${n(pe)} szt., `) : ""}${kc(pe)} kcal</span>`).join("");
  return `<span class="portion">${bar}<span class="pleg">${leg}${!full && how ? `<span class="pnote">${how}</span>` : ""}</span></span>`;
}
function heroHtml(p, day, di, next) {
  if (next >= 0) {  // D1: najbliższy posiłek
    const m = day.meals[next], slot = p.slots[m.slot], key = `${S.planWeek}:${di}-${next}`, r = recipeMap()[m.recipe];
    const now = new Date(), t = minutesOf(slot.time), diff = t === null ? null : t - (now.getHours() * 60 + now.getMinutes());
    const when = diff === null ? "" : diff > 0 ? `za ${fmtMin(diff)}` : "teraz";
    const cookToday = p.schedule.some(c => Math.max(0, c.cook_day) === di && c.name === m.name);
    return `<section class="hero" aria-label="Najbliższy posiłek"><p class="hero-when"><b>${esc(slot.time || "")}</b> ${esc(slot.name)}${when ? ` <i>${when}</i>` : ""}${cookToday ? " · gotujesz dziś na zapas" : ""}</p>
      <h2>${esc(niceName(m.name))}</h2>${portionBar(p, m, true)}
      <div class="row"><button class="btn primary" data-act="mealgo" data-key="${key}" data-t="gotowanie">${ic("pot")} Gotuj${r?.time ? `, ok. ${r.time} min` : ""}</button>
        <button class="btn" data-act="mealgo" data-key="${key}" data-t="porcja">${ic("scale")} Porcje</button>
        <button class="btn" data-act="swap" data-slot="${next}">${ic("swap")} Zamień danie</button></div></section>`;
  }
  // D6: po ostatnim posiłku – co jutro
  const nd = p.days[di + 1], first = nd?.off ? null : nd?.meals.find(m => !m.skip);
  return `<section class="hero done" aria-label="Jutro"><p class="hero-when">Wszystkie posiłki na dziś za Wami</p>
    <h2>${first ? `Jutro o ${esc(p.slots[first.slot].time || "")}: ${esc(niceName(first.name))}` : nd ? "Jutro jest poza planem" : "Jutro zaczyna się nowy tydzień"}</h2>
    <div class="row">${nd ? `<button class="btn primary" data-act="gotoday" data-i="${di + 1}">Pokaż jutro</button>`
      : `<button class="btn primary" data-act="openweek" data-w="${shiftWeek(p.week, 1)}">Pokaż przyszły tydzień</button>`}
      <a class="btn" href="#/zakupy">Lista zakupów</a></div></section>`;
}
function balanceHtml(p, day, stale) {  // D4: bilans kcal względem aktualnego celu + co się zmieniło
  const tol = tolerance(), nOn = day.meals.filter(m => !m.skip).length;
  const rows = p.persons.map((pe, i) => {
    const t = day.totals[pe.id] || [0, 0, 0, 0], tg = curTarget(p, pe.id) || 1, pct = t[0] / tg * 100, off = Math.abs(pct - 100) > tol;
    return `<div class="who p${i % 2}"><div class="who-h"><b>${esc(pe.name)}</b><span><strong>${fmt(t[0])}</strong> / ${fmt(tg)} kcal${nOn < day.meals.length ? ` · ${nOn} ${plural(nOn, "posiłek", "posiłki", "posiłków")}` : ""}</span></div>
      <div class="meter" role="img" aria-label="${fmt(t[0])} z ${fmt(tg)} kcal"><i style="width:${Math.min(100, pct)}%"></i></div>
      <div class="macros">B ${t[1]} g · W ${t[2]} g · T ${t[3]} g${off ? ` · <b class="offtxt">${pct > 100 ? "+" : "−"}${Math.round(Math.abs(pct - 100))}% od celu</b>` : ""}</div></div>`;
  }).join("");
  const st = stale ? staleText(p) : "";
  return `<section class="balance" aria-label="Bilans kcal">${rows}${st ? `<div class="warnnote"><span>${esc(st)}</span>
    <button class="btn small" data-act="refreshplan">Przelicz porcje</button></div>` : ""}</section>`;
}
function dayHtml(p, di, opt = {}) {
  S.day = di;
  if (p.days[di].off) return offDayHtml(di);
  const today = todayIso(), day = p.days[di], isToday = day.date === today;
  const prep = p.prep_mode === "weekly" ? p.prep : null;
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  let next = -1;
  if (isToday) next = day.meals.findIndex(m => { if (m.skip) return false; const t = minutesOf(p.slots[m.slot].time); return t === null || t + 45 >= nowMin; });
  let h = isToday ? `<div class="today-top">${heroHtml(p, day, di, next)}${balanceHtml(p, day, opt.stale)}</div>` : balanceHtml(p, day, opt.stale);
  // D2: wszystko, co trzeba zrobić w kuchni, w jednej liście
  const rows = [...(opt.extra || [])];
  if (prep) {
    const thaw = prep.thaw?.[String(di)] || [];
    if (thaw.length) rows.push(todoRow("snow", "Wieczorem przenieś z zamrażarki do lodówki", thaw.map(esc).join(", ")));
    for (const x of prep.sessions.filter(x => x.day === di)) rows.push(todoRow("chef", `${isToday ? "Dziś wieczorem" : "Wieczorem"}: krótka sesja meal prep`,
      sessionLine(x), `<button class="btn small" data-act="openprep" data-w="${p.week}">Lista zadań</button>`));
  }
  for (const c of p.schedule.filter(s => Math.max(0, s.cook_day) === di)) {
    rows.push(todoRow("pot", `${c.cook_day < 0 ? "Ugotuj przed tygodniem" : "Gotujesz na zapas"}: ${esc(niceName(c.name))}`, `obiad na: ${esc(c.for)} · ok. ${c.time} min`));
  }
  const dayMise = (prep ? prep.mise_day : p.mise_days)?.[String(di)] || [];
  const mkey = dayMise.length ? "mise:" + dayMise[0].id : "", mopen = S.miseOpen.has(mkey);
  const [dd, dt] = cookProgress(dayMise.flatMap(x => x.cuts.map(c => c.checked)));
  if (dayMise.length) rows.push(todoRow("knife", prep ? "Krojenie na dziś (na świeżo)" : "Krojenie na dziś", esc(dayMise.map(x => x.product).join(", ")),
    `<span class="todo-p">${dd === dt ? "gotowe" : `${dd} z ${dt}`}</span><button class="btn small" data-act="misecard" data-key="${esc(mkey)}" aria-expanded="${mopen}">${mopen ? "Zwiń" : "Otwórz"}</button>`));
  if (rows.length) h += `<section class="todo" aria-label="Do zrobienia w kuchni"><h2 class="sec">Do zrobienia w kuchni</h2>${rows.join("")}</section>`;
  if (mopen) h += cookBar(`${ic("knife")} Krojenie na dziś`, dd, dt) + miseCard(dayMise, prep ? "Najpierw przygotuj składniki na dziś (na świeżo)" : "Najpierw przygotuj składniki na dziś");
  // D3, D5: plan dnia jako oś czasu
  const R = recipeMap();
  // I1: w poziomie (od ok. 1000 px) dwie kolumny – z lewej „teraz”, z prawej plan dnia; wężej jedna pod drugą
  h = `<div class="daygrid"><div class="dg-left">${h}</div><div class="dg-right">`;
  h += `<section class="plan-day" aria-label="Plan dnia"><h2 class="gt">Plan dnia</h2><div class="lista pd">`;
  day.meals.forEach((m, si) => {
    const slot = p.slots[m.slot], r = R[m.recipe];
    const czas = `<span class="czas">${esc(slot.time || "—")}</span>`;
    if (m.skip) {  // M3: pominięty posiłek – „Dodaj z powrotem”
      h += `<div class="pdr skip"><div class="pdh">${czas}<span class="tx"><b>Pominięto: ${esc(slot.name)}</b><small>kcal rozłożone na pozostałe posiłki</small></span>
        <button class="btn small" data-act="swap" data-slot="${si}">${ic("plus")} Dodaj z powrotem</button></div></div>`;
      return;
    }
    const key = `${S.planWeek}:${S.day}-${si}`, open = S.open.has(key);
    const past = isToday && (next === -1 || si < next), isNext = isToday && si === next;
    const t = minutesOf(slot.time), diff = t === null ? null : t - nowMin;
    const when = isNext && diff !== null ? (diff > 0 ? `za ${fmtMin(diff)}` : "teraz") : "";
    const batch = m.batch && !prep ? `<span class="plak" title="Ugotujesz raz na kilka dni">na zapas: ${m.batch.map(x => p.days[x].short).join(" + ")}</span>` : "";
    const body = !open ? "" : r ? mealBody(p, day, m, si, key, r, prep) : `<div class="meal-body"><p class="missing">Tego przepisu nie ma w bibliotece, więc nie pokażę składników ani kroków. Zamień danie albo przenieś je na inny dzień.</p>
      <div class="row mactions"><button class="btn small" data-act="swap" data-slot="${si}">${ic("swap")} Zamień danie</button>
      <button class="btn small" data-act="move" data-slot="${si}">${ic("move")} Inny dzień</button></div></div>`;
    const kcal = p.persons.map((pe, i) => `<span class="p${i}"><b>${esc(pe.name)}</b> ${fmt((m.nutrition[pe.id] || [0])[0])} kcal</span>`).join("");
    h += `<div class="pdr ${past ? "zjedz" : ""} ${isNext ? "teraz" : ""} ${open ? "open" : ""}" data-mkey="${esc(key)}"><div class="pdh" data-act="meal" data-key="${key}" role="button" tabindex="0" aria-expanded="${open}">${czas}
      <span class="tx"><small>${esc(slot.name)}${when ? ` · <b class="when">${when}</b>` : ""}</small><b>${esc(niceName(m.name))}</b><span class="kc">${kcal}${batch}</span></span>
      ${past ? `<span class="kol zrob">${ic("check")}</span>` : ""}${CHEVRON}</div>${body}</div>`;
  });
  return h + `</div></section></div></div>`;
}
function mealBody(p, day, m, si, key, r, prep) {
  const P = prodMap(), sp = m.split;
  const isCook = !prep && m.batch && m.batch[0] === S.day;
  const days = isCook ? m.batch.length : 1;
  const sum = k => p.persons.reduce((a, pe) => a + ((m.portions[pe.id] || {})[k] || 0), 0);
  const totOf = k => (sp ? (sp.total[k] || sum(k)) : sum(k)) * days;
  const tab = S.mtab[key] || "porcja";
  const hasAll = !!sp || isCook;
  if (!S.mperson || (S.mperson !== "all" && !p.persons.some(pe => pe.id === S.mperson))) S.mperson = p.persons[0]?.id;
  const who = S.mperson === "all" && !hasAll ? p.persons[0].id : S.mperson;
  const tabs = `<div class="filters" role="tablist">${[["porcja", "Porcja"], ["gotowanie", "Gotowanie"], ["makro", "Makro"]].map(([k, v]) =>
    `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? "active" : ""}" data-act="mtab" data-key="${key}" data-t="${k}">${v}</button>`).join("")}</div>`;
  let inner = "";
  if (tab === "porcja") {
    const seg = `<div class="filters">${p.persons.map(pe => `<button class="${who === pe.id ? "active" : ""}" data-act="mperson" data-id="${pe.id}">${esc(pe.name)}${sp ? ` <small>${sp.mode === "shared" ? sp.parts[pe.id] + "/" + sp.total_parts : sp.counts[pe.id] + " szt."}</small>` : ""}</button>`).join("")}
      ${hasAll ? `<button class="${who === "all" ? "active" : ""}" data-act="mperson" data-id="all">${isCook ? `Całość na ${days} dni` : "Całość"}</button>` : ""}</div>`;
    const rows = r.ingredients.map(i => { const k = i.product, g = who === "all" ? totOf(k) : (m.portions[who] || {})[k] || 0;
      return `<li><span>${esc(k)}${cutTag(r, k)}</span><b>${who !== "all" && sp ? "≈ " : ""}${amountText(P[k], Math.round(g))}</b></li>`; }).join("");
    const n = who === "all" ? null : m.nutrition[who] || [0, 0, 0, 0];
    inner = `${splitBanner(p, m, si, isCook)}${seg}<ul class="portion">${rows}</ul>
      ${n ? `<p class="sub">${fmt(n[0])} kcal · białko ${Math.round(n[1])} g · węglowodany ${Math.round(n[2])} g · tłuszcze ${Math.round(n[3])} g</p>` : ""}`;
  } else if (tab === "gotowanie") {
    const fr = prep?.fresh?.[String(S.day)]?.[String(m.slot)];
    const freshBox = fr && (fr.from_fridge.length || fr.from_freezer.length) ? `<div class="freshbox"><b>${ic("bolt")} Dziś na świeżo · ok. ${fr.minutes} min</b>
      <p class="sub">Z lodówki: ${esc([...fr.from_fridge, ...fr.from_freezer].join(", "))}${fr.from_freezer.length ? " (rozmrożone)" : ""}</p>
      <ol>${stepsWithChips(fr.steps, fr.step_items)}</ol>${seasList(fr.seasonings)}</div>` : "";
    const inMise = miseLists(p).some(l => l.some(x => x.cuts.some(c => c.recipes.includes(r.name))));
    const miseNote = cutBox(r, inMise ? `Krojenie robisz raz na początku ${prep ? "sesji meal prep lub dnia" : "dnia"} (lista „Najpierw przygotuj składniki”) – sprawdź przed wrzuceniem.` : "");
    inner = `<div class="cookmode">${inPrepHtml(r)}${miseNote}${freshBox}${instructionsHtml(r, `${S.planWeek}:${key}`, isCook ? days : 0, Object.fromEntries(r.ingredients.map(i => [i.product, totOf(i.product)])))}</div><p class="sub">Łącznie ok. ${r.time} min. Kliknij krok, żeby go odhaczyć.</p>`;
  } else {
    inner = `<div class="tscroll"><table class="ing"><thead><tr><th></th>${p.persons.map(pe => `<th>${esc(pe.name)}</th>`).join("")}</tr></thead><tbody>
      ${[["kcal", 0, ""], ["Białko", 1, " g"], ["Węglowodany", 2, " g"], ["Tłuszcze", 3, " g"]].map(([l, ix, u]) =>
        `<tr><td>${l}</td>${p.persons.map(pe => `<td><b>${fmt((m.nutrition[pe.id] || [0, 0, 0, 0])[ix])}${u}</b></td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="sub">Porcje są dobrane do dziennego celu kcal każdej osoby.</p>`;
  }
  return `<div class="meal-body">${tabs}<div class="mpanel">${inner}</div>
    <div class="row mactions"><button class="btn small" data-act="swap" data-slot="${si}">${ic("swap")} Zamień danie</button>
    <button class="btn small" data-act="quick" data-slot="${si}">${ic("fridge")} Z tego, co mam</button>
    <button class="btn small" data-act="move" data-slot="${si}">${ic("move")} Inny dzień</button>
    <button class="btn small ghost" data-act="recipe" data-id="${esc(r.id)}">Przepis</button><span class="spacer"></span>${rateHtml(r)}</div></div>`;
}
function planMenu() {
  const p = S.plan;
  openModal(`<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>Plan · ${weekLabel(p.week)}</h2>
    <div class="pick">
      <button data-act="refreshplan"><b>⟳ Przelicz porcje</b><br><small>Te same dania, aktualne ustawienia posiłków i cele kcal. Odhaczone zakupy zostają.</small></button>
      <button data-act="plansheet" data-again="1"><b>↻ Ułóż plan od nowa</b><br><small>Nowe dania na cały tydzień – generator albo agent diety.</small></button>
      ${activeDays(p).length > 1 ? `<button data-act="dropsheet"><b>${ic("close")} Usuń dni z planu</b><br><small>Np. wyjazd – dania z tych dni znikną, a lista zakupów się przeliczy.</small></button>` : ""}
      <a class="pickbtn" href="api/plans/${p.week}/export.md" download="${p.week}.md"><b>⤓ Pobierz plan</b><br><small>Plik Markdown z planem, przepisami i listą zakupów.</small></a>
    </div>
    ${p.agent ? `<details class="info"><summary>${ic("brain")} Dlaczego taki plan</summary>${p.agent.wishes ? `<p class="sub">Życzenia: ${esc(p.agent.wishes)}</p>` : ""}<p>${esc(p.agent.summary)}</p>
      ${Object.entries(p.agent.notes || {}).map(([d, n]) => `<p><b>${esc(p.days[+d]?.name || "")}:</b> ${esc(n)}</p>`).join("")}</details>` : ""}
    <details class="info"><summary>Założenia planu</summary><ul>${[...p.assumptions, ...p.warnings].map(a => `<li>${esc(a)}</li>`).join("")}</ul>
      <p class="sub">Ułożony: ${esc(p.generated.replace("T", " "))}${p.refreshed ? ` · przeliczony: ${esc(p.refreshed.replace("T", " "))}` : ""}</p></details>`);
}

const EQUIP_ICON = { piekarnik: ic("flame"), garnek: ic("pot"), patelnia: ic("pan"), blender: ic("blender"), "bez obróbki": ic("knife") };
function taskShort(x) {  // wszystkie składniki – bez ukrywania („+1”)
  const P = prodMap();
  return Object.entries(x.amounts || {}).map(([k, g]) => `${k} ${amountText(P[k], g)}`).join(", ");
}
/* ---------- Składniki przy krokach: który, ile, jak pokrojony, z której miski ---------- */
function stepChip(c) {
  const extra = [c.cut && `${ic("scissors")} ${c.cut}`, c.bowl && `miska „${niceName(c.bowl)}”`, c.again && `z kroku ${c.again}`].filter(Boolean);
  return `<span class="schip ${c.seasoning ? "seas" : ""}">${c.seasoning ? `${ic("salt")} ` : ""}<b>${esc(c.name)}</b> ${esc(c.text)}${extra.length ? `<small> · ${esc(extra.join(" · "))}</small>` : ""}</span>`;
}
function stepChips(list) { return list?.length ? `<span class="schips">${list.map(stepChip).join("")}</span>` : ""; }
function stepsWithChips(steps, si, liAttrs = () => "", extra = () => "") {  // si = {steps: [[chip]], other: [chip]} z planu
  return `${si?.other?.length ? `<p class="sub prepalso">Przygotuj też: ${stepChips(si.other)}</p>` : ""}
    ${steps.map((st, i) => `<li ${liAttrs(i)}>${esc(st)}${extra(i)}${stepChips(si?.steps?.[i])}</li>`).join("")}`;
}
function seasList(list) {
  return list?.length ? `<p class="sub seaslist">${ic("salt")} Przyprawy: ${list.map(x => `<b>${esc(x.name)}</b> ${esc(x.text)}`).join(" · ")}</p>` : "";
}
const SEAS_FORMS = { łyżeczka: ["łyżeczka", "łyżeczki", "łyżeczek", "łyżeczki"], łyżka: ["łyżka", "łyżki", "łyżek", "łyżki"],
  szczypta: ["szczypta", "szczypty", "szczypt", "szczypty"], ząbek: ["ząbek", "ząbki", "ząbków", "ząbka"],
  gałązka: ["gałązka", "gałązki", "gałązek", "gałązki"], liść: ["liść", "liście", "liści", "liścia"],
  garść: ["garść", "garście", "garści", "garści"] };
function seasText(amount, unit) {  // jak seasoning_text w nutrition.py
  if (unit === "szczypta" && amount >= 4) { amount /= 8; unit = "łyżeczka"; }
  if (unit === "łyżeczka" && amount >= 3) { amount /= 3; unit = "łyżka"; }
  const F = SEAS_FORMS[unit];
  if (!F) return `${Math.max(1, Math.round(amount))} ${unit}`;
  const form = n => n !== Math.floor(n) ? F[3] : n === 1 ? F[0] : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? F[1] : F[2];
  if (["szczypta", "ząbek", "gałązka", "liść", "garść"].includes(unit)) { const n = Math.max(1, Math.round(amount)); return `${n} ${form(n)}`; }
  const x = Math.max(0.5, Math.round(amount * 2) / 2);
  if (x === 0.5) return `pół ${F[3]}`;
  return `${Math.floor(x) || ""}${x % 1 ? "½" : ""} ${form(x)}`;
}
function recipeStepItems(r, amounts) {  // chipy dla przepisu z ilościami `amounts` ({produkt: g}) – w widoku posiłku i przepisu
  const refs = r.step_refs; if (!refs) return null;
  const P = prodMap(), base = recipeIngr(r);
  const baseSum = Object.values(base).reduce((a, b) => a + b, 0) || 1;
  const factor = Object.keys(base).reduce((a, k) => a + (amounts[k] || 0), 0) / baseSum;
  const seas = Object.fromEntries((r.seasonings || []).map(x => [x.name, x]));
  const lists = S.plan ? miseLists(S.plan).flat() : [];
  const chip = (x, i) => {
    const n = typeof x === "string" ? x : x.name, s = seas[n];
    if (s) return { name: n, text: seasText(s.amount * factor, s.unit), seasoning: true };
    const cut = cutOf(r, n)?.cut || "";
    const item = lists.find(it => it.product === n && it.cuts.some(c => c.recipes.includes(r.name)));
    const many = item && new Set(item.cuts.flatMap(c => c.recipes)).size > 1;
    const again = typeof x === "object" && x.first !== i ? x.first + 1 : null;
    return { name: n, text: amountText(P[n], amounts[n] || 0), cut, bowl: many ? r.name : "", again };
  };
  return { steps: refs.steps.map((st, i) => st.map(x => chip(x, i))), other: refs.other.map(x => chip(x)),
    seasonings: (r.seasonings || []).map(x => ({ name: x.name, text: seasText(x.amount * factor, x.unit) })) };
}
const ARROW = '<svg viewBox="0 0 24 24"><path d="M7 17L17 7M9 7h8v8"/></svg>';
function recipeLink(name, id) {  // L1: nazwa dania prowadzi do przepisu źródłowego
  return id && recipeMap()[id] ? `<button class="rl" data-act="recipe" data-id="${esc(id)}" title="Otwórz przepis">${esc(niceName(name))}${ARROW}</button>` : esc(niceName(name));
}
function recipeLinks(names, ids) { return (names || []).map((n, i) => recipeLink(n, (ids || [])[i])).join(" "); }
function recHint(x) {  // podpis akordeonu: ile kroków, czy są notatki „przed gotowaniem”
  const n = x.steps?.length || 0;
  return `<span class="drhint">${n ? `Przepis · ${n} ${plural(n, "krok", "kroki", "kroków")}` : "Szczegóły"}${x.before?.length ? " · przed gotowaniem" : ""}</span>`;
}
function recDetails(x, head, body) {  // cała karta (bez checkboxa) jest akordeonem – stuknięcie w nią rozwija przepis
  return `<details class="dishrec" data-dish="${esc(x.id)}" ${openDishes.has(x.id) ? "open" : ""}><summary>${head}${recHint(x)}</summary><div class="drbody">${body}</div></details>`;
}
function beforeBox(x) {
  return x.before?.length ? `<div class="tbefore"><b>Przed gotowaniem</b><ul>${x.before.map(b => `<li>${esc(b)}</li>`).join("")}</ul></div>` : "";
}
function taskRow(x) {  // zadanie wspólne (np. „Ugotuj: jajka”) – też zwinięte; stuknięcie kroku go przekreśla
  const stepAttrs = i => { const id = `${x.id}#${i}`;
    return `class="${doneSteps.has(id) ? "done" : ""}" data-act="step" data-s="${esc(id)}" title="Kliknij, aby odhaczyć"`; };
  const head = `<div class="thead"><span class="tn">${EQUIP_ICON[x.equipment] || ""} ${esc(x.name)}</span><span class="tm">~${x.minutes} min</span>
      <small class="ta">${esc(taskShort(x))}</small></div>${x.recipes.length ? `<p class="sub tlinks">do: ${recipeLinks(x.recipes, x.recipe_ids)}</p>` : ""}`;
  return `<div class="trow tfull ${x.checked ? "done" : ""}" data-anchor="${esc(x.id)}">
    <button class="checkzone" data-act="preptoggle" data-id="${esc(x.id)}" aria-pressed="${x.checked}" aria-label="${x.checked ? "Odznacz" : "Odhacz"}: ${esc(x.name)}">${checkBox(x.checked)}</button>
    <div class="tbody">${recDetails(x, head, `${beforeBox(x)}<ol class="stepl">${stepsWithChips(x.steps, x.step_items, stepAttrs)}</ol>${seasList(x.seasonings)}`)}</div></div>`;
}
const taskPhase = x => x.phase || (["piekarnik", "garnek"].includes(x.equipment) ? "start" : "meanwhile");
function sessionEntries(ses) {  // P3: etapy jednego dania razem, jako jedna karta z pełnym przepisem
  const cards = ses.dishes || {}, seen = new Set(), out = [];
  for (const t of ses.tasks) {
    const d = t.dish && cards[t.dish];
    if (!d) { out.push(t); continue; }
    if (seen.has(t.dish)) continue;
    seen.add(t.dish);
    const stages = ses.tasks.filter(x => x.dish === t.dish);
    out.push({ ...d, id: t.dish, isDish: true, stages, equipment: t.equipment, checked: stages.every(x => x.checked),
      phase: stages.some(x => taskPhase(x) === "start") ? "start" : "meanwhile" });
  }
  return out;
}
function dishCard(x) {  // P1: ta sama treść co karta przepisu; P2: kroki z innego etapu przygaszone z podpowiedzią
  const stepAttrs = i => { const id = `${x.id}#${i}`;
    return `class="${[doneSteps.has(id) && "done", x.tags?.[i] && "later"].filter(Boolean).join(" ")}" data-act="step" data-s="${esc(id)}" title="Kliknij, aby odhaczyć"`; };
  const tag = i => x.tags?.[i] ? ` <span class="steptag">${esc(x.tags[i])}</span>` : "";
  const one = x.stages.length === 1, s0 = x.stages[0];
  const toggle = t => `data-act="preptoggle" data-id="${esc(t.id)}" aria-pressed="${t.checked}" aria-label="${t.checked ? "Odznacz" : "Odhacz"}: ${esc(t.name)}"`;
  const head = `<div class="thead"><span class="tn">${EQUIP_ICON[x.equipment] || ""} ${recipeLink(x.recipe, x.recipe_id)}</span><span class="tm">~${x.minutes} min</span>
      <small class="ta">${esc(x.amount_text)}</small></div>
      ${one ? "" : `<div class="stages">${x.stages.map(t => `<button class="stage ${t.checked ? "done" : ""}" ${toggle(t)}>${checkBox(t.checked)}<span>${EQUIP_ICON[t.equipment] || ""} ${esc(t.name)} <small>~${t.minutes} min</small></span></button>`).join("")}</div>`}`;
  const body = `${beforeBox(x)}${seasList(x.seasonings)}<ol class="stepl">${stepsWithChips(x.steps, x.step_items, stepAttrs, tag)}</ol>
      ${x.storage ? `<div class="tstore"><b>${ic("snow")} Przechowywanie i odgrzewanie</b><p>${esc(x.storage)}</p></div>` : ""}`;
  return `<div class="trow tfull dish ${x.checked ? "done" : ""}" data-anchor="${esc(x.id)}">
    ${one ? `<button class="checkzone" ${toggle(s0)}>${checkBox(s0.checked)}</button>` : ""}
    <div class="tbody">${recDetails(x, head, body)}</div></div>`;
}
// Akordeon: przepis w karcie dania zwinięty; otwarty może być jeden naraz (stan przeżywa ponowne rysowanie)
const openDishes = new Set();
document.addEventListener("toggle", e => {
  const d = e.target;
  if (!(d instanceof HTMLDetailsElement) || !d.classList.contains("dishrec")) return;
  if (d.open) {
    openDishes.clear(); openDishes.add(d.dataset.dish);
    document.querySelectorAll("details.dishrec[open]").forEach(o => { if (o !== d) o.open = false; });
  } else openDishes.delete(d.dataset.dish);
}, true);
const entryRow = x => x.isDish ? dishCard(x) : taskRow(x);
/* ---------- Przygotowanie składników (krojenie na początku) ---------- */
function cutLine(c, x, multi) {
  return `${c.cut ? `<b class="cut">${ic("scissors")} ${esc(c.cut)}</b>` : `<b>${esc(c.action)}</b>`}${multi ? ` · <b>${esc(c.text)}</b>` : ""}${cutSrc(c.source)}
    ${c.cut ? `<br><small class="sub">${esc(c.action)}</small>` : ""} ${c.split?.length > 1
      ? `<div class="misesplit">${ic("bowl")} Odłóż do osobnych misek: ${c.split.map(x => `<span><b>${esc(niceName(x.recipe))}</b> ${esc(x.text)}</span>`).join("")}</div>`
      : ""}<div class="tlinks">${recipeLinks(c.recipes, c.recipe_ids)}</div>`;
}
function checkBox(on, part = false) {
  return `<span class="check ${on ? "on" : part ? "part" : ""}" aria-hidden="true">${part && !on ? "<i></i>" : CHECK}</span>`;
}
function miseRecipes(x) {  // dania z wszystkich cięć pozycji (bez powtórzeń): [nazwy, id]
  const names = [], ids = [];
  x.cuts.forEach(c => c.recipes.forEach((n, i) => { if (!names.includes(n)) { names.push(n); ids.push((c.recipe_ids || [])[i]); } }));
  return [names, ids];
}
function miseRow(x) {  // cały wiersz to przycisk – wygodnie palcem na iPadzie
  const multi = x.cuts.length > 1, some = x.cuts.some(c => c.checked);
  const head = `<div class="trow mise tap ${x.checked ? "done" : ""}" role="button" tabindex="0" data-act="misetoggle" data-id="${esc(x.id)}" data-anchor="${esc(x.id)}"
      aria-pressed="${x.checked}" aria-label="${x.checked ? "Odznacz" : "Odhacz"}${multi ? " wszystko" : ""}: ${esc(x.product)}">
    ${checkBox(x.checked, multi && some)}
    <div class="mise-b"><div class="mise-h"><span class="tn">${ic(x.meat ? "meat" : "knife")} ${esc(x.product)}</span><b>${esc(x.total_text)}</b></div>
      ${multi ? `<small class="sub">${x.cuts.length} ${plural(x.cuts.length, "sposób", "sposoby", "sposobów")} krojenia${some && !x.checked ? ` · ${x.cuts.filter(c => c.checked).length}/${x.cuts.length} ${ic("check")}` : ""}</small><div class="tlinks">${recipeLinks(...miseRecipes(x))}</div>` : `<div class="mise-c">${cutLine(x.cuts[0], x, false)}</div>`}</div></div>`;
  if (!multi) return head;
  return `<div class="misegrp ${x.checked ? "done" : ""}">${head}<div class="subs">${doneLast(x.cuts, c => `<div class="trow mise sub tap ${c.checked ? "done" : ""}" role="button" tabindex="0" data-anchor="${esc(c.id)}"
      data-act="misetoggle" data-id="${esc(c.id)}" aria-pressed="${c.checked}" aria-label="${c.checked ? "Odznacz" : "Odhacz"}: ${esc(x.product)} – ${esc(c.cut || c.action)}">
      ${checkBox(c.checked)}<div class="mise-b"><div class="mise-c">${cutLine(c, x, true)}</div></div></div>`, false)}</div></div>`;
}
const CUT_SRC = { steps: ["z kroków", "Odczytane z kroków przepisu – dokładny rozmiar uzupełni zadanie AI w Ustawieniach"],
  guess: ["bez opisu w przepisie", "Przepis nie mówi, jak kroić – uzupełni to zadanie AI w Ustawieniach → Instrukcje, porcjowanie i meal prep"] };
function cutSrc(src) { const x = CUT_SRC[src]; return x ? ` <small class="sub" title="${esc(x[1])}">(${x[0]})</small>` : ""; }
function cutOf(r, product) { return (r?.mise_view || []).find(x => x.product === product); }
function cutTag(r, product) { const c = cutOf(r, product); return c?.cut ? ` <small class="cuttag" title="${esc(c.action)}">${ic("scissors")} ${esc(c.cut)}</small>` : ""; }
function cutBox(r, note = "") {
  const items = (r?.mise_view || []); if (!items.length) return "";
  return `<div class="cutbox"><b>${ic("scissors")} Jak pokroić</b>${note ? `<p class="sub">${note}</p>` : ""}<ul>${items.map(x =>
    `<li><span>${esc(x.product)}</span> – ${x.cut ? `<b>${esc(x.cut)}</b>` : `<b>${esc(x.action)}</b>`}${cutSrc(x.source)}${x.cut && x.action ? `<br><small class="sub">${esc(x.action)}</small>` : ""}</li>`).join("")}</ul></div>`;
}
function miseLists(p) {
  const pr = p.prep_mode === "weekly" ? p.prep : null;
  return pr ? [...(pr.sessions || []).map(s => s.mise || []), ...Object.values(pr.mise_day || {})] : Object.values(p.mise_days || {});
}
function doneLast(list, rowFn, sep = true) {  // nieodhaczone na górze, odhaczone na dole (wyszarzone)
  const todo = list.filter(x => !x.checked), done = list.filter(x => x.checked);
  return todo.map(rowFn).join("") + (done.length ? `${sep ? `<div class="donesep">${ic("check")} Odhaczone (${done.length})</div>` : ""}${done.map(rowFn).join("")}` : "");
}
function miseCard(list, title) {
  if (!list?.length) return "";
  const done = list.filter(x => x.checked).length, meat = list.some(x => x.meat) && list.some(x => !x.meat);
  const key = "mise:" + list[0].id;  // karta nie zwija się sama – tylko gdy zwiniesz ją ręcznie
  return `<details class="card misecard cookmode" data-key="${esc(key)}" open><summary><span class="ico">${ic("knife", "big")}</span><div><b>${title}</b>
    <small class="sub">${list.length} ${plural(list.length, "produkt", "produkty", "produktów")}${done ? ` · ${done}/${list.length} ${ic("check")}` : ""} · pokrój wszystko naraz, potem gotuj</small></div>${CHEVRON}</summary>
    ${meat ? `<p class="sub">Najpierw warzywa i owoce, mięso i ryby na końcu – na osobnej desce.</p>` : ""}${doneLast(list, miseRow)}</details>`;
}
function cookProgress(units) { return [units.filter(Boolean).length, units.length]; }
function prepUnits(p) {  // zadania + cięcia ze wszystkich sesji
  return (p.prep?.sessions || []).flatMap(s => [...s.tasks.map(t => t.checked), ...(s.mise || []).flatMap(x => x.cuts.map(c => c.checked))]);
}
function cookBar(label, done, total) {
  return `<div class="cookbar"><div class="cb-t"><b>${label}</b><span>${done}/${total} ${ic("check")}</span>${wakeBtn()}</div>
    <div class="bar"><i style="width:${total ? done / total * 100 : 0}%"></i></div></div>`;
}
function prepView(p) {
  const [d0, t0] = cookProgress(prepUnits(p));
  return `<div class="cookmode">${cookBar(`${ic("chef")} Meal prep`, d0, t0)}` + p.prep.sessions.map(ses => {
    const done = ses.tasks.filter(x => x.checked).length;
    const entries = sessionEntries(ses);
    const start = entries.filter(x => taskPhase(x) === "start"), mid = entries.filter(x => taskPhase(x) !== "start");
    const mise = ses.mise || [], n0 = mise.length ? 1 : 0;
    const byDay = {};
    ses.tasks.forEach(x => x.containers.forEach(c => (byDay[c.day] ||= []).push(c)));
    const pack = Object.keys(byDay).map(Number).sort((a, b) => a - b).map(d => `<div class="pack"><b>${esc(p.days[d].short)} ${shortDate(p.days[d].date)}</b><ul>
      ${byDay[d].map(c => { const parts = c.label.split(" · ");
        return `<li>${ic(c.where === "freezer" ? "snow" : "box")} ${esc(parts[0])} <small class="sub">· ${esc(parts[2] || "")} · ${esc(c.who)}</small></li>`; }).join("")}</ul></div>`).join("");
    const sec = (n, title, hint, list) => list.length ? `<div class="card prepsec"><h3><span class="num">${n}</span> ${title}</h3><p class="sub">${hint}</p>${doneLast(list, entryRow)}</div>` : "";
    return `<div class="card prephead"><h2>${ic("chef")} ${esc(ses.label)}</h2>
        <p>${sessionLine(ses)}</p><div class="bar"><i style="width:${ses.tasks.length ? done / ses.tasks.length * 100 : 0}%"></i></div>
        <p class="sub">${ses.day < 0 ? (mise.length ? "Zacznij od pokrojenia wszystkiego naraz (krok 1). Potem nastaw piekarnik i garnki – robią się same, a Ty w tym czasie robisz resztę. " : "Zacznij od kroku 1 – to, co się piecze i gotuje, robi się samo, a Ty w tym czasie robisz krok 2. ") + "Przy każdym daniu stuknij „Przepis”, żeby rozwinąć pełne kroki – te na później są przygaszone, a stuknięty krok się przekreśla." : "Krótka sesja na czwartek–niedzielę: to, co nie dotrwałoby od niedzieli, a nie nadaje się do mrożenia."}</p></div>
      ${mise.length ? `<div class="card prepsec"><h3><span class="num">1</span> Krojenie i przygotowanie</h3><p class="sub">Wszystkie składniki z tej sesji naraz – w zadaniach niżej są już gotowe do użycia.${mise.some(x => x.meat) && mise.some(x => !x.meat) ? " Mięso i ryby na końcu, na osobnej desce." : ""}</p>${doneLast(mise, miseRow)}</div>` : ""}
      ${sec(n0 + 1, "Na start", "Piekarnik i garnki – nastaw i zostaw.", start)}
      ${sec(n0 + (start.length ? 2 : 1), "W międzyczasie", "Patelnia, sosy, składanie.", mid)}
      <div class="card prepsec"><h3><span class="num">${n0 + (start.length ? 1 : 0) + (mid.length ? 1 : 0) + 1}</span> Pakowanie</h3>
        <p class="sub">Przestudzone porcje do pojemników z karteczką dnia. ${ic("snow")} do zamrażarki, ${ic("box")} do lodówki.</p>${pack}</div>`;
  }).join("") + `</div>`;
}
function prepRefs(p, r) {  // L2: zadania sesji i pozycje krojenia z tym przepisem
  if (!p || !r) return [];
  const has = c => (c.recipe_ids || []).includes(r.id) || (!c.recipe_ids && c.recipes?.includes(r.name));
  const cut = (x, c) => `${c.cut ? `${ic("scissors")} ${c.cut}` : c.action}${c.split?.length > 1 ? `, miska „${niceName(r.name)}”` : ""}`;
  const out = [];
  if (p.prep_mode === "weekly" && p.prep) {
    const sun = addDays(p.days[0].date, -1);
    for (const ses of p.prep.sessions || []) {
      const when = ses.day < 0 ? `Niedziela ${shortDate(sun)}` : `Środa ${shortDate(p.days[2].date)}`;
      for (const x of ses.mise || []) for (const c of x.cuts) if (has(c))
        out.push({ label: `Krojenie · ${x.product}`, sub: `${when} · krok 1 · ${cut(x, c)}`, anchor: c.id, where: "prep" });
      for (const t of sessionEntries(ses)) if (t.isDish ? t.recipe_id === r.id : has(t)) {
        const ph = taskPhase(t) === "start" ? "Na start" : "W międzyczasie";
        const label = t.isDish ? `Pełny przepis${t.stages.length > 1 ? ` · ${t.stages.length} etapy` : ""}` : t.name;
        out.push({ label, sub: `${when} · ${ph} · ~${t.minutes} min`, anchor: t.id, where: "prep" });
      }
    }
  }
  const days = (p.prep_mode === "weekly" ? p.prep?.mise_day : p.mise_days) || {};
  for (const [d, items] of Object.entries(days)) for (const x of items) for (const c of x.cuts) if (has(c))
    out.push({ label: `Krojenie · ${x.product}`, sub: `${p.days[+d]?.name || ""} ${shortDate(p.days[+d]?.date || "")} · krojenie na dziś · ${cut(x, c)}`, anchor: c.id, where: d });
  return out;
}
function inPrepHtml(r) {
  const p = S.plan && S.planWeek === S.week ? S.plan : null, refs = prepRefs(p, r);
  if (!refs.length) return "";
  return `<div class="inprep"><b>${ic("chef")} W meal prepie tego tygodnia</b>${refs.map(x =>
    `<button class="ip" data-act="goprep" data-anchor="${esc(x.anchor)}" data-where="${esc(x.where)}" data-rid="${esc(r.id)}"><span>${esc(x.label)}<small>${esc(x.sub)}</small></span><span aria-hidden="true">›</span></button>`).join("")}</div>`;
}
function backBar() {  // L3: powrót do przepisu, z którego przyszło przejście
  const r = S.backRecipe && recipeMap()[S.backRecipe];
  return r ? `<div class="backbar"><span>Z przepisu „${esc(niceName(r.name))}”</span><span class="spacer"></span><button class="btn small" data-act="backrecipe">← Wróć do przepisu</button>
    <button class="btn small ghost icon" data-act="backclear" aria-label="Zamknij pasek">${ic("close")}</button></div>` : "";
}
function flashAnchor() {  // L3: przewiń, rozwiń i podświetl element sesji / krojenia
  const a = S.pendingAnchor; S.pendingAnchor = null; if (!a) return;
  const el = document.querySelector(`[data-anchor="${CSS.escape(a)}"]`); if (!el) return;
  el.querySelectorAll("details").forEach(d => { d.open = true; });
  el.closest("details")?.setAttribute("open", "");
  el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  el.classList.add("hl"); setTimeout(() => el.classList.remove("hl"), 2200);
}
function prepPlanHtml(r) {
  const pp = r.prep_plan; if (!pp || !(pp.components?.length || pp.on_day?.steps?.length)) return "";
  return `<details class="info prepinfo"><summary>${ic("chef")} Meal prep: ${pp.components.length ? pp.components.length + " etap(y) na zapas" : "w całości na świeżo"} · wykończenie ~${pp.on_day.minutes} min</summary>
    ${pp.components.map(c => `<p><b>${EQUIP_ICON[c.equipment] || ""} ${esc(c.name)}</b> <small class="sub">· ${esc(c.products.join(", "))} · lodówka ${c.fridge_days} dni · ${c.freezes ? "mrozi się" : "nie mrozić"}</small></p>
      <ol>${c.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol>`).join("")}
    <p><b>${ic("bolt")} W dniu posiłku</b></p><ol>${pp.on_day.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol></details>`;
}
function splitBanner(p, m, si, isCook) {
  const sp = m.split; if (!sp) return "";
  const who = f => p.persons.map(pe => `${esc(pe.name)} <b>${f(pe)}</b>`).join(", ");
  if (sp.mode === "pieces") {
    return `<div class="splitbox">${ic("pieces")} <b>${sp.total_units} szt.</b> (${esc(sp.unit)})${isCook && m.batch.length > 1 ? ` na dzień – ugotuj ${sp.total_units * m.batch.length} szt. na ${m.batch.length} dni` : ""}: ${who(pe => sp.counts[pe.id])}</div>`;
  }
  if (isCook && m.batch.length > 1) {
    const per = m.batch.map(d => { const s2 = p.days[d].meals[si].split; return s2?.mode === "shared" ? { d, s2 } : null; }).filter(Boolean);
    const same = per.every(x => x.s2.total_parts === sp.total_parts && p.persons.every(pe => x.s2.parts[pe.id] === sp.parts[pe.id]));
    return `<div class="splitbox">${ic("pot")} Ugotuj całość na ${m.batch.length} dni i rozłóż na <b>${m.batch.length} równe pojemniki</b> (po jednym na dzień).
      ${same ? `Każdego dnia podziel pojemnik na <b>${sp.total_parts} równe części</b>: ${who(pe => sp.parts[pe.id])}.`
        : `Pojemnik dziel na równe części: ${per.map(x => `${p.days[x.d].short} – ${x.s2.total_parts} części: ${who(pe => x.s2.parts[pe.id])}`).join("; ")}.`}</div>`;
  }
  return `<div class="splitbox">${ic("pot")} Gotujecie razem → podziel na <b>${sp.total_parts === 2 ? "2 równe części" : sp.total_parts + " równych części"}</b>: ${who(pe => sp.parts[pe.id])}</div>`;
}
function swapSheet(si) {
  const p = S.plan, m = p.days[S.day].meals[si], slot = p.slots[si];
  const persons = p.persons.filter(pe => p.targets[pe.id]);
  // Porcje w planie są skalowane do kcal każdej osoby, więc porównujemy makro po przeskalowaniu do tej samej porcji.
  const cur = Object.fromEntries(persons.map(pe => [pe.id, m.nutrition[pe.id] || [0, 0, 0, 0]]));
  const sgn = v => (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(Math.round(v));
  const rows = S.data.recipes.filter(r => r.slots.includes(slot.slot) && r.id !== m.recipe).map(r => {
    const base = macroOf(recipeIngr(r)); if (!base.kcal) return null;
    let score = 0;
    const per = persons.map(pe => {
      const c = cur[pe.id], f = (c[0] || p.targets[pe.id].kcal * slot.share) / base.kcal;
      const d = [base.p * f - c[1], base.c * f - c[2], base.f * f - c[3]];
      score += Math.abs(d[0]) * 1.5 + Math.abs(d[1]) + Math.abs(d[2]) * 1.5;
      return { pe, d, b: base.p * f };
    });
    return { r, per, score, ex: recipeExcluded(r) };
  }).filter(Boolean).sort((a, b) => a.ex - b.ex || a.score - b.score);
  const cls = v => Math.abs(v) < 3 ? "" : v > 0 ? "up" : "down";
  openModal(`<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>${m.skip ? "Dodaj z powrotem" : "Zamień"}: ${esc(slot.name)}</h2>
    <p class="sub">${esc(p.days[S.day].name)}${m.batch ? " – zmiana obejmie wszystkie dni tego meal prepu" : ""}. Porcje i lista zakupów przeliczą się same.</p>
    <p class="sub">${m.skip ? "Teraz: <b>pominięty</b> – wybrane danie wróci do dnia, a porcje pozostałych posiłków się zmniejszą." : `Teraz: <b>${esc(niceName(m.name))}</b> · ${persons.map(pe => { const c = cur[pe.id]; return `${esc(pe.name)} B ${Math.round(c[1])} / W ${Math.round(c[2])} / T ${Math.round(c[3])} g`; }).join(" · ")}.`}
      Dania są ułożone od <b>najbardziej podobnego makro</b>; liczby to różnica w gramach przy tej samej kaloryczności porcji.</p>
    <div class="pick"><button data-act="doswap" data-slot="${si}" data-recipe=""><b>${ic("dice")} Losowo</b><br><small>Dowolne pasujące danie</small></button>
    ${rows.map((x, i) => `<button data-act="doswap" data-slot="${si}" data-recipe="${esc(x.r.id)}" ${x.ex ? "disabled style='opacity:.5'" : ""}>
        <b>${esc(niceName(x.r.name))}</b>${i < 3 && !x.ex ? ' <span class="chip on">podobne makro</span>' : ""}<br>
        <small>ok. ${x.r.time} min${x.r.meal_prep ? " · na zapas" : ""}${x.ex ? " · wykluczone przez profil" : ""}</small>
        ${x.ex ? "" : `<span class="mdelta">${x.per.map(({ pe, d }) => `<span>${esc(pe.name)}: <i class="${cls(d[0])}">B ${sgn(d[0])}</i> <i class="${cls(d[1])}">W ${sgn(d[1])}</i> <i class="${cls(d[2])}">T ${sgn(d[2])}</i></span>`).join("")}</span>`}
      </button>`).join("")}</div>`);
}


/* ---------- Przeniesienie na inny dzień ---------- */
let MV = null;
function moveSheet(si, mode) {
  MV = { slot: si, mode: mode || "swap" };
  const p = S.plan, m = p.days[S.day].meals[si], slot = p.slots[si], copy = MV.mode === "copy";
  const days = p.days.map((d, di) => ({ d, di })).filter(x => x.di !== S.day && !x.d.off);
  openModal(`<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>Inny dzień: ${esc(slot.name)}</h2>
    <p class="sub">${esc(p.days[S.day].name)}: <b>${esc(niceName(m.name))}</b>.
      ${copy ? "Wybrany dzień dostanie to samo danie, ten dzień zostaje bez zmian." : "Danie zamieni się miejscami z tym, co jest w wybranym dniu."}
      Porcje i lista zakupów przeliczą się same.</p>
    ${m.batch ? `<p class="sub">To danie jest na zapas (${m.batch.map(x => p.days[x].short).join(" + ")}) – ${copy ? "kopia będzie gotowana osobno" : "ten dzień wypadnie z meal prepu"}.</p>` : ""}
    <div class="row"><button class="btn small ${copy ? "" : "primary"}" data-act="movemode" data-mode="swap">⇄ Zamień dni</button>
      <button class="btn small ${copy ? "primary" : ""}" data-act="movemode" data-mode="copy">⧉ Kopiuj</button></div>
    <div class="pick">${days.map(({ d, di }) => { const o = d.meals[si];
      return `<button data-act="domove" data-to="${di}"><b>${esc(d.name)}</b>${o.batch ? ' <span class="chip">na zapas</span>' : ""}<br>
        <small>Teraz: ${esc(niceName(o.name))}</small></button>`; }).join("")}</div>`);
}

/* ---------- Szybki zamiennik ---------- */
let Q = null;
function quickSheet(si) { Q = { slot: si, text: "", image: null, products: null, unknown: [], suggestions: [], loading: "", draft: null }; renderQuick(); }
function renderQuick() {
  const p = S.plan, slot = p.slots[Q.slot], ai = S.data.ai || {};
  let h = `<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>${ic("bolt")} Szybki zamiennik</h2>
    <p class="sub">${esc(p.days[S.day].name)} · ${esc(slot.name)}. Napisz, co masz, albo zrób zdjęcie lodówki.</p>
    <textarea data-q="text" rows="2" placeholder="np. jajka, szpinak, feta, chleb">${esc(Q.text)}</textarea>
    <div class="row" style="margin-top:8px">
      <label class="btn small" ${ai.available ? "" : `title="${esc(ai.reason || "")}"`} style="${ai.available ? "" : "opacity:.5;pointer-events:none"}">${ic("camera")} Zdjęcie
        <input type="file" accept="image/*" capture="environment" data-q="image" hidden></label>
      ${Q.image ? `<img src="${Q.image}" alt="" style="height:40px;border-radius:8px"> <button class="btn ghost small" data-act="qnoimg">usuń</button>` : ""}
      <span class="spacer"></span><button class="btn primary small" data-act="qsearch" ${Q.loading ? "disabled" : ""}>${Q.loading === "search" ? "Szukam…" : "Szukaj"}</button></div>
    ${ai.available ? "" : `<p class="sub" style="margin:6px 0 0">Zdjęcia i nowe dania wymagają klucza API. ${esc(ai.reason || "")}</p>`}`;
  if (Q.products) {
    h += `<h3 style="font-size:14px;margin:16px 0 6px">Masz w domu</h3><div class="chips">
      ${Q.products.map((n, i) => `<span class="chip prodsel">${esc(n)} <b data-act="qrm" data-i="${i}" style="cursor:pointer">${ic("close")}</b></span>`).join("") || '<span class="sub">nic nie rozpoznano</span>'}
      ${Q.unknown.map(n => `<span class="chip" title="Brak w bazie produktów">${esc(n)}?</span>`).join("")}</div>`;
    h += `<h3 style="font-size:14px;margin:16px 0 6px">Propozycje z bazy</h3><div class="pick">${Q.suggestions.map(s => {
      const need = s.have.length + s.missing.length;
      return `<button data-act="doswap" data-slot="${Q.slot}" data-recipe="${esc(s.recipe)}"><b>${esc(s.name)}</b> <span class="chip ${s.missing.length ? "" : "pc p0"}">${s.have.length}/${need}</span><br>
        <small>ok. ${s.time} min${s.missing.length ? " · brakuje: " + esc(s.missing.join(", ")) : " · masz wszystko"}</small></button>`; }).join("") || '<p class="sub">Żadne danie z bazy nie pasuje.</p>'}</div>`;
    if (ai.available) h += `<div class="row" style="margin-top:12px"><button class="btn small" data-act="qinvent" ${Q.loading ? "disabled" : ""}>${Q.loading === "invent" ? "Wymyślam…" : `${ic("spark")} Zaproponuj nowe danie (AI)`}</button></div>`;
  }
  if (Q.draft) {
    const n = nutr(Object.fromEntries(Q.draft.ingredients.map(i => [i.product, i.grams])));
    h += `<div class="prodform"><b>${esc(Q.draft.name)}</b> <small class="sub">ok. ${Q.draft.time} min · porcja bazowa ${fmt(n[0])} kcal</small>
      <p class="sub" style="margin:6px 0">${Q.draft.ingredients.map(i => `${esc(i.product)} ${i.grams} g`).join(" · ")}</p>
      ${instructionsHtml(Q.draft, "quick")}
      <button class="btn small primary" data-act="qaccept">Dodaj do przepisów i wybierz</button></div>`;
  }
  openModal(h);
}
async function quickSearch() {
  Q.loading = "search"; renderQuick();
  try {
    const body = { day: S.day, slot: Q.slot, text: Q.text };
    if (Q.products && !Q.image) { body.items = [...Q.products, ...Q.text.split(/[,;\n]/)]; }
    if (Q.image) body.image = Q.image;
    const out = await api(`api/plans/${S.week}/quick`, body);
    Object.assign(Q, { products: out.products, unknown: out.unknown, suggestions: out.suggestions, image: null, text: "" });
  } catch (e) { toast(e.message, true); }
  Q.loading = ""; if (Q) renderQuick();
}
async function quickResearch() {
  Q.loading = "search"; renderQuick();
  try {
    const out = await api(`api/plans/${S.week}/quick`, { day: S.day, slot: Q.slot, items: Q.products });
    Object.assign(Q, { products: out.products, suggestions: out.suggestions });
  } catch (e) { toast(e.message, true); }
  Q.loading = ""; renderQuick();
}
function shrinkImage(file) {
  return new Promise((ok, fail) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => fail(new Error("Nie udało się wczytać zdjęcia"));
    img.src = url;
  });
}

/* ---------- Widok: Zakupy ---------- */
// Układ list HAOS (dom-lista-card): lead z pogrubioną liczbą, blok postępu, grupy .gt + .lista z wierszami .poz.
function viewShop() {
  let h = weekHead("Zakupy");
  const p = S.plan;
  if (!p) return h + `<div class="card empty"><div class="big">${ic("cart")}</div><p>Brak planu na ten tydzień, więc nie ma listy zakupów.</p>
    <a class="btn primary" href="#/tydzien">Przejdź do planu</a></div>`;
  loadZakupy(); loadZakDom();
  // 1.28.2: ta sama lista co w aplikacji Zakupy – plus pozycje dopisane w Zakupach (tylko bieżący tydzień).
  // Jedna definicja w obu aplikacjach: „Z diety” = składniki przepisów, „Domowe” = wszystko dopisane ręcznie.
  const items = [...p.shopping.items, ...(S.week === isoWeek(new Date()) ? zakItems() : [])], done = items.filter(i => i.checked), left = items.filter(i => !i.checked);
  const groups = {};
  left.forEach(i => (groups[i.dept] ??= []).push(i));
  const depts = [...DEPT_ORDER, ...Object.keys(groups).filter(d => !DEPT_ORDER.includes(d))].filter(d => groups[d]);
  const pct = items.length ? Math.round(done.length / items.length * 100) : 0;
  const zDiety = left.filter(i => !i.custom).length, zDom = left.length - zDiety;
  if (S.deptSel && !depts.includes(S.deptSel)) S.deptSel = null;
  const shown = S.deptSel ? depts.filter(d => d === S.deptSel) : depts;
  // karta podsumowania jak w aplikacji Zakupy: lead, 4 kafle, blok z paskiem
  let body = `<section class="karta info"><div class="lead">${!items.length ? "<b>Lista jest pusta</b>, składniki z jadłospisu pojawią się same." : left.length ? `<b>${left.length} do kupienia</b>, ${zDiety ? `${zDiety} z jadłospisu` : "nic z jadłospisu"}.` : "<b>Wszystko kupione</b>."}</div>
    <div class="pory"><div class="pora"><span class="k">Do kupienia</span><span class="tt">${left.length}</span></div><div class="pora"><span class="k">Z diety</span><span class="tt">${zDiety}</span></div>
      <div class="pora"><span class="k">Domowe</span><span class="tt">${zDom}</span></div><div class="pora"><span class="k">Kupione</span><span class="tt">${done.length}</span></div></div>
    <div class="aq"><span class="aqi">${ic("cart")}</span><div class="b"><div class="l1"><span>Kupione: <b>${done.length} z ${items.length}</b></span><span class="c">${pct}%</span></div>
      <div class="sk" role="progressbar" aria-label="Kupione" aria-valuemin="0" aria-valuemax="${items.length}" aria-valuenow="${done.length}"><i style="width:${pct}%"></i></div></div></div></section>`;
  if (depts.length > 1) body += `<nav class="deptnav" aria-label="Działy sklepu"><button class="${!S.deptSel ? "active" : ""}" data-act="godept" data-d="">Wszystkie <small>${left.length}</small></button>${depts.map(d => `<button class="${S.deptSel === d ? "active" : ""}" data-act="godept" data-d="${esc(d)}">${esc(d)} <small>${groups[d].length}</small></button>`).join("")}</nav>`;
  body += `<div class="shopcols">${shown.map((d, i) => `<section class="dept" id="dept-${i}"><h3 class="gt">${esc(d)} · ${groups[d].length}</h3>
    <div class="lista">${groups[d].sort((a, b) => a.name.localeCompare(b.name, "pl")).map(itemHtml).join("")}</div></section>`).join("")}</div>`;
  if (done.length) {
    const sorted = [...done].sort((a, b) => (b.checked_at || "").localeCompare(a.checked_at || ""));
    body += `<details class="bought" ${S.boughtOpen ? "open" : ""}><summary class="gt">${CHEVRON} Kupione <small>${done.length}</small></summary>
      <div class="lista">${sorted.map(itemHtml).join("")}</div></details>
      <div class="row"><button class="btn small" data-act="clearShop">Odznacz wszystko i usuń kupione własne pozycje</button></div>`;
  }
  body += `<form class="add" data-form="additem" autocomplete="off"><div class="combo">
      <input name="text" placeholder="Dodaj, np. papier do pieczenia" autocomplete="off" aria-label="Dodaj pozycję"
        role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sugg">
      <ul class="sugg" id="sugg" role="listbox" aria-label="Podpowiedzi" hidden></ul></div>
    <button class="btn primary">Dodaj</button></form>`;
  return h + `<div class="shop">${body}</div>`;
}
function itemHtml(i) {
  if (S.editItem === i.id && i.custom) return `<div class="poz edit"><span class="nm"><b>${esc(i.name)}</b><small>${esc(i.amount_text || "")}</small></span>
    <button class="btn small danger" data-act="rmitem" data-id="${esc(i.id)}">${ic("close")} Usuń z listy</button><button class="btn small" data-act="edititem" data-id="">Gotowe</button></div>`;
  const opis = [i.extra && !i.checked ? `dokup +${i.extra_text} (${i.bought_text || ""} już masz)` : i.amount_text, i.checked && i.checked_by ? `kupił(a): ${i.checked_by}` : ""].filter(Boolean).map(esc).join(" · ");
  return `<div class="poz item ${i.checked ? "done" : ""}" role="checkbox" tabindex="0" aria-checked="${!!i.checked}" data-act="toggle" data-id="${esc(i.id)}">
    <span class="box">${CHECK}</span>
    <span class="nm"><span class="n">${esc(i.name)}${i.custom ? "" : `<span class="plak">Dieta</span>`}</span>${opis ? `<small>${opis}</small>` : ""}</span>
    ${i.custom ? `<button class="ico" data-act="edititem" data-id="${esc(i.id)}" aria-label="Zmień: ${esc(i.name)}">${ic("edit")}</button>` : ""}</div>`;
}

/* ---------- Podpowiedzi przy dodawaniu (baza produktów Diety + rzeczy domowe z integracji Zakupy) ---------- */
const fold = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/\s+/g, " ").trim();
const SUG = { list: [], active: -1 };
// pozycje domowe z integracji Zakupy (odświeżane co 30 s przy oglądaniu listy)
async function loadZakDom(force) {
  if (!force && S.zakDomAt && Date.now() - S.zakDomAt < 30000) return;
  S.zakDomAt = Date.now();
  try { S.zakDom = (await api("api/zakupy-dom")).items || []; } catch { S.zakDom ??= []; return; }
  if (S.view === "zakupy") render();
}
const zakItems = () => (S.zakDom || []).map(i => ({ ...i, id: "zak:" + i.id, zid: i.id, custom: true, zak: true }));
async function loadZakupy() {  // raz na 10 min (serwer też trzyma cache); błąd = tylko produkty Diety
  if (S.zakAt && Date.now() - S.zakAt < 600000) return;
  S.zakAt = Date.now();
  try { S.zakupy = (await api("api/zakupy-products")).products || []; } catch { S.zakupy ??= []; }
}
function suggestions(q) {
  const f = fold(q);
  if (!f) return [];
  const onList = new Set([...(S.plan?.shopping.items || []), ...zakItems()].filter(i => !i.checked).map(i => fold(i.name)));
  const seen = new Set(), out = [];
  const all = [...(S.data.products || []).map(p => ({ name: p.name, dept: p.dept || "Inne", source: "dieta", uses: 0 })),
    ...(S.zakupy || [])];
  for (const p of all) {
    const n = fold(p.name);
    if (seen.has(n)) continue;
    const at = n.startsWith(f) ? 0 : n.includes(" " + f) ? 1 : -1;
    if (at < 0) continue;
    seen.add(n);
    out.push({ ...p, at, on: onList.has(n) });
  }
  out.sort((a, b) => a.at - b.at || (b.uses || 0) - (a.uses || 0) || a.name.localeCompare(b.name, "pl"));
  return out.slice(0, 8);
}
function showSugg(inp) {
  const ul = $("#sugg"); if (!ul) return;
  SUG.list = suggestions(inp.value); SUG.active = -1;
  ul.hidden = !SUG.list.length;
  inp.setAttribute("aria-expanded", String(!!SUG.list.length));
  inp.removeAttribute("aria-activedescendant");
  ul.innerHTML = SUG.list.map((p, i) => `<li id="sug-${i}" role="option" aria-selected="false" data-i="${i}" class="${p.on ? "on" : ""}">
    <span class="nm">${esc(p.name)}</span><small>${p.on ? "już na liście" : esc(p.dept)}</small>${p.source === "dom" ? `<span class="src">Dom</span>` : ""}</li>`).join("");
}
function moveSugg(inp, d) {
  if (!SUG.list.length) return;
  SUG.active += d;  // -1 = wpisany tekst (bez wyboru)
  if (SUG.active >= SUG.list.length) SUG.active = -1;
  if (SUG.active < -1) SUG.active = SUG.list.length - 1;
  $$("#sugg li").forEach((li, i) => li.setAttribute("aria-selected", String(i === SUG.active)));
  if (SUG.active >= 0) { inp.setAttribute("aria-activedescendant", `sug-${SUG.active}`); $(`#sug-${SUG.active}`)?.scrollIntoView({ block: "nearest" }); }
  else inp.removeAttribute("aria-activedescendant");
}
function hideSugg() {
  const ul = $("#sugg"); if (ul) ul.hidden = true;
  $(".add input")?.setAttribute("aria-expanded", "false");
  SUG.list = []; SUG.active = -1;
}
function addItem(text, dept) {
  text = text.trim(); if (!text) return;
  if ((S.plan?.shopping.items || []).some(i => !i.checked && fold(i.name) === fold(text))) {
    toast(`„${text}” już na liście`); hideSugg(); return;
  }
  hideSugg();
  guard(async () => {
    setPlan(await api(`api/plans/${S.week}/shopping`, { op: "add", text, ...(dept ? { dept } : {}) }));
    render(); $(".add input")?.focus();
  });
}
document.addEventListener("input", e => { if (e.target.matches?.(".add input[role=combobox]")) showSugg(e.target); });
document.addEventListener("keydown", e => {
  if (!e.target.matches?.(".add input[role=combobox]")) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (!SUG.list.length) showSugg(e.target);
    e.preventDefault(); moveSugg(e.target, e.key === "ArrowDown" ? 1 : -1);
  } else if (e.key === "Escape" && SUG.list.length) { e.preventDefault(); hideSugg(); }
  else if (e.key === "Enter" && SUG.active >= 0) { e.preventDefault(); const p = SUG.list[SUG.active]; addItem(p.name, p.dept); }
});
document.addEventListener("pointerdown", e => { if (e.target.closest?.("#sugg")) e.preventDefault(); });  // pole nie traci fokusu
document.addEventListener("click", e => {
  const li = e.target.closest?.("#sugg li");
  if (li) { const p = SUG.list[+li.dataset.i]; if (p) addItem(p.name, p.dept); return; }
  if (!e.target.closest?.(".add")) hideSugg();
});
document.addEventListener("focusout", e => { if (e.target.matches?.(".add input[role=combobox]")) setTimeout(() => { if (!$(".add")?.contains(document.activeElement)) hideSugg(); }, 150); });
async function toggleItem(el) {
  const id = el.dataset.id, it = S.plan.shopping.items.find(i => i.id === id) || zakItems().find(i => i.id === id);
  if (!it) return;
  if (it.zak) {  // pozycja z aplikacji Zakupy – zapis tam
    const checked = !it.checked;
    el.classList.toggle("done", checked);
    try {
      S.zakDom = (await api("api/zakupy-dom/check", { id: it.zid, checked })).items || S.zakDom; render();
      if (checked) toast(`Odhaczono: ${it.name}`, false, { label: "Cofnij", fn: () => guard(async () => {
        S.zakDom = (await api("api/zakupy-dom/check", { id: it.zid, checked: false })).items || S.zakDom; render(); }) });
    } catch (e) { toast("Nie zapisano: " + e.message, true); await loadZakDom(true); render(); }
    return;
  }
  const checked = !it.checked;
  el.classList.toggle("done", checked); el.classList.add("leaving");
  setTimeout(async () => {
    it.checked = checked; it.checked_at = checked ? new Date().toISOString().slice(0, 19) : null;
    render();
    try {
      setPlan(await api(`api/plans/${S.week}/shopping`, { op: "toggle", id, checked })); if (S.view === "zakupy") render();
      if (checked) toast(`Odhaczono: ${it.name}`, false, { label: "Cofnij", fn: () => guard(async () => {
        setPlan(await api(`api/plans/${S.week}/shopping`, { op: "toggle", id, checked: false })); render(); }) });
    }
    catch (e) { toast("Nie zapisano: " + e.message, true); await loadPlan(S.week); render(); }
  }, 220);
}

/* ---------- Widok: Przepisy ---------- */
const facts = r => r.nutrition?.per_portion ? r.nutrition.per_portion : (n => ({ kcal: n[0], protein: n[1], carbs: n[2], fat: n[3] }))(nutr(recipeIngr(r)));
function rateHtml(r) {
  const rt = r.rating || {};
  return `<span class="rate"><span class="sub">Smakowało?</span><button class="btn small ghost" data-act="rate" data-id="${esc(r.id)}" data-d="1" title="Tak – częściej w planach" aria-label="Smakowało">${ic("up")}${rt.up ? " " + rt.up : ""}</button>
    <button class="btn small ghost" data-act="rate" data-id="${esc(r.id)}" data-d="-1" title="Nie – rzadziej w planach" aria-label="Nie smakowało">${ic("down")}${rt.down ? " " + rt.down : ""}</button></span>`;
}
function addSheet() {
  openModal(`<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>Dodaj przepis</h2>
    <div class="pick">
      <button data-act="newrecipe"><b>${ic("edit")} Wpisz ręcznie</b><br><small>Nazwa, składniki z gramaturą i kroki.</small></button>
      <button data-act="textsheet"><b>${ic("spark")} Wklej tekst</b><br><small>Agent przepisów rozpozna składniki i kroki z dowolnego tekstu (AI).</small></button>
      <button data-act="addbook"><b>${ic("books")} Z książki kucharskiej</b><br><small>PDF z tekstem, EPUB lub MOBI – agent wyciągnie wszystkie przepisy (AI).</small></button>
    </div>`);
}
function recipeTabs() {  // P1: biblioteka to główny widok; porządkowanie bazy to linki drugiego poziomu
  const n = S.data.inbox_count || 0;
  const links = [["prod", "Produkty"], ["books", "Książki"], ["inbox", `Do przejrzenia${n ? ` <b class="cnt">${n}</b>` : ""}`]]
    .map(([k, v]) => `<button class="mlink ${S.rtab === k ? "active" : ""}" data-act="rtab" data-k="${k}" ${S.rtab === k ? 'aria-current="page"' : ""}>${v}</button>`).join("");
  return `<nav class="manage" aria-label="Baza przepisów">${S.rtab === "lib" ? "" : `<button class="mlink back" data-act="rtab" data-k="lib">← Biblioteka</button><span class="spacer"></span>`}<span>Baza:</span>${links}</nav>`;
}
function macroMini(n) {  // pasek udziału energii B/W/T + gramy
  const e = [n.protein * 4, n.carbs * 4, n.fat * 9];
  return `<span class="mbar" aria-hidden="true">${e.map((v, i) => `<i class="${["sp", "sc", "sf"][i]}" style="flex:${Math.max(0.5, v)}"></i>`).join("")}</span>
    <span class="mleg">B ${Math.round(n.protein)} g · W ${Math.round(n.carbs)} g · T ${Math.round(n.fat)} g</span>`;
}
function viewRecipes() {
  const head = `<div class="head"><div><h1>Przepisy</h1><p class="sub">${S.data.recipes.length} dań · ${S.data.products.length} produktów w bazie</p></div>
    <div class="row"><button class="btn primary" data-act="addsheet">+ Dodaj przepis</button></div></div>`;
  if (S.rtab === "inbox") return head + recipeTabs() + viewInbox();
  if (S.rtab === "books") return head + recipeTabs() + viewBooks();
  if (S.rtab === "prod") return head + recipeTabs() + viewProducts();
  const q = S.rsearch.toLowerCase(), sel = S.rprods;
  const cover = r => { const names = new Set(r.ingredients.map(i => i.product)); return sel.filter(n => names.has(n)).length; };
  const have = r => r.ingredients.filter(i => sel.includes(i.product)).length / (r.ingredients.length || 1);
  const list = S.data.recipes.filter(r => (!S.rfilter || r.slots.includes(S.rfilter)) &&
    (!q || r.name.toLowerCase().includes(q) || (r.original_name || "").toLowerCase().includes(q) || r.ingredients.some(i => i.product.includes(q)) || (r.source?.book || "").toLowerCase().includes(q)) &&
    (!sel.length || (S.rmode === "all" ? cover(r) === sel.length : cover(r) > 0)))
    .sort((a, b) => (sel.length ? have(b) - have(a) || cover(b) - cover(a) : 0) || a.name.localeCompare(b.name, "pl"));
  const old = S.data.recipes.filter(r => !Array.isArray(r.steps) || !("prep_notes" in r)).length;
  const nIn = S.data.inbox_count || 0;
  const note = (nIn ? `<div class="banner soft"><span><b>${nIn}</b> ${nIn === 1 ? "przepis czeka" : "przepisów czeka"} na przejrzenie – sprawdź i dodaj do biblioteki.</span><button class="btn small primary" data-act="rtab" data-k="inbox">Przejrzyj</button></div>` : "") +
    (old ? `<div class="alert info">${old} przepisów ma jeszcze skrócony opis bez kroków. <a href="#/ustawienia" data-act="gostab" data-k="ai">Rozpisz instrukcje →</a></div>` : "") + langNote();
  const fridgeOpen = S.rprodOpen || sel.length > 0;
  // P2: szukanie, pora posiłku i „Mam w lodówce” w jednym wierszu
  const filters = `<div class="rfilter"><input class="search" type="search" placeholder="Szukaj dania, składnika albo książki" value="${esc(S.rsearch)}" data-input="rsearch" aria-label="Szukaj przepisów">
    <div class="filters slotseg" role="group" aria-label="Pora posiłku">${[["", "Wszystkie"], ...Object.entries(SLOTS)].map(([k, v]) => `<button class="${S.rfilter === k ? "active" : ""}" data-act="rfilter" data-k="${k}" aria-pressed="${S.rfilter === k}">${v}</button>`).join("")}</div>
    <button class="btn ${fridgeOpen ? "on" : ""}" data-act="rprodopen" aria-expanded="${fridgeOpen}">${ic("fridge")} Mam w lodówce${sel.length ? ` (${sel.length})` : ""}</button></div>
    ${fridgeOpen ? prodFilterHtml(list.length) : ""}`;
  // P3: prostsza karta w siatce – kcal, pasek B/W/T, najwyżej jedna etykieta
  return head + note + filters + recipeTabs() + `<div class="rgrid">${list.map(r => { const n = facts(r), hits = exclusionHits(r);
      const hv = sel.length ? r.ingredients.filter(i => sel.includes(i.product)).length : 0;
      const book = bookTitle(r.source?.book), sv = servingOf(r), tags = recipeTags(r);
      const frz = (r.prep_plan?.components || []).some(c => c.freezes);
      const chip = hits.length ? `<span class="chip ex">wykluczone: ${esc(hits.join(", "))}</span>`
        : hv ? `<span class="chip have" title="Składniki z listy „Mam w lodówce”">masz ${hv} z ${r.ingredients.length} składników</span>`
        : frz ? '<span class="chip">mrozi się</span>' : book ? `<span class="chip book" title="${esc(book)}">${esc(book)}</span>` : "";
      const how = sv.mode === "shared" ? ", garnek" : sv.mode === "pieces" ? `, ${esc(sv.unit || "w sztukach")}` : "";
      return `<button class="rc ${hits.length ? "conflict" : ""}" data-act="recipe" data-id="${esc(r.id)}">${slotIcon(r)}<span class="rc-body">
        <span class="rc-top"><span class="rc-n">${esc(niceName(r.name))}</span><span class="rc-k"><b>${fmt(n.kcal)}</b><small>kcal</small></span></span>
        <span class="rc-m">${r.slots.map(s => SLOTS[s]).join(", ")}, ${r.time} min${how}${r.prep_plan?.components?.length ? `, wykończenie ~${r.prep_plan.on_day.minutes} min` : ""}</span>
        ${macroMini(n)}${chip ? `<span class="chips">${chip}</span>` : ""}
        ${tags.length ? `<span class="allergens">zawiera: ${tags.join(", ")}${r.nutrition?.estimated_products?.length ? ", kcal szacunkowe" : ""}</span>` : ""}</span></button>`; }).join("") || '<p class="sub">Brak wyników. Zmień filtr albo wyczyść listę „Mam w lodówce”.</p>'}</div>`;
}
function prodFilterHtml(n) {
  const sel = S.rprods;
  return `<div class="pfilter"><div class="pf-row"><input list="prods-all" placeholder="Wpisz produkt, który masz, i wybierz z listy" data-input="rprod" aria-label="Szukaj przepisów po produktach">
    ${sel.length > 1 ? `<div class="filters mini">${[["all", "Wszystkie"], ["any", "Dowolny"]].map(([k, v]) => `<button class="${S.rmode === k ? "active" : ""}" data-act="rmode" data-k="${k}">${v}</button>`).join("")}</div>` : ""}</div>
    <datalist id="prods-all">${S.data.products.filter(p => !sel.includes(p.name)).map(p => `<option value="${esc(p.name)}">`).join("")}</datalist>
    ${sel.length ? `<div class="chips">${sel.map(x => `<span class="chip prodsel">${esc(x)} <button class="x" data-act="rprodrm" data-name="${esc(x)}" aria-label="Usuń ${esc(x)}">${ic("close")}</button></span>`).join("")}
      <button class="btn small ghost" data-act="rprodclear">Wyczyść</button><small class="sub">${n} ${n === 1 ? "przepis" : "przepisów"}${sel.length > 1 ? (S.rmode === "all" ? " z każdym z nich" : " z którymkolwiek") : ""}</small></div>` : ""}</div>`;
}
function langNote() {
  const foreign = S.data.recipes.filter(r => r.lang && r.lang !== "pl").length, unchecked = S.data.recipes.filter(r => !r.lang).length;
  if (foreign) return `<div class="alert info">${foreign} ${foreign === 1 ? "przepis jest" : "przepisów jest"} w innym języku niż polski. <a href="#/ustawienia" data-act="gostab" data-k="ai">Przetłumacz na polski →</a></div>`;
  return unchecked ? `<div class="alert info">${unchecked} przepisów nie ma jeszcze sprawdzonego języka. <a href="#/ustawienia" data-act="gostab" data-k="ai">Sprawdź i przetłumacz →</a></div>` : "";
}
function usageMap() {  // {produkt: [{r, grams}]}
  const u = {}; for (const r of S.data.recipes) for (const i of r.ingredients) (u[i.product] ||= []).push({ r, grams: i.grams });
  return u;
}
function duplicatePairs() {  // np. „tofu” i „tofu naturalne” – do ręcznego scalenia
  let hidden = []; try { hidden = JSON.parse(localStorage.getItem("dp-dups") || "[]"); } catch { /* brak */ }
  const words = n => n.replace(/[()]/g, " ").split(/\s+/).filter(Boolean), out = [];
  const names = S.data.products.map(p => p.name);
  for (const a of names) for (const b of names) {
    if (a === b || a.length > b.length || (a.length === b.length && a > b)) continue;
    const wa = words(a), wb = words(b);
    if (wa.length < wb.length && wa.every(w => wb.includes(w)) && a.length >= 4 && !hidden.includes(`${a}|${b}`)) out.push([a, b]);
  }
  return out;
}
function viewProducts() {
  const u = usageMap(), q = S.psearch.toLowerCase(), depts = [...new Set(S.data.products.map(p => p.dept || "Inne"))];
  const order = [...DEPT_ORDER.filter(d => depts.includes(d)), ...depts.filter(d => !DEPT_ORDER.includes(d))];
  const list = S.data.products.filter(p => (!S.pdept || (p.dept || "Inne") === S.pdept) && (!q || p.name.includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name, "pl"));
  const unused = S.data.products.filter(p => !u[p.name]).length, dups = duplicatePairs(), sug = S.data.product_suggestions || [];
  return `${sug.length ? `<div class="card dups"><b>Propozycje polskich nazw (${sug.length})</b> <small class="sub">– agent tłumaczenia uznał te nazwy za obcojęzyczne; zmiana obejmie wszystkie przepisy</small>
      ${sug.map(x => `<div class="duprow"><span><b>${esc(x.name)}</b> → ${esc(x.polish)} <small class="sub">${(u[x.name] || []).length} przep.</small></span><span class="spacer"></span>
        <button class="btn small primary" data-act="sugaccept" data-name="${esc(x.name)}" data-new="${esc(x.polish)}">Zmień</button>
        <button class="btn small" data-act="sugedit" data-name="${esc(x.name)}" data-new="${esc(x.polish)}">Inna nazwa…</button>
        <button class="btn small ghost" data-act="sugreject" data-name="${esc(x.name)}">Zostaw</button></div>`).join("")}</div>` : ""}
    ${dups.length ? `<details class="card dups" ${S.dupsOpen ? "open" : ""}><summary><b>Możliwe duplikaty (${dups.length})</b> <small class="sub">– podobne nazwy; wybierz, którą nazwę zostawić</small></summary>
      <div class="duplist">${dups.map(([a, b]) => { const na = (u[a] || []).length, nb = (u[b] || []).length, keepA = na >= nb;
        const keep = (x, y, n, best) => `<button class="btn small ${best ? "primary" : ""}" data-act="dupmerge" data-src="${esc(y)}" data-dst="${esc(x)}" title="Przepisy z „${esc(y)}” przejdą na „${esc(x)}”">Zostaw „${esc(x)}” <small>${n} przep.</small></button>`;
        return `<div class="duprow"><span class="dupnames"><b>${esc(a)}</b> <span class="sub">≈</span> <b>${esc(b)}</b></span>
          <span class="dupbtns">${keep(a, b, na, keepA)}${keep(b, a, nb, !keepA)}
          <button class="btn small ghost" data-act="dupskip" data-k="${esc(a)}|${esc(b)}" title="Ukryj tę parę – to różne produkty">Różne produkty</button></span></div>`; }).join("")}</div></details>` : ""}
    <input class="search" type="search" placeholder="Szukaj produktu…" value="${esc(S.psearch)}" data-input="psearch">
    <div class="filters">${[["", "Wszystkie"], ...order.map(d => [d, d])].map(([k, v]) => `<button class="${S.pdept === k ? "active" : ""}" data-act="pdept" data-k="${esc(k)}">${esc(v)}</button>`).join("")}</div>
    <p class="sub">${list.length} z ${S.data.products.length} produktów${unused ? ` · ${unused} nieużywanych` : ""} · wartości na 100 g</p>
    <div class="plist">${list.map(p => { const n = (u[p.name] || []).length;
      return `<button class="prow" data-act="product" data-name="${esc(p.name)}"><span class="pname"><span>${esc(p.name)}${p.estimated ? ' <small class="sub" title="Wartości szacunkowe">~</small>' : ""}${p.placeholder ? ' <span class="chip ex">uzupełnij wartości</span>' : ""}</span>
        <small class="sub">${esc(p.dept || "Inne")}${(p.tags || []).length ? " · " + esc(p.tags.join(", ")) : ""}</small></span>
        <span class="pmac"><b>${fmt(p.kcal)}</b> kcal <small>B ${g1(p.protein)} · W ${g1(p.carbs)} · T ${g1(p.fat)}</small></span>
        <span class="chip ${n ? "" : "ex"}">${n ? `w ${n} ${n === 1 ? "przepisie" : "przepisach"}` : "nieużywany"}</span></button>`; }).join("") || '<p class="sub">Brak wyników.</p>'}</div>`;
}
function productSheet(name) {
  const p = prodMap()[name]; if (!p) { closeModal(); render(); return; }
  const used = (usageMap()[name] || []).sort((a, b) => a.r.name.localeCompare(b.r.name, "pl"));
  openModal(`<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>${esc(p.name)}</h2>
    <p class="sub">${esc(p.dept || "Inne")}${(p.tags || []).length ? " · zawiera: " + esc(p.tags.join(", ")) : ""}${p.estimated ? " · wartości szacunkowe" : ""}${p.unit === "ml" ? " · liczony w ml" : ""}${p.piece ? ` · 1 ${esc(p.piece_name || "szt.")} ≈ ${p.piece} g` : ""}</p>
    ${p.placeholder ? '<div class="alert">Produkt dodany automatycznie przy przenosinach bazy – uzupełnij wartości odżywcze.</div>' : ""}
    <div class="tscroll"><table class="ing macro"><thead><tr><th>na 100 g</th><th>kcal</th><th>B</th><th>W</th><th>T</th><th>Bł</th></tr></thead>
      <tbody><tr><td></td><td>${fmt(p.kcal)}</td><td>${g1(p.protein)}</td><td>${g1(p.carbs)}</td><td>${g1(p.fat)}</td><td>${p.fiber == null ? "–" : g1(p.fiber)}</td></tr></tbody></table></div>
    <div class="row" style="margin:12px 0"><button class="btn small" data-act="pedit" data-name="${esc(p.name)}">Edytuj wartości</button>
      <button class="btn small" data-act="prename" data-name="${esc(p.name)}">Zmień nazwę</button>
      ${used.length ? `<button class="btn small" data-act="pshow" data-name="${esc(p.name)}">Pokaż w bibliotece</button>` : ""}<span class="spacer"></span>
      ${used.length ? "" : `<button class="btn small danger" data-act="pdelete" data-name="${esc(p.name)}">Usuń</button>`}</div>
    <div id="prodform"></div>
    <div class="merge"><label class="l">Scal z innym produktem <small class="sub">– przepisy przejdą na wybrany produkt, „${esc(p.name)}” zniknie z bazy</small></label>
      <div class="row"><input list="prods-merge" id="merge-dst" placeholder="Wybierz produkt docelowy"><button class="btn small" data-act="pmerge" data-name="${esc(p.name)}">Scal</button></div>
      <datalist id="prods-merge">${S.data.products.filter(x => x.name !== p.name).map(x => `<option value="${esc(x.name)}">`).join("")}</datalist></div>
    <h3 style="font-size:14px;margin:16px 0 8px">${used.length ? `W ${used.length} ${used.length === 1 ? "przepisie" : "przepisach"}` : "Nie występuje w żadnym przepisie"}</h3>
    <div class="plist">${used.map(x => `<button class="prow" data-act="recipe" data-id="${esc(x.r.id)}"><span class="pname">${esc(niceName(x.r.name))}<small class="sub">${x.r.slots.map(s2 => SLOTS[s2]).join(" · ")}</small></span>
      <span class="pmac">${amountText(p, x.grams)}</span></button>`).join("")}</div>`);
}
async function sugApply(op, body) {
  const out = await api(`api/products/suggestion/${op}`, body);
  Object.assign(S.data, { products: out.products, recipes: out.recipes, product_suggestions: out.product_suggestions });
  if (S.tr) S.tr.product_suggestions = out.product_suggestions;
  render();
}
async function productAction(path, body, msg) {
  const out = await api(path, body); S.data.products = out.products; S.data.recipes = out.recipes;
  toast(msg); return out;
}
const SLOT_ICON = { sniadanie: "egg", przekaska: "apple", obiad: "pot", kolacja: "moon" };
function slotIcon(r) {
  const s0 = (r.slots || [])[0] || "obiad";
  return `<div class="ricon s-${s0}" aria-hidden="true">${ic(SLOT_ICON[s0] || "plate")}</div>`;
}
function aiNote() {
  const a = S.data.ai || {};
  return a.available ? "" : `<div class="alert">AI jest wyłączone: ${esc(a.reason || "brak konfiguracji")}</div>`;
}
function inboxBook(d) { return d.recipe.source?.book || ""; }
function inboxFiltered() {
  const f = S.fi, q = f.q.toLowerCase();
  return S.inbox.filter(d => { const r = d.recipe;
    return (!q || r.name.toLowerCase().includes(q) || r.ingredients.some(i => i.product.includes(q))) &&
      (!f.book || inboxBook(d) === f.book) && (!f.slot || r.slots.includes(f.slot)) &&
      (!f.warn || (f.warn === "clean" ? !d.warnings.length : f.warn === "warn" ? d.warnings.length && !d.blocking : d.blocking)); });
}
function chipFilter(kind, key, opts) {  // opts: [[wartość, etykieta, licznik?]]
  return `<div class="filters">${opts.map(([k, v, n]) => `<button class="${S[kind][key] === k ? "active" : ""}" data-act="lf" data-kind="${kind}" data-key="${key}" data-k="${esc(k)}">${esc(v)}${n != null ? ` <small>${n}</small>` : ""}</button>`).join("")}</div>`;
}
function bulkBar(kind, n, actions) {
  return n ? `<div class="bulkbar"><b>Zaznaczono: ${n}</b><button class="btn small ghost" data-act="selclear" data-kind="${kind}">Wyczyść</button><span class="spacer"></span>${actions}</div>` : "";
}
function viewInbox() {
  if (S.tabErr) return tabError();
  if (!S.inbox) return '<div class="loading">Wczytywanie…</div>';
  if (!S.inbox.length) return `<div class="card empty"><div class="big">${ic("inbox")}</div><p>Brak przepisów do przejrzenia. Dodaj przepis z tekstu albo zaimportuj książkę.</p></div>`;
  const ids = new Set(S.inbox.map(d => d.id)); for (const x of [...S.sel.inbox]) if (!ids.has(x)) S.sel.inbox.delete(x);
  const clean = S.inbox.filter(d => !d.warnings.length).length, list = inboxFiltered(), sel = S.sel.inbox;
  const books = [...new Set(S.inbox.map(inboxBook).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pl"));
  const allSel = list.length && list.every(d => sel.has(d.id));
  return `<div class="row" style="margin-bottom:12px"><span class="sub">${S.inbox.length} szkiców od agenta przepisów. Kalorie policzyła aplikacja z bazy produktów.</span><span class="spacer"></span>
    ${clean ? `<button class="btn primary small" data-act="acceptclean">Zatwierdź wszystkie bez uwag (${clean})</button>` : ""}</div>
    <input class="search" type="search" placeholder="Szukaj szkicu albo składnika…" value="${esc(S.fi.q)}" data-input="fi-q">
    ${books.length > 1 ? chipFilter("fi", "book", [["", "Wszystkie książki"], ...books.map(b => [b, bookTitle(b) || b, S.inbox.filter(d => inboxBook(d) === b).length])]) : ""}
    ${chipFilter("fi", "slot", [["", "Każdy posiłek"], ...Object.entries(SLOTS)])}
    ${chipFilter("fi", "warn", [["", "Wszystkie"], ["clean", "Bez uwag", clean], ["warn", "Z uwagami", S.inbox.filter(d => d.warnings.length && !d.blocking).length], ["block", "Wymaga poprawek", S.inbox.filter(d => d.blocking).length]])}
    <div class="row" style="margin-bottom:10px"><label class="selall"><input type="checkbox" data-selall="inbox" ${allSel ? "checked" : ""}> Zaznacz widoczne (${list.length})</label></div>
    <div class="grid-r">${list.map(d => { const r = d.recipe, n = d.nutrition.per_portion;
      return `<div class="card rcard draft ${sel.has(d.id) ? "picked" : ""}">${slotIcon(r)}<div class="rmain"><h3><label class="selbox"><input type="checkbox" data-sel="inbox" data-k="${esc(d.id)}" ${sel.has(d.id) ? "checked" : ""} aria-label="Zaznacz ${esc(r.name)}"> ${esc(niceName(r.name))}</label></h3>
        <div class="meta">${r.slots.map(s => SLOTS[s]).join(" · ")} · ${r.time} min${r.meal_prep ? " · na zapas" : ""}${d.servings_source ? ` · w źródle ${d.servings_source} porcji` : ""}</div>
        <div class="chips">${r.source?.book ? `<span class="chip book">${ic("book")} ${esc(r.source.book)}</span>` : ""}${r.source?.chapter ? `<span class="chip">${esc(r.source.chapter)}</span>` : ""}
          ${d.new_products.map(p => `<span class="chip tag" title="${p.kcal} kcal/100 g – wartości szacunkowe">nowy: ${esc(p.name)}</span>`).join("")}</div>
        <div class="meta"><b>${fmt(n.kcal)} kcal</b> · B ${Math.round(n.protein)} / W ${Math.round(n.carbs)} / T ${Math.round(n.fat)} · ${d.nutrition.grams} g</div>
        <div class="meta">${r.ingredients.map(i => `${esc(i.product)} ${i.grams} g`).join(" · ")}</div>
        ${d.warnings.length ? `<ul class="warnlist">${d.warnings.map(w => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
        ${d.blocking ? `<p class="blocknote">Przed zatwierdzeniem uzupełnij brakujące elementy w edycji.</p>` : ""}
        <div class="row">${d.blocking ? `<button class="btn small primary" data-act="editdraft" data-id="${d.id}">Popraw i zatwierdź</button>`
          : `<button class="btn small primary" data-act="accept" data-id="${d.id}">Zatwierdź</button>
          <button class="btn small" data-act="editdraft" data-id="${d.id}">Edytuj</button>`}<span class="spacer"></span>
          <button class="btn small ghost danger" data-act="reject" data-id="${d.id}">Odrzuć</button></div></div></div>`; }).join("") || '<p class="sub">Brak szkiców dla wybranych filtrów.</p>'}</div>
    ${bulkBar("inbox", sel.size, `<button class="btn small primary" data-act="acceptsel">Zatwierdź zaznaczone</button><button class="btn small danger" data-act="rejectsel">Odrzuć zaznaczone</button>`)}`;
}
const STATUS = { new: "nowy", ready: "gotowy do importu", importing: "importowanie…", paused: "wstrzymany", done: "zaimportowany", error: "błąd" };
const BSTATUS = { library: ["check", "W bibliotece"], inbox: ["inbox", "Do przejrzenia"], new: ["square", "Niezaimportowany"], rejected: ["close", "Odrzucony"] };
const selKey = (f, k) => f + "\u0000" + k;
function bookRows(b) {
  const f = S.fb, q = f.q.toLowerCase();
  return b.catalog.filter(r => (!f.status || r.status === f.status) && (!q || r.title.toLowerCase().includes(q) || (r.chapter || "").toLowerCase().includes(q)))
    .sort((x, y) => (x.chapter || "").localeCompare(y.chapter || "", "pl", { numeric: true }) || x.title.localeCompare(y.title, "pl"));
}
function viewBooks() {
  if (S.tabErr) return tabError();
  if (!S.books) return '<div class="loading">Wczytywanie…</div>';
  const mb = b => (b / 1048576).toFixed(1).replace(".", ",") + " MB", f = S.fb, sel = S.sel.books;
  const tot = { library: 0, inbox: 0, new: 0, rejected: 0 }; for (const b of S.books) for (const k in tot) tot[k] += b.counts[k];
  const selectable = r => r.status === "new" || r.status === "rejected";
  const shown = S.books.filter(b => !f.book || b.file === f.book).map(b => [b, bookRows(b)]).filter(([b, rows]) => rows.length || (!f.q && !f.status));
  const visibleNew = shown.flatMap(([b, rows]) => rows.filter(selectable).map(r => selKey(b.file, r.key)));
  const anyRunning = S.books.some(b => b.running);
  return aiNote() + `<details class="card upload"><summary><b>⤒ Dodaj książkę</b> <small class="sub">PDF z tekstem · EPUB · MOBI/AZW3</small></summary>
    <p class="sub">Wrzuć pliki do folderu <code>books/</code> w katalogu danych (na Home Assistant: udział Samba <code>addon_configs</code> → <code>…_diet_planner/books</code>) albo wgraj je tutaj.
    Najpierw zeskanuj spis przepisów (tanio), potem zaznacz, które przepisy zaimportować – albo zaimportuj całą książkę. Pliki z DRM nie dadzą się odczytać.</p>
    <label class="btn"><input type="file" accept=".pdf,.epub,.mobi,.azw3,.azw" data-upload hidden>⤒ Wgraj plik</label></details>
    <input class="search" type="search" placeholder="Szukaj przepisu albo rozdziału we wszystkich książkach…" value="${esc(f.q)}" data-input="fb-q">
    ${chipFilter("fb", "status", [["", "Wszystkie", tot.library + tot.inbox + tot.new + tot.rejected], ["new", "Niezaimportowane", tot.new], ["inbox", "Do przejrzenia", tot.inbox], ["library", "W bibliotece", tot.library], ["rejected", "Odrzucone", tot.rejected]])}
    ${S.books.length > 1 ? `<div class="row bfilter"><select data-input="fb-book" aria-label="Książka"><option value="">Wszystkie książki (${S.books.length})</option>${S.books.map(b => `<option value="${esc(b.file)}" ${f.book === b.file ? "selected" : ""}>${esc(b.title)}</option>`).join("")}</select>
      ${visibleNew.length ? `<label class="selall"><input type="checkbox" data-selall="books" ${visibleNew.every(k => sel.has(k)) ? "checked" : ""}> Zaznacz widoczne niezaimportowane (${visibleNew.length})</label>` : ""}</div>` : ""}
    ${shown.map(([b, rows]) => { const e = b.estimate, se = b.scan_estimate, c = b.counts;
      const open = S.bopen.has(b.file) || !!f.q || !!f.status || !!f.book;
      const pct = b.scanning ? Math.round(b.toc_chunks_done / (b.toc_total || 1) * 100) : b.status === "importing" || (b.running && b.chunks_total) ? Math.round(b.chunks_done / (b.chunks_total || 1) * 100) : 0;
      return `<details class="card book bk" data-file="${esc(b.file)}" ${open ? "open" : ""}><summary><span class="bk-title"><b>${esc(b.title)}</b>
          <small class="sub">${esc(b.file)} · ${mb(b.size)}</small></span>
        <span class="chips">${c.library ? `<span class="chip st-library">${ic("check")} ${c.library}</span>` : ""}${c.inbox ? `<span class="chip st-inbox">${ic("inbox")} ${c.inbox}</span>` : ""}${c.new ? `<span class="chip st-new">${ic("square")} ${c.new}</span>` : ""}${c.rejected ? `<span class="chip st-rejected">${ic("close")} ${c.rejected}</span>` : ""}
          ${b.running ? `<span class="chip split">${b.scanning ? "skanowanie…" : "importowanie…"}</span>` : !b.toc_done ? '<span class="chip">bez spisu</span>' : ""}</span></summary>
        ${b.running ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ""}
        ${!b.toc_done ? `<p class="sub">${b.catalog.length ? "Pokazuję przepisy już zaimportowane z tej książki." : "Brak zaimportowanych przepisów."} Zeskanuj spis przepisów, żeby zobaczyć wszystkie i wybrać, które zaimportować.</p>` : ""}
        ${b.selected && b.selected.done < b.selected.total && !b.running ? `<p class="sub">Import zaznaczonych przerwany: ${b.selected.done}/${b.selected.total} fragmentów.</p>` : ""}
        ${se && !b.toc_done ? `<p class="sub">Koszt skanu spisu: <b>${usdTxt(se.usd)}</b> (${se.chunks} fragm., model ${esc(se.model)})</p>` : ""}
        ${e && b.status !== "done" ? `<p class="sub">Koszt importu całości: <b>${usdTxt(e.usd)}</b> (${e.chunks} fragm., model ${esc(e.model)})</p>` : ""}
        ${b.errors.length ? `<details class="info"><summary>Uwagi (${b.errors.length})</summary><ul>${b.errors.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}
        <div class="row">${b.running ? `<button class="btn small" data-act="bcancel">⏸ Wstrzymaj</button>`
          : `${!b.toc_done ? (se ? `<button class="btn small primary" data-act="bscan" data-f="${esc(b.file)}" ${S.data.ai?.available && !anyRunning ? "" : "disabled"}>${b.toc_chunks_done ? "▶ Wznów skan" : `${ic("search")} Skanuj spis przepisów`}</button>`
              : `<button class="btn small" data-act="bscanest" data-f="${esc(b.file)}">${ic("search")} Oszacuj skan spisu</button>`) : `<button class="btn small ghost" data-act="bscanest" data-f="${esc(b.file)}" title="Skanuj ponownie">↻ Spis</button>`}
             ${b.status !== "done" && b.status !== "error" ? (e ? `<button class="btn small" data-act="bimport" data-f="${esc(b.file)}" ${S.data.ai?.available && !anyRunning ? "" : "disabled"}>${b.status === "paused" ? "▶ Wznów import całości" : "Importuj całość"}</button>`
               : `<button class="btn small ghost" data-act="bestimate" data-f="${esc(b.file)}">Oszacuj import całości</button>`) : ""}`}
          <span class="spacer"></span>${b.running ? "" : `<button class="btn small ghost danger" data-act="bdelete" data-f="${esc(b.file)}">Usuń plik</button>`}</div>
        <div class="blist">${rows.map(r => { const k = selKey(b.file, r.key), [sic, lab] = BSTATUS[r.status], can = selectable(r);
          return `<div class="brow st-${r.status} ${sel.has(k) ? "picked" : ""}"><label class="selbox">${can ? `<input type="checkbox" data-sel="books" data-k="${esc(k)}" ${sel.has(k) ? "checked" : ""} aria-label="Zaznacz ${esc(r.title)}">` : '<span class="cbx-sp"></span>'}</label>
            <span class="btxt">${r.recipe_id ? `<button class="plink" data-act="recipe" data-id="${esc(r.recipe_id)}">${esc(niceName(r.title))}</button>` : r.draft_id ? `<button class="plink" data-act="rtab" data-k="inbox">${esc(niceName(r.title))}</button>` : esc(niceName(r.title))}
              ${r.chapter ? `<small class="sub">${esc(r.chapter)}</small>` : ""}</span>
            ${r.kcal ? `<small class="sub">${fmt(r.kcal)} kcal</small>` : ""}<span class="chip st-${r.status}" title="${lab}">${ic(sic)} ${lab}</span></div>`; }).join("") || '<p class="sub">Brak przepisów dla wybranych filtrów.</p>'}</div></details>`; }).join("") ||
      `<div class="card empty"><div class="big">${ic("books")}</div><p>Brak książek w folderze albo przepisów dla wybranych filtrów.</p></div>`}
    ${bulkBar("books", sel.size, `<button class="btn small primary" data-act="bimportsel" ${S.data.ai?.available && !anyRunning ? "" : "disabled"}>Importuj zaznaczone</button>`)}`;
}
async function loadRecipeTab() {
  S.tabErr = null;
  try {
    if (S.rtab === "inbox") { S.inbox = (await api("api/inbox")).items; S.data.inbox_count = S.inbox.length; }
    if (S.rtab === "books") { S.books = (await api("api/books")).books; }
  } catch (e) {
    S.tabErr = e.status === 404 ? "Serwer działa na starej wersji – zamknij go i uruchom ponownie start.command." : e.message;
  }
}
function tabError() {
  return `<div class="card empty"><div class="big">${ic("warn")}</div><p>Nie udało się wczytać listy.</p><p class="sub">${esc(S.tabErr)}</p>
    <button class="btn small" data-act="rtab" data-k="${S.rtab}">Spróbuj ponownie</button></div>`;
}
function textSheet() {
  openModal(`<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>${ic("spark")} Przepis z tekstu</h2>
    <p class="sub">Wklej przepis (np. z książki, strony albo notatki). Agent przepisów rozpozna składniki, przeliczy je na gramy na porcję i doda szkic do zakładki „Do przejrzenia”. Kalorie policzy aplikacja.</p>
    ${aiNote()}<textarea id="t-text" rows="10" placeholder="Nazwa, składniki z ilościami, sposób przygotowania…"></textarea>
    <label class="l" style="margin-top:10px">Źródło (opcjonalnie)</label><input id="t-src" placeholder="np. tytuł książki">
    <div class="row" style="margin-top:14px"><span class="spacer"></span><button class="btn" data-act="close">Anuluj</button>
    <button class="btn primary" data-act="dotext" ${S.data.ai?.available ? "" : "disabled"}>Utwórz szkic</button></div>`);
}
function planSheet(again, day) {
  const a = S.data.ai || {};
  S.genDays = day != null ? [day] : defaultGenDays();
  initGenSkip();
  const ws = weekStart(S.week), cur = S.week === isoWeek(new Date()), td = weekdayIdx(), n = S.data.plan_length || 7;
  const label = i => { const d = new Date(ws); d.setUTCDate(ws.getUTCDate() + i); return `${SHORT_DAYS[i]} <small>${d.getUTCDate()}</small>`; };
  const hasPlan = !!S.plan && S.planWeek === S.week;
  openModal(`<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>${again ? "Ułóż plan od nowa" : "Ułóż plan"} · ${S.week.replace("-", " ")}</h2>
    <label class="l" style="margin-top:8px">Na które dni?</label>
    <div class="filters daypick">${[0, 1, 2, 3, 4, 5, 6].map(i => { const on = S.genDays.includes(i);
      return `<button class="${on ? "active" : ""} ${cur && i < td ? "past" : ""}" data-act="daypick" data-d="${i}" aria-pressed="${on}">${label(i)}</button>`; }).join("")}</div>
    <div class="row daysets"><button class="btn small ghost" data-act="dayset" data-set="default">${cur ? "Od dziś" : "Domyślnie"} (${n} ${plural(n, "dzień", "dni", "dni")})</button>
      <button class="btn small ghost" data-act="dayset" data-set="all">Cały tydzień</button></div>
    <p class="sub">Domyślna długość planu pochodzi z Ustawień („Domyślna długość planu”).${hasPlan ? " Niezaznaczone dni zostają bez zmian, razem z odhaczeniami na liście zakupów; zaznaczenie całego tygodnia zastępuje cały plan." : ""}</p>
    <p class="alert daysErr" hidden>Zaznacz co najmniej jeden dzień.</p>
    <label class="l" style="margin-top:8px">Posiłki w dniach</label>${mealGridHtml()}
    <label class="l" style="margin-top:8px">Meal prep w tym tygodniu</label>
    <div class="filters prepmodes">${[["none", "Bez meal prepu"], ["every2", "Obiady co 2 dni"], ["weekly", "Cały tydzień w niedzielę"]].map(([k, v]) =>
      `<button class="${(S.prepMode ||= S.plan?.prep_mode || S.data.prep_mode_default || "every2") === k ? "active" : ""}" data-act="prepmode" data-m="${k}">${v}</button>`).join("")}</div>
    <p class="sub">„Cały tydzień”: w niedzielę przygotowujesz bazy, sosy i mięsa na cały tydzień (część trafia do zamrażarki albo na krótką sesję w środę), a w dniu posiłku zostaje szybkie wykończenie.</p>
    <div class="preplimit" ${S.prepMode === "weekly" ? "" : "hidden"}><label class="l">Ile czasu masz w niedzielę?</label>
      <div class="filters">${[[60, "1 h"], [90, "1,5 h"], [120, "2 h"], [180, "3 h"], [0, "Bez limitu"]].map(([k, v]) =>
        `<button class="${(S.prepLimit ??= S.plan?.prep_limit ?? 120) === k ? "active" : ""}" data-act="preplimit" data-m="${k}">${v}</button>`).join("")}</div>
      <p class="sub">Plan zamieni najbardziej pracochłonne dania na prostsze, żeby sesja zmieściła się w tym czasie.</p></div>
    <div class="pick"><button data-act="dogenerate" data-mode="code"><b>${ic("gear")} Generator</b><br><small>Szybko i bez AI: losuje dania z biblioteki według ustawień, alergii i ocen.</small></button></div>
    <div class="card" style="margin-top:12px"><b>${ic("brain")} Agent diety (AI)</b><p class="sub">Dobiera dania pod Wasze preferencje, sezon, oceny ${ic("up")}/${ic("down")}, historię i życzenia, chętnie z Twoich książek. Porcje i kalorie dalej liczy aplikacja, a alergie są pilnowane przez kod.</p>
      ${a.available ? "" : `<div class="alert">${esc(a.reason || "AI niedostępne")}</div>`}
      <textarea id="g-wishes" rows="3" placeholder="Życzenia na ten tydzień, np. więcej ryb, w piątek pizza, coś z dyni"></textarea>
      <div class="row" style="margin-top:10px"><span class="sub">Model: ${esc(a.tasks?.diet?.label || a.model || "—")}${a.tasks?.diet?.fallback_label ? ` (zapasowy: ${esc(a.tasks.diet.fallback_label)})` : ""} · trwa ok. 30–90 s</span><span class="spacer"></span>
      <button class="btn primary" data-act="dogenerate" data-mode="agent" ${a.available ? "" : "disabled"}>Ułóż z agentem</button></div></div>`);
}
/* ---------- Instrukcje przepisu ---------- */
function textList(v) {
  return (Array.isArray(v) ? v : String(v || "").split("\n")).map(x => String(x || "").replace(/^\s*(?:\d+[.)]|[-•*])\s*/, "").trim()).filter(Boolean);
}
function stepsOf(r) {
  if (Array.isArray(r.steps)) return textList(r.steps);
  const t = String(r.steps || "").trim();
  if (t.includes("\n")) return textList(t);
  return t.split(/(?<=[.!?])\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ0-9])/).map(x => x.trim()).filter(Boolean);
}
const doneSteps = new Set();  // przekreślone kroki – tylko w tej karcie przeglądarki
function instructionsHtml(r, key, cookDays = 0, amounts = null) {
  const prep = textList(r.prep_notes), steps = stepsOf(r), storage = r.meal_prep ? String(r.storage || "").trim() : "";
  const k = key || r.id || r.name;
  const si = r.ingredients ? recipeStepItems(r, amounts || recipeIngr(r)) : null;
  return `<div class="instr">
    ${prep.length || cookDays > 1 ? `<div class="before"><b>${ic("flame")} Przed gotowaniem</b><ul>
      ${cookDays > 1 ? `<li>Gotujesz na zapas na ${cookDays} dni – ilości przy krokach są już na całość.</li>` : ""}
      ${prep.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
    ${seasList(si?.seasonings)}
    ${steps.length ? `<b class="ih">Przygotowanie${amounts ? "" : " <small class=\"sub\">(ilości na 1 porcję bazową)</small>"}</b><ol class="stepl">${stepsWithChips(steps, si, i => { const id = `${k}#${i}`;
      return `class="${doneSteps.has(id) ? "done" : ""}" data-act="step" data-s="${esc(id)}" title="Kliknij, aby odhaczyć"`; })}</ol>` : ""}
    ${storage ? `<div class="storage"><b>${ic("snow")} Przechowywanie i odgrzewanie</b><p>${esc(storage)}</p></div>` : ""}
    ${!Array.isArray(r.steps) || !("prep_notes" in r) ? `<p class="sub old">Opis w starym, skrótowym formacie – rozpiszesz go w Ustawieniach → Instrukcje, porcjowanie i meal prep.</p>` : ""}
  </div>`;
}
/* ---------- Porcjowanie ---------- */
const SERVING = { shared: "wspólny garnek – dzielony na równe części", pieces: "w sztukach", individual: "każdy składa swoją porcję" };
function servingOf(r) {
  const sv = r.serving || {};
  if (SERVING[sv.mode] && (sv.mode !== "pieces" || (sv.unit && sv.units_per_portion > 0))) return { ...sv, auto: false };
  const n = (r.name || "").toLowerCase();
  const shared = ["zupa", "krem z", "gulasz", "zapiekank", "curry", "chili", "makaron", "spaghetti", "pęczotto", "risotto", "leczo", "potrawk", "gołąbk", "bigos", "fasolka po", "duszon", "w sosie"].some(w => n.includes(w))
    || (r.meal_prep && r.slots.some(s => s === "obiad" || s === "kolacja"));
  return { mode: shared ? "shared" : "individual", auto: true };
}
function servingLine(r) {
  const sv = servingOf(r);
  return `<p class="sub">Porcjowanie: <b>${sv.mode === "pieces" ? `w sztukach – ${g1(sv.units_per_portion)} × ${esc(sv.unit)} na porcję` : SERVING[sv.mode]}</b>${sv.auto ? ' <span class="chip" title="Zgadnięte po nazwie – agent przepisów ustali to dokładnie (Ustawienia → Instrukcje i porcjowanie)">auto</span>' : ""}</p>`;
}

/* ---------- Makro ---------- */
const g1 = x => (Math.round(x * 10) / 10).toString().replace(".", ",");
function macroOf(ingr) {  // {kcal, p, c, f, fib, fibMissing[]} dla {produkt: gramy}
  const P = prodMap(), m = { kcal: 0, p: 0, c: 0, f: 0, fib: 0, fibMissing: [] };
  for (const [k, g] of Object.entries(ingr)) { const x = P[k]; if (!x) continue;
    m.kcal += x.kcal * g / 100; m.p += x.protein * g / 100; m.c += x.carbs * g / 100; m.f += x.fat * g / 100;
    if (x.fiber == null) m.fibMissing.push(k); else m.fib += x.fiber * g / 100; }
  return m;
}
function splitBar(m) {
  const e = m.p * 4 + m.c * 4 + m.f * 9 || 1, pc = [m.p * 4, m.c * 4, m.f * 9].map(v => Math.round(v / e * 100));
  return `<div class="macrobar" role="img" aria-label="Energia: białko ${pc[0]}%, węglowodany ${pc[1]}%, tłuszcze ${pc[2]}%">
    <i class="sp" style="width:${pc[0]}%"></i><i class="sc" style="width:${pc[1]}%"></i><i class="sf" style="width:${pc[2]}%"></i></div>
    <div class="split-leg"><span><i class="sp"></i>Białko ${pc[0]}%</span><span><i class="sc"></i>Węglowodany ${pc[1]}%</span><span><i class="sf"></i>Tłuszcze ${pc[2]}%</span></div>`;
}
function macroTable(r) {
  const P = prodMap(), tot = macroOf(recipeIngr(r)), grams = r.ingredients.reduce((a, i) => a + i.grams, 0) || 1;
  const fibCell = (m) => m.fibMissing.length ? (m.fib ? `≥${g1(m.fib)}` : "–") : g1(m.fib);
  return `<div class="tscroll"><table class="ing macro"><thead><tr><th>Składnik</th><th>Ilość</th><th>kcal</th><th title="Białko">B</th><th title="Węglowodany">W</th><th title="Tłuszcze">T</th><th title="Błonnik">Bł</th></tr></thead><tbody>
    ${r.ingredients.map(i => { const m = macroOf({ [i.product]: i.grams }); const est = P[i.product]?.estimated || P[i.product]?.fiber_estimated;
      return `<tr><td><button type="button" class="plink" data-act="product" data-name="${esc(i.product)}" title="Pokaż produkt i inne przepisy z nim">${esc(i.product)}</button>${est ? ' <small class="sub" title="Wartości szacunkowe">~</small>' : ""}${cutTag(r, i.product)}</td><td>${amountText(P[i.product], i.grams)}</td><td>${fmt(m.kcal)}</td><td>${g1(m.p)}</td><td>${g1(m.c)}</td><td>${g1(m.f)}</td><td>${fibCell(m)}</td></tr>`; }).join("")}
    <tr class="sum"><td><b>Razem</b></td><td><b>${fmt(grams)} g</b></td><td><b>${fmt(tot.kcal)}</b></td><td><b>${g1(tot.p)}</b></td><td><b>${g1(tot.c)}</b></td><td><b>${g1(tot.f)}</b></td><td><b>${fibCell(tot)}</b></td></tr>
    <tr class="per100"><td>na 100 g</td><td></td><td>${fmt(tot.kcal / grams * 100)}</td><td>${g1(tot.p / grams * 100)}</td><td>${g1(tot.c / grams * 100)}</td><td>${g1(tot.f / grams * 100)}</td><td>${tot.fibMissing.length ? "–" : g1(tot.fib / grams * 100)}</td></tr>
    </tbody></table></div>${splitBar(tot)}
    ${tot.fibMissing.length ? `<p class="sub">Brak danych o błonniku: ${esc(tot.fibMissing.join(", "))}. <button class="btn small ghost" data-act="fillfiber">Uzupełnij błonnik (AI)</button></p>` : ""}
    <p class="sub">~ = wartości szacunkowe · gramy w stanie surowym/suchym</p>`;
}
function recipeSheet(id) {
  const r = recipeMap()[id], P = prodMap(), n = nutr(recipeIngr(r));
  openModal(`<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>${esc(niceName(r.name))}</h2>
    <p class="sub">${r.slots.map(s => SLOTS[s]).join(" · ")} · ok. ${r.time} min${r.meal_prep ? " · nadaje się na zapas" : ""}</p>
    ${bookTitle(r.source?.book) ? `<p class="sub">${ic("book")} ${esc(bookTitle(r.source.book))}${r.source.chapter ? " · " + esc(r.source.chapter) : ""}</p>` : ""}
    ${r.translated_from ? `<p class="sub">${ic("globe")} Przetłumaczone na polski${r.translated_from !== "?" && r.translated_from !== "xx" ? ` z: ${esc(r.translated_from)}` : ""}${r.original_name ? ` · oryginał: „${esc(r.original_name)}”` : ""}</p>` : ""}
    <p class="sub">Gramatury bazowe – w planie są automatycznie skalowane do kalorii każdej osoby.${r.nutrition?.estimated_products?.length ? ` Szacunkowe wartości: ${esc(r.nutrition.estimated_products.join(", "))}.` : ""}</p>
    ${servingLine(r)}
    ${macroTable(r)}
    ${inPrepHtml(r)}
    ${cutBox(r)}
    ${instructionsHtml(r)}
    ${prepPlanHtml(r)}
    <div class="row"><button class="btn" data-act="editrecipe" data-id="${esc(r.id)}">Edytuj</button>${rateHtml(r)}<span class="spacer"></span>
    <button class="btn danger" data-act="delrecipe" data-id="${esc(r.id)}">Usuń</button></div>`);
}
let draft = null;
function recipeEditor(r) {
  draft = r ? JSON.parse(JSON.stringify(r)) : { name: "", slots: ["obiad"], time: 20, meal_prep: false, ingredients: [{ product: "", grams: "" }], steps: [], prep_notes: [], storage: "" };
  draft.__hadPrep = Array.isArray(draft.prep_notes) && "prep_notes" in (r || {});
  draft.steps = stepsOf(draft).join("\n");
  draft.prep_notes = textList(draft.prep_notes).join("\n");
  draft.storage = draft.storage || "";
  draft.__hadMise = Array.isArray(draft.mise);
  draft.mise = (Array.isArray(draft.mise) ? draft.mise : []).map(x => `${x.product}: ${x.action}${x.cut ? ` | ${x.cut}` : ""}`).join("\n");
  delete draft.mise_view;
  const sv0 = servingOf(draft);
  draft.serving = { mode: sv0.mode, unit: sv0.unit || "", units_per_portion: sv0.units_per_portion || "" };
  draft.__svAuto = sv0.auto ? sv0.mode : null;
  renderEditor();
}
function renderEditor() {
  const n = nutr(Object.fromEntries(draft.ingredients.filter(i => i.product).map(i => [i.product, num(i.grams) || 0])));
  openModal(`<button class="btn ghost icon x" data-act="close">${ic("close")}</button><h2>${draft.id ? "Edytuj przepis" : "Nowy przepis"}</h2>
    <div class="fgrid" style="margin-top:12px"><div class="field wide"><label class="l">Nazwa</label><input data-d="name" value="${esc(draft.name)}"></div>
    <div class="field"><label class="l">Czas (min)</label><input inputmode="numeric" data-d="time" value="${esc(draft.time)}"></div>
    <div class="field"><label class="l">Posiłek</label><div class="checks">${Object.entries(SLOTS).map(([k, v]) => `<label><input type="checkbox" data-dslot="${k}" ${draft.slots.includes(k) ? "checked" : ""}>${v}</label>`).join("")}</div></div>
    <div class="field wide checks"><label><input type="checkbox" data-d="meal_prep" ${draft.meal_prep ? "checked" : ""}> Nadaje się do gotowania na zapas (do odgrzania)</label></div>
    <div class="field"><label class="l">Porcjowanie</label><select data-sv="mode">${Object.entries({ shared: "Wspólny garnek (części)", pieces: "W sztukach", individual: "Każdy osobno" }).map(([k, v]) => `<option value="${k}" ${draft.serving.mode === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
    ${draft.serving.mode === "pieces" ? `<div class="field"><label class="l">Sztuka (np. placek)</label><input data-sv="unit" value="${esc(draft.serving.unit || "")}"></div>
    <div class="field"><label class="l">Sztuk na porcję bazową</label><input inputmode="decimal" data-sv="units_per_portion" value="${esc(draft.serving.units_per_portion || "")}"></div>` : ""}</div>
    <h3 style="font-size:14px;margin:16px 0 8px">Składniki (porcja bazowa)</h3>
    <datalist id="prods">${S.data.products.map(p => `<option value="${esc(p.name)}">`).join("")}</datalist>
    ${draft.ingredients.map((i, k) => `<div class="ing-row"><input list="prods" placeholder="Produkt" data-ing="${k}" data-f="product" value="${esc(i.product)}">
      <input inputmode="decimal" placeholder="g" data-ing="${k}" data-f="grams" value="${esc(i.grams)}">
      <button class="btn ghost icon" data-act="rming" data-k="${k}">${ic("close")}</button></div>`).join("")}
    <div class="row"><button class="btn small" data-act="adding">+ Składnik</button><button class="btn small ghost" data-act="newprod">+ Nowy produkt do bazy</button>
      <span class="spacer"></span><small class="sub">${fmt(n[0])} kcal · B ${Math.round(n[1])} / W ${Math.round(n[2])} / T ${Math.round(n[3])}</small></div>
    <div id="prodform"></div>
    <label class="l" style="margin-top:14px">${ic("flame")} Przed gotowaniem <small class="sub">– jedna uwaga w linii, np. „Rozgrzej piekarnik do 200°C”</small></label>
    <textarea data-d="prep_notes" rows="3" placeholder="Rozgrzej piekarnik do 200°C (góra–dół)&#10;Wyłóż blachę papierem do pieczenia">${esc(draft.prep_notes)}</textarea>
    <label class="l" style="margin-top:14px">${ic("knife")} Przygotowanie składników <small class="sub">– „produkt: czynność | jak pokroić” w linii; aplikacja sumuje je z innych dań i każe zrobić na początku gotowania</small></label>
    <textarea data-d="mise" rows="3" placeholder="cebula: obierz i pokrój w kostkę | kostka 1 cm&#10;papryka czerwona: umyj, usuń gniazdo i pokrój | paski 0,5 cm">${esc(draft.mise)}</textarea>
    <label class="l" style="margin-top:14px">Przygotowanie krok po kroku <small class="sub">– jeden krok w linii, bez gramatur</small></label>
    <textarea data-d="steps" rows="8" placeholder="Pokrój cebulę w kostkę.&#10;Zeszklij ją na średnim ogniu, ok. 3 min.">${esc(draft.steps)}</textarea>
    ${draft.meal_prep ? `<label class="l" style="margin-top:14px">${ic("snow")} Przechowywanie i odgrzewanie</label>
    <textarea data-d="storage" rows="2" placeholder="W szczelnym pojemniku w lodówce do 2 dni. Odgrzej na patelni z łyżką wody.">${esc(draft.storage)}</textarea>` : ""}
    <div class="row" style="margin-top:14px"><span class="spacer"></span><button class="btn" data-act="close">Anuluj</button><button class="btn primary" data-act="saverecipe">Zapisz przepis</button></div>`);
}
function prodForm(p = null) {  // p = produkt do edycji (karta produktu) albo nowy produkt (edytor przepisu)
  const v = k => p && p[k] != null ? esc(String(p[k]).replace(".", ",")) : "";
  $("#prodform").innerHTML = `<div class="prodform"><b>${p ? "Edycja produktu" : "Nowy produkt"}</b> <small class="sub">wartości na 100 g</small>
    <div class="fgrid" style="margin-top:8px"><div class="field wide"><input data-p="name" placeholder="Nazwa, np. tofu naturalne" value="${p ? esc(p.name) : ""}"></div>
    ${p ? `<input type="hidden" data-p="old_name" value="${esc(p.name)}">` : ""}
    <div class="field"><label class="l">kcal</label><input data-p="kcal" inputmode="decimal" value="${v("kcal")}"></div><div class="field"><label class="l">Białko</label><input data-p="protein" inputmode="decimal" value="${v("protein")}"></div>
    <div class="field"><label class="l">Węglowodany</label><input data-p="carbs" inputmode="decimal" value="${v("carbs")}"></div><div class="field"><label class="l">Tłuszcze</label><input data-p="fat" inputmode="decimal" value="${v("fat")}"></div><div class="field"><label class="l">Błonnik</label><input data-p="fiber" inputmode="decimal" value="${v("fiber")}"></div>
    <div class="field wide"><label class="l">Dział sklepu</label><select data-p="dept">${DEPT_ORDER.map(d => `<option ${p?.dept === d ? "selected" : ""}>${d}</option>`).join("")}</select></div>
    <div class="field wide checks">${TAGS.map(t => `<label><input type="checkbox" data-ptag="${t}" ${p?.tags?.includes(t) ? "checked" : ""}>${t}</label>`).join("")}</div></div>
    <div class="row" style="margin-top:8px"><button class="btn small primary" data-act="${p ? "saveprodedit" : "saveprod"}">${p ? "Zapisz produkt" : "Dodaj produkt"}</button></div></div>`;
}
function prodFormValues() {
  const p = { tags: [] }; document.querySelectorAll("[data-p]").forEach(i => (p[i.dataset.p] = i.value));
  document.querySelectorAll("[data-ptag]:checked").forEach(i => p.tags.push(i.dataset.ptag));
  return p;
}

/* ---------- Widok: Profile ---------- */
function editsFor(id, pub) {
  if (!S.edits[id]) S.edits[id] = { fields: Object.fromEntries(Object.entries(pub.fields).map(([k, f]) => [k, f.value])), meals: pub.meals ? pub.meals.map(m => ({ ...m })) : null };
  return S.edits[id];
}
function isDirty(id, pub) {
  const e = S.edits[id]; if (!e) return false;
  if (Object.entries(e.fields).some(([k, v]) => (v || "").trim() !== (pub.fields[k].value || "").trim())) return true;
  return !!pub.meals && JSON.stringify(e.meals) !== JSON.stringify(pub.meals);
}
function options(f) {
  if (f.label === "Płeć") return ["kobieta", "mężczyzna"];
  if (f.label.endsWith("?")) return ["tak", "nie"];
  const h = f.hint;
  if (!h || h.includes("np.") || h.includes(",") || !h.includes("/")) return null;
  return h.split("/").map(s => s.trim()).filter(s => s && s !== "itp.");
}
const CHOICES = {
  "Płeć": ["kobieta", "mężczyzna"],
  "Poziom aktywności": ["siedzący", "lekki", "umiarkowany", "wysoki", "bardzo wysoki"],
  "Cel główny": ["redukcja", "utrzymanie", "masa"],
  "Tempo zmiany wagi": ["wolne", "umiarkowane", "szybkie", "brak wytycznych"],
  "Rodzaj diety": ["wszystkożerna", "wegetariańska", "wegańska", "peskatariańska"],
  "Dzień rozpoczęcia tygodnia": ["poniedziałek", "sobota", "niedziela"],
  "Meal prep / gotowanie na zapas": ["nie", "tak, co 2 dni", "cały tydzień w niedzielę"],
  "Posiłki do pracy (zimne / do odgrzania)": ["zimne", "do odgrzania", "nie dotyczy"],
  "Sezonowość produktów": ["tak", "nie"],
};
let dlId = 0;
function fieldHtml(id, key, f) {
  const v = S.edits[id].fields[key] || "";
  const ch = CHOICES[f.label];
  if (ch) {
    const cur = v.trim().toLowerCase(), known = ch.some(o => o === cur);
    return `<div class="field wide ${v.trim() ? "" : "empty"}"><label class="l">${esc(f.label)}</label><div class="choice" role="group" aria-label="${esc(f.label)}">
      ${ch.map(o => `<button class="${cur === o ? "active" : ""}" data-act="choice" data-id="${esc(id)}" data-key="${esc(key)}" data-v="${esc(o)}">${esc(o)}</button>`).join("")}
      ${!known && cur ? `<button class="active" title="Wartość wpisana wcześniej">${esc(v)}</button>` : ""}</div><span class="note" data-note="${esc(key)}"></span></div>`;
  }
  const ph = f.hint ? `np. ${f.hint.replace(/^np\.\s*/, "")}` : "";
  const opts = options(f), dl = opts ? `dl${++dlId}` : "";
  const wide = TEXTAREA_RE.test(f.label) || key === "Uwagi dla planisty";
  const input = wide
    ? `<textarea data-key="${esc(key)}" placeholder="${esc(key === "Uwagi dla planisty" ? "Każda linia = osobny punkt" : ph)}">${esc(v)}</textarea>`
    : `<input data-key="${esc(key)}" value="${esc(v)}" placeholder="${esc(opts ? opts.join(" / ") : ph)}" ${NUMBER_RE.test(f.label) ? 'inputmode="decimal"' : ""} ${dl ? `list="${dl}"` : ""}>`;
  return `<div class="field ${wide ? "wide" : ""} ${v.trim() ? "" : "empty"}"><label class="l">${esc(f.label)}</label>${input}
    ${opts ? `<datalist id="${dl}">${opts.map(o => `<option value="${esc(o)}">`).join("")}</datalist>` : ""}<span class="note" data-note="${esc(key)}"></span></div>`;
}
function formSections(id, pub, extra = {}) {
  return pub.sections.map(s => (extra.before?.[s.name] || "") +
    `<div class="card"><h2>${esc(s.name)}</h2><div class="fgrid">${s.fields.map(k => fieldHtml(id, k, pub.fields[k])).join("")}</div></div>` +
    (extra.after?.[s.name] || "")).join("");
}
function saveBar(id, pub) {
  return `<div class="savebar" id="savebar" ${isDirty(id, pub) ? "" : "hidden"}><span>Niezapisane zmiany</span>
    <button class="btn" data-act="revert" data-id="${id}">Cofnij</button><button class="btn primary" data-act="save" data-id="${id}">Zapisz</button></div>`;
}
function viewProfile() {  // U1: wynik obok formularza; U2: oznaczenie niepełnego profilu
  const persons = S.data.persons;
  if (!persons.length) return `<div class="card empty"><p>Brak profili w katalogu danych.</p></div>`;
  if (!S.data.profiles[S.person]) S.person = persons[0].id;
  const id = S.person, pub = S.data.profiles[id];
  editsFor(id, pub);
  const tg = persons.find(p => p.id === id).target;
  const partial = pe => /uzupełnij|domyśln/i.test(pe.target?.source || "");
  const f = S.edits[id].fields;
  const miss = [[K.sex, "płeć"], [K.age, "wiek"], [K.height, "wzrost"], [K.weight, "waga"], [K.activity, "poziom aktywności"]]
    .filter(([k]) => k in f && !String(f[k] || "").trim()).map(x => x[1]);
  const hint = miss.length ? `Brakuje: ${miss.join(", ")}. Po uzupełnieniu kalkulator poniżej policzy cel.`
    : partial(persons.find(p => p.id === id)) ? "Cel to założenie domyślne. Wstaw wynik z kalkulatora i zapisz profil." : "";
  return `<div class="filters">${persons.map(p => `<button class="${p.id === id ? "active" : ""}" data-act="person" data-id="${p.id}">${esc(p.name)}${partial(p) ? " <small>profil niepełny</small>" : ""}</button>`).join("")}</div>
    <div class="profgrid"><div class="profform">${formSections(id, pub)}</div>
      <aside class="profside"><div class="card target"><span class="l">Cel dzienny</span><b>${fmt(tg.kcal)} <small>kcal</small></b><span class="sub">${esc(tg.source)}</span>
        ${hint ? `<p class="note">${esc(hint)}</p>` : ""}</div>${calcHtml()}</aside></div>
    ${saveBar(id, pub)}`;
}
function calcHtml() {
  return `<div class="card calc" id="calc"><h2>Kalkulator zapotrzebowania <small>Mifflin–St Jeor · szacunek</small></h2>
    <div class="fgrid" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))">
      <div class="field"><label class="l">Korekta wg celu (%)</label><input id="c-adj" inputmode="decimal"></div>
      <div class="field"><label class="l">Białko (g/kg)</label><input id="c-prot" inputmode="decimal"></div>
      <div class="field"><label class="l">Tłuszcze (% kcal)</label><input id="c-fat" inputmode="decimal" value="27.5"></div>
      <div class="field"><label class="l">Błonnik (g)</label><input id="c-fib" inputmode="decimal" value="30"></div></div>
    <pre id="c-out"></pre><div class="alert" id="c-warn"></div>
    <button class="btn" id="c-apply" data-act="calcapply" disabled>Wstaw do pól zapotrzebowania</button></div>`;
}
function sexOf(f) { const s = (f[K.sex] || "").trim().toLowerCase(); return !s ? null : /^(m|mężczyzna|facet)/.test(s) ? "M" : /^(k|kobieta)/.test(s) ? "K" : null; }
function goalOf(f) { const g = (f[K.goal] || "").toLowerCase(); return g.includes("reduk") ? "redukcja" : g.includes("mas") ? "masa" : g.includes("utrzym") ? "utrzymanie" : null; }
let calcResult = null;
function calc(setDefaults) {
  if (!$("#calc")) return;
  const f = S.edits[S.person].fields;
  const sex = sexOf(f), age = num(f[K.age]), h = num(f[K.height]), w = num(f[K.weight]);
  const act = ACTIVITY.find(([p]) => (f[K.activity] || "").toLowerCase().includes(p));
  const goal = goalOf(f);
  if (setDefaults || !$("#c-adj").value) { $("#c-adj").value = { redukcja: -15, masa: 7.5, utrzymanie: 0 }[goal] ?? 0; $("#c-prot").value = goal === "utrzymanie" ? 1.4 : 1.8; }
  const miss = []; if (!sex) miss.push("płeć"); if (!age) miss.push("wiek"); if (!h) miss.push("wzrost"); if (!w) miss.push("waga"); if (!act) miss.push("poziom aktywności");
  calcResult = null; $("#c-warn").textContent = "";
  if (miss.length) { $("#c-out").textContent = "Uzupełnij najpierw: " + miss.join(", ") + "."; $("#c-apply").disabled = true; return; }
  const bmr = 10 * w + 6.25 * h - 5 * age + (sex === "M" ? 5 : -161), tdee = bmr * act[1];
  const adj = num($("#c-adj").value) || 0, kcal = Math.round(tdee * (1 + adj / 100) / 10) * 10;
  const protein = Math.round((num($("#c-prot").value) || 0) * w), fat = Math.round(kcal * (num($("#c-fat").value) || 0) / 100 / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)), fiber = Math.round(num($("#c-fib").value) || 0);
  calcResult = { kcal, protein, fat, carbs, fiber };
  $("#c-out").textContent = `BMR = 10×${w} + 6,25×${h} − 5×${age} ${sex === "M" ? "+ 5" : "− 161"} = ${Math.round(bmr)} kcal\n` +
    `TDEE = ${Math.round(bmr)} × ${String(act[1]).replace(".", ",")} (${act[2]}) = ${Math.round(tdee)} kcal\n` +
    `Cel${goal ? " (" + goal + ")" : ""}: ${adj > 0 ? "+" : ""}${adj}% → ${kcal} kcal/dzień\n` +
    `Białko ${protein} g · Tłuszcze ${fat} g · Węglowodany ${carbs} g · Błonnik ${fiber} g`;
  const min = sex === "M" ? 1500 : 1200;
  if (kcal < min) $("#c-warn").textContent = `Wynik poniżej bezpiecznego minimum (~${min} kcal). Taką dietę ustal z lekarzem lub dietetykiem.`;
  $("#c-apply").disabled = false;
}
function validateProfile() {
  const f = S.edits[S.person]?.fields; if (!f) return;
  document.querySelectorAll("[data-note]").forEach(n => (n.textContent = ""));
  const kcal = num(f[K.kcal]), sex = sexOf(f), min = sex === "M" ? 1500 : sex === "K" ? 1200 : null;
  const note = document.querySelector(`[data-note="${CSS.escape(K.kcal)}"]`);
  if (note && min && kcal && kcal < min) note.textContent = `Poniżej bezpiecznego minimum (~${min} kcal) – skonsultuj z lekarzem.`;
  calc(false);
}

/* ---------- Widok: Ustawienia ---------- */
function mealsHtml() {
  const meals = S.edits.settings.meals;
  return `<div class="card"><h2>Posiłki <small>godzina · udział kcal · wspólny</small></h2>
    <table class="meals"><thead><tr><th>Nazwa</th><th>Godz.</th><th>%</th><th>Wspólny</th><th></th></tr></thead><tbody>
    ${meals.map((m, i) => `<tr><td><input data-meal="${i}" data-mf="name" value="${esc(m.name)}" placeholder="Nazwa"></td>
      <td style="width:110px"><input type="time" data-meal="${i}" data-mf="time" value="${esc(m.time)}"></td>
      <td style="width:70px"><input inputmode="decimal" data-meal="${i}" data-mf="share" value="${esc(m.share)}"></td>
      <td style="width:92px"><select data-meal="${i}" data-mf="shared">${["", "tak", "nie"].map(o => `<option value="${o}" ${m.shared === o ? "selected" : ""}>${o || "—"}</option>`).join("")}
        ${m.shared && !["tak", "nie"].includes(m.shared) ? `<option selected>${esc(m.shared)}</option>` : ""}</select></td>
      <td style="width:40px"><button class="btn ghost icon" data-act="delmeal" data-i="${i}">${ic("close")}</button></td></tr>`).join("")}</tbody></table>
    <div class="row" style="margin-top:8px"><button class="btn small" data-act="addmeal">+ Dodaj posiłek</button></div>
    <div class="alert" id="meal-warn" style="margin:10px 0 0"></div></div>`;
}
const STABS = [["osoby", "Osoby"], ["posilki", "Posiłki i gotowanie"], ["ai", "Asystent AI"], ["archiwum", "Archiwum"]];
function viewSettings() {
  if (!STABS.some(([k]) => k === S.stab)) S.stab = "osoby";
  const head = `<div class="head"><div><h1>Ustawienia</h1><p class="sub">${{ osoby: "Profile domowników – z nich liczone są cele kcal", posilki: "Wspólne zasady planowania", ai: "Agenci AI, zużycie i zadania w tle", archiwum: "Zapisane plany i informacje" }[S.stab]}</p></div></div>
    <div class="filters" role="tablist">${STABS.map(([k, v]) => `<button role="tab" aria-selected="${S.stab === k}" class="${S.stab === k ? "active" : ""}" data-act="gostab" data-k="${k}">${v}</button>`).join("")}</div>`;
  if (S.stab === "osoby") return head + viewProfile();
  if (S.stab === "ai") return head + aiCard() + instrCard() + trCard();
  const pub = S.data.settings; editsFor("settings", pub);
  const weeks = [...S.data.weeks].reverse();
  const first = pub.sections[0]?.name;
  if (S.stab === "posilki") return head + formSections("settings", pub, { after: pub.meals ? { [first]: mealsHtml() } : {} }) + saveBar("settings", pub);
  return head + `
    <div class="card"><h2>Archiwum planów</h2><div class="weeks">${weeks.map(w => `<div class="w"><b>${w}</b><span class="sub">${weekRange(w)}</span><span class="spacer"></span>
      <button class="btn small" data-act="openweek" data-w="${w}">Otwórz</button><a class="btn small" href="api/plans/${w}/export.md" download="${w}.md">.md</a>
      <button class="btn small ghost danger" data-act="delweek" data-w="${w}">Usuń</button></div>`).join("") || '<p class="sub">Brak zapisanych planów.</p>'}</div></div>
    <div class="card"><h2>O aplikacji</h2><p class="sub">Dane zapisują się w plikach Markdown (profile, ustawienia, plany) i JSON (przepisy, produkty, listy zakupów).
      Na Home Assistant znajdziesz je w udziale <code>addon_configs</code>. Plan jest orientacyjny i nie zastępuje porady dietetyka.</p></div>`;
}
const usdTxt = v => v == null ? "nieznany (model spoza cennika)" : v < 0.01 ? "poniżej 0,01 $" : "~" + v.toFixed(2).replace(".", ",") + " $";
function aiCard() {
  const a = S.data.ai || {}, u = a.usage || { total: {}, by_purpose: {} };
  const usd = x => (x || 0).toFixed(2).replace(".", ",") + " $";
  const prov = a.providers || {}, tasks = a.tasks || {}, cat = a.catalog || [];
  S.aiEdit ||= Object.fromEntries(Object.entries(tasks).map(([t, v]) => [t, { model: v.model, fallback: v.fallback }]));
  const readyP = p => prov[p]?.ready;
  const opt = (id, sel) => `<option value="${esc(id)}" ${id === sel ? "selected" : ""}>${esc(id)}</option>`;
  const price = id => { const m = cat.find(x => x.id === id); return m ? `${String(m.price_in).replace(".", ",")} / ${String(m.price_out).replace(".", ",")} $` : "cena nieznana"; };
  const dirty = Object.entries(S.aiEdit).some(([t, v]) => v.model !== tasks[t]?.model || v.fallback !== tasks[t]?.fallback);
  const res = S.aiTest || {};
  return `<div class="card"><h2>Modele AI <small>${a.available ? "aktywne" : "wyłączone"}</small></h2>
    <div class="provs">${Object.entries(prov).map(([p, v]) => `<span class="chip ${v.ready ? "on" : ""}" title="${esc(v.reason || "gotowy")}">${v.ready ? ic("check") : ic("close")} ${esc(v.label)}</span>`).join("")}</div>
    <p class="sub">Klucze API wpisujesz w <b>Konfiguracji dodatku</b> w HA (<code>api_key</code> dla Anthropic, <code>google_api_key</code>, <code>xai_api_key</code>, <code>openai_api_key</code>), lokalnie w pliku <code>.env</code>. Nie są wysyłane do przeglądarki.</p>
    <datalist id="ai-models">${cat.map(m => `<option value="${esc(m.id)}">${esc(m.label)} · ${price(m.id)} za 1M tokenów${m.vision ? "" : " · bez zdjęć"}${readyP(m.id.split(":")[0]) ? "" : " · brak klucza"}</option>`).join("")}</datalist>
    <div class="aitasks">${Object.entries(S.aiEdit).map(([t, v]) => { const st = tasks[t] || {}, r = res[t];
      const warn = !readyP((v.model || "").split(":")[0]) ? (v.fallback && readyP(v.fallback.split(":")[0]) ? "główny bez klucza – zadziała zapasowy" : "brak klucza dla tego dostawcy") : "";
      return `<div class="aitask"><div class="aitask-name"><b>${esc((a.task_names || {})[t] || t)}</b>${(a.task_vision || []).includes(t) ? ' <small class="sub">· zdjęcia</small>' : ""}
          ${warn ? `<small class="warn-text">${esc(warn)}</small>` : ""}</div>
        <label class="aimodel"><span class="sr">Model</span><input list="ai-models" data-ait="${t}" data-k="model" value="${esc(v.model)}" placeholder="dostawca:model" autocomplete="off" aria-label="Model: ${esc((a.task_names || {})[t] || t)}"></label>
        <div class="aitask-act"><span class="aistat">${r ? `<i class="dot ${r.ok ? "ok" : "off"}"></i>${esc(r.msg)}` : "nie testowano"}</span>
          <button class="btn small ghost" data-act="aitest" data-m="${esc(v.model)}" data-t="${t}" ${readyP((v.model || "").split(":")[0]) ? "" : "disabled"}>Test</button></div>
        <details class="aifb" ${v.fallback ? "" : ""}><summary>Model zapasowy: ${esc(v.fallback || "brak")}</summary>
          <input list="ai-models" data-ait="${t}" data-k="fallback" value="${esc(v.fallback)}" placeholder="brak" autocomplete="off" aria-label="Model zapasowy"></details></div>`; }).join("")}</div>
    <div class="row" style="margin-top:12px"><small class="sub">Format: <code>dostawca:model</code>, np. <code>google:gemini-3.8-flash</code>. Możesz wpisać też model spoza listy.</small><span class="spacer"></span>
      ${dirty ? `<button class="btn small ghost" data-act="aireset">Cofnij</button>` : ""}
      <button class="btn small primary" data-act="aisave" ${dirty ? "" : "disabled"}>Zapisz modele</button></div></div>
  <div class="card"><h2>Zużycie AI</h2>
    <p class="sub">Łącznie: ${usd(u.total.usd)}${u.total.unpriced ? " + modele bez cennika" : ""} (${fmt((u.total.input || 0) / 1000)} tys. tokenów wejścia, ${fmt((u.total.output || 0) / 1000)} tys. wyjścia)${u.last ? ` · ostatnio ${esc(u.last.replace("T", " "))}` : ""}</p>
    ${u.by_provider ? `<p class="sub">${Object.entries(u.by_provider).map(([k, v]) => `${esc((prov[k] || {}).label || k)}: ${usd(v.usd)}`).join(" · ")}</p>` : ""}
    ${Object.keys(u.by_purpose).length ? `<ul class="sub">${Object.entries(u.by_purpose).map(([k, v]) => `<li>${esc(k)}: ${usd(v.usd)}</li>`).join("")}</ul>` : ""}
    <p class="sub">Szacunek wg cenników dostawców; faktyczne rozliczenie znajdziesz w ich konsolach.</p>
    ${(() => { const nf = S.data.products.filter(p => p.fiber == null).length;
      return nf ? `<p class="sub">Błonnik: brak danych dla ${nf} produktów. <button class="btn small" data-act="fillfiber" ${a.available ? "" : "disabled"}>Uzupełnij błonnik (AI)</button></p>` : ""; })()}</div>`;
}
function instrCard() {
  const s = S.instr;
  if (!s || (!s.running && Date.now() - S.instrAt > 10000)) loadInstr();
  if (!s) { return '<div class="card"><h2>Instrukcje, porcjowanie i meal prep</h2><div class="loading">Wczytywanie…</div></div>'; }
  const e = s.estimate && s.estimate.choice === S.instrModel ? s.estimate : null;
  const total = s.done + s.pending, pct = total ? Math.round(s.done / total * 100) : 0;
  return `<div class="card" id="instr"><h2>Instrukcje, porcjowanie i meal prep <small>${s.running ? "rozpisywanie…" : s.pending ? `${s.pending} do rozpisania` : "gotowe"}</small></h2>
    <p class="sub">Agent przepisów rozpisuje każdy przepis na: <b>${ic("flame")} przed gotowaniem</b> (np. rozgrzanie piekarnika), <b>kroki</b> i <b>${ic("snow")} przechowywanie</b> przy daniach na zapas, a także ustala <b>porcjowanie</b> (wspólny garnek, sztuki albo każdy osobno) i <b>etapy meal prepu</b> (co zrobić w niedzielę, co mrozić, co na świeżo).
      Składniki, gramatury i kalorie się nie zmieniają. Przed pierwszym uruchomieniem zapisuje się kopia bazy <code>diet.before-instructions.db</code>.</p>
    ${s.pending ? `<p class="sub">Do rozpisania: ${s.pending_recipes} w bibliotece, ${s.pending_drafts} w „Do przejrzenia”.</p>` : ""}
    ${s.running || (s.status === "paused" && s.done) ? `<div class="bar"><i style="width:${pct}%"></i></div><p class="sub">${s.done} gotowe z ${total}</p>` : ""}
    ${s.errors?.length ? `<details class="info"><summary>Uwagi (${s.errors.length})</summary><ul>${s.errors.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}
    ${s.pending && !s.running ? `<div class="filters" style="margin:8px 0">${[["import", "Tańszy"], ["main", "Dokładniejszy"]].map(([k, v]) =>
        `<button class="${S.instrModel === k ? "active" : ""}" data-act="imodel" data-m="${k}">${v} · ${esc(s.models[k])}</button>`).join("")}</div>
      ${e ? `<p class="sub">Szacowany koszt: <b>${usdTxt(e.usd)}</b> (${e.recipes} przepisów, ${e.batches} zapytań)</p>` : ""}` : ""}
    <div class="row">${s.running ? `<button class="btn small" data-act="icancel">⏸ Wstrzymaj</button>`
      : s.pending ? `${e ? "" : `<button class="btn small" data-act="iestimate">Oszacuj koszt</button>`}
        <button class="btn small primary" data-act="istart" ${S.data.ai?.available ? "" : "disabled"}>${s.status === "paused" ? "▶ Wznów" : `${ic("spark")} Rozpisz instrukcje`}</button>` : ""}</div></div>`;
}
let instrLoading = false;
async function loadInstr() {
  if (instrLoading) return; instrLoading = true;
  try { S.instr = await api("api/instructions"); S.instrAt = Date.now(); render(); } catch { /* spróbuj później */ } finally { instrLoading = false; }
}
async function pollInstr() {
  if (document.hidden || S.view !== "ustawienia" || S.stab !== "ai" || !S.instr?.running || !$("#modal").hidden) return;
  try { S.instr = await api("api/instructions"); if (!S.instr.running) { S.data = await api("api/state"); toast("Instrukcje rozpisane"); } render(); } catch { /* później */ }
}
setInterval(pollInstr, 3000);
function trCard() {
  const s = S.tr;
  if (!s || (!s.running && Date.now() - S.trAt > 10000)) loadTr();
  if (!s) return '<div class="card"><h2>Tłumaczenie przepisów na polski</h2><div class="loading">Wczytywanie…</div></div>';
  const e = s.estimate && s.estimate.choice === S.trModel ? s.estimate : null;
  const todo = s.pending || !s.products_checked;
  return `<div class="card" id="trans"><h2>Tłumaczenie przepisów na polski <small>${s.running ? "tłumaczenie…" : todo ? `${s.pending} do sprawdzenia` : "wszystko po polsku"}</small></h2>
    <p class="sub">Agent sprawdza język każdego przepisu i tłumaczy na polski nazwę, kroki, uwagi, przechowywanie i etapy meal prepu. Nazw własnych potraw (Pad thai, Bulgogi, Gazpacho…) nie zmienia.
      Obcojęzyczne nazwy produktów dostają polską nazwę – przepisy idą za nimi. Składniki, gramatury i kalorie się nie zmieniają. Przed startem zapisuje się kopia bazy <code>diet.before-translation.db</code>.</p>
    ${todo ? `<p class="sub">Do sprawdzenia języka: ${s.to_detect} · do przetłumaczenia: ${s.to_translate}</p>` : ""}
    ${s.running || s.done || s.checked ? `<p class="sub">Sprawdzono: ${s.checked || 0} · przetłumaczono: ${s.done || 0}</p>` : ""}
    ${s.kept_titles?.length && !s.running ? `<div class="alert info"><b>${s.kept_titles.length}</b> ${s.kept_titles.length === 1 ? "tytuł został" : "tytułów zostało"} bez tłumaczenia, choć ${s.kept_titles.length === 1 ? "jest" : "są"} w obcym języku.
      Możesz przetłumaczyć je ponownie (najlepiej modelem „Dokładniejszy”) albo zmienić ręcznie w edycji przepisu.
      <details><summary>Pokaż</summary><ul>${s.kept_titles.map(x => `<li>${esc(x.name)}</li>`).join("")}</ul></details>
      <div class="row" style="margin-top:6px"><button class="btn small" data-act="trretry">${ic("retry")} Przetłumacz tytuły ponownie</button></div></div>` : ""}
    ${s.product_suggestions?.length ? `<p class="sub">Propozycje polskich nazw produktów: ${s.product_suggestions.length} – <button class="btn small ghost" data-act="goprod">Przejrzyj w zakładce Produkty →</button></p>` : ""}
    ${s.renamed?.length ? `<details class="info"><summary>Zmienione nazwy produktów (${s.renamed.length})</summary><ul>${s.renamed.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}
    ${s.errors?.length ? `<details class="info"><summary>Uwagi (${s.errors.length})</summary><ul>${s.errors.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}
    ${todo && !s.running ? `<div class="filters" style="margin:8px 0">${[["import", "Tańszy"], ["main", "Dokładniejszy"]].map(([k, v]) =>
        `<button class="${S.trModel === k ? "active" : ""}" data-act="trmodel" data-m="${k}">${v} · ${esc(s.models[k])}</button>`).join("")}</div>
      ${e ? `<p class="sub">Szacowany koszt: <b>${usdTxt(e.usd)}</b> (${e.recipes} przepisów)</p>` : ""}` : ""}
    <div class="row">${s.running ? `<button class="btn small" data-act="trcancel">⏸ Wstrzymaj</button>`
      : todo ? `${e ? "" : `<button class="btn small" data-act="trestimate">Oszacuj koszt</button>`}
        <button class="btn small primary" data-act="trstart" ${S.data.ai?.available ? "" : "disabled"}>${s.status === "paused" ? "▶ Wznów" : `${ic("globe")} Sprawdź i przetłumacz`}</button>` : ""}</div></div>`;
}
let trLoading = false;
async function loadTr() {
  if (trLoading) return; trLoading = true;
  try { S.tr = await api("api/translate"); S.trAt = Date.now(); render(); } catch { /* spróbuj później */ } finally { trLoading = false; }
}
async function pollTr() {
  if (document.hidden || S.view !== "ustawienia" || S.stab !== "ai" || !S.tr?.running || !$("#modal").hidden) return;
  try { S.tr = await api("api/translate"); if (!S.tr.running) { S.data = await api("api/state"); toast("Tłumaczenie zakończone"); } render(); } catch { /* później */ }
}
setInterval(pollTr, 3000);
function validateMeals() {
  const w = $("#meal-warn"); if (!w) return;
  const sum = S.edits.settings.meals.reduce((a, m) => a + (num(m.share) || 0), 0);
  w.textContent = Math.abs(sum - 100) > 0.01 ? `Udziały kcal sumują się do ${+sum.toFixed(1)}% – powinno być 100%.` : "";
}

function applyInbox(out) {
  S.inbox = out.items; S.data.inbox_count = out.items.length;
  if (out.recipes) S.data.recipes = out.recipes;
  if (out.products) S.data.products = out.products;
  render();
}
async function uploadBook(file) {
  toast(`Wgrywam ${file.name}…`);
  const r = await fetch("api/books/upload", { method: "POST", headers: { "Content-Type": "application/octet-stream", "X-Filename": encodeURIComponent(file.name) }, body: file });
  const out = await r.json(); if (!r.ok) throw new Error(out.error || r.statusText);
  S.books = out.books; render(); toast("Wgrano – oszacuj koszt i zaimportuj");
}

/* ---------- Modal ---------- */
function openModal(html) { const m = $("#modal"); m.innerHTML = `<div class="sheet" role="dialog">${html}</div>`; m.hidden = false; }
function closeModal() { $("#modal").hidden = true; $("#modal").innerHTML = ""; draft = null; Q = null; }

/* ---------- Akcje ---------- */
async function guard(fn) {
  if (S.busy) return; S.busy = true;
  try { await fn(); } catch (e) { toast(e.message, true); } finally { S.busy = false; }
}
function refreshSaveBar() {
  const id = S.stab === "osoby" ? S.person : "settings";
  const pub = id === "settings" ? S.data.settings : S.data.profiles[id];
  const bar = $("#savebar"); if (bar) bar.hidden = !isDirty(id, pub);
}

document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]"); if (!t) return;
  const a = t.dataset.act;
  if (t.tagName === "A") return;
  e.preventDefault();
  const acts = {
    week: () => guard(async () => { S.weekSel = S.week = shiftWeek(S.week, +t.dataset.n); S.wday = null; S.open.clear(); await loadPlan(S.week); render(); }),
    day: () => { S.wday = t.dataset.i === "prep" ? "prep" : +t.dataset.i; S.open.clear(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); },
    backweek: () => { S.wday = null; S.backRecipe = null; render(); window.scrollTo({ top: 0, behavior: "smooth" }); },
    goprep: () => {  // L3: z przepisu do zadania / krojenia w meal prepie
      const where = t.dataset.where, p = S.plan;
      S.backRecipe = t.dataset.rid; S.pendingAnchor = t.dataset.anchor; closeModal();
      S.weekSel = S.week = S.planWeek; S.open.clear();
      if (where === "prep") S.wday = "prep";
      else { S.wday = +where; const list = (p.prep_mode === "weekly" ? p.prep?.mise_day : p.mise_days)?.[where] || []; if (list.length) S.miseOpen.add("mise:" + list[0].id); }
      if (S.view !== "tydzien") location.hash = "#/tydzien"; else render();
    },
    backrecipe: () => { const id = S.backRecipe; S.backRecipe = null; render(); if (id && recipeMap()[id]) recipeSheet(id); },
    backclear: () => { S.backRecipe = null; render(); },
    openprep: () => guard(async () => {
      S.weekSel = t.dataset.w || S.week; S.wday = "prep";
      if (S.view === "tydzien") { S.week = S.weekSel; await loadPlan(S.week); render(); window.scrollTo({ top: 0 }); }
      else location.hash = "#/tydzien";
    }),
    preptoggle: () => guard(async () => {
      const task = S.plan.prep.sessions.flatMap(x => x.tasks).find(x => x.id === t.dataset.id); if (!task) return;
      task.checked = !task.checked; render();
      setPlan(await api(`api/plans/${S.week}/shopping`, { op: "prep_toggle", id: task.id, checked: task.checked })); render();
    }),
    misetoggle: () => guard(async () => {
      const id = t.dataset.id, items = miseLists(S.plan).flat();
      let it = items.find(x => x.id === id), on;
      if (it) { on = !it.checked; it.checked = on; it.cuts.forEach(c => { c.checked = on; }); }
      else {
        it = items.find(x => x.cuts.some(c => c.id === id)); if (!it) return;
        const c = it.cuts.find(c => c.id === id); on = c.checked = !c.checked; it.checked = it.cuts.every(c => c.checked);
      }
      render();
      setPlan(await api(`api/plans/${S.week}/shopping`, { op: "mise_toggle", id, checked: on })); render();
    }),
    wake: () => toggleWake(),
    prepmode: () => { S.prepMode = t.dataset.m; $$("#modal [data-act=prepmode]").forEach(b => b.classList.toggle("active", b.dataset.m === S.prepMode));
      const pl = $("#modal .preplimit"); if (pl) pl.hidden = S.prepMode !== "weekly"; },
    preplimit: () => { S.prepLimit = +t.dataset.m; $$("#modal [data-act=preplimit]").forEach(b => b.classList.toggle("active", +b.dataset.m === S.prepLimit)); },
    meal: () => { const k = t.dataset.key; S.open.has(k) ? S.open.delete(k) : S.open.add(k); render(); },
    mealgo: () => {  // z karty „najbliższy posiłek”: otwórz posiłek na wybranej zakładce
      const k = t.dataset.key; S.open.add(k); S.mtab[k] = t.dataset.t; render();
      $(`[data-mkey="${CSS.escape(k)}"]`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    },
    gotoday: () => { S.weekSel = S.week; S.wday = +t.dataset.i; S.open.clear(); location.hash = "#/tydzien"; window.scrollTo({ top: 0 }); },
    misecard: () => { const k = t.dataset.key; S.miseOpen.has(k) ? S.miseOpen.delete(k) : S.miseOpen.add(k); render(); },
    godept: () => { S.deptSel = t.dataset.d || null; render(); },
    edititem: () => { S.editItem = t.dataset.id || null; render(); },
    rprodopen: () => { S.rprodOpen = !S.rprodOpen; render(); if (S.rprodOpen) $("[data-input=rprod]")?.focus(); },
    dropsheet: () => dropSheet(t.dataset.day != null ? +t.dataset.day : null),
    droppick: () => { const d = +t.dataset.d; S.dropDays = S.dropDays.includes(d) ? S.dropDays.filter(x => x !== d) : [...S.dropDays, d].sort(); renderDropDays(); },
    dodrop: () => guard(async () => {
      const e = $("#modal .dropErr"), n = S.dropDays.length;
      const msg = !n ? "Zaznacz co najmniej jeden dzień." : n >= activeDays(S.plan).length ? "Nie można usunąć wszystkich dni – usuń cały plan." : "";
      if (msg) { e.textContent = msg; e.hidden = false; return; }
      const names = S.dropDays.map(d => S.plan.days[d].short).join(", ");
      t.disabled = true;
      setPlan(await api(`api/plans/${S.week}/drop_days`, { days: S.dropDays }));
      if (typeof S.wday === "number" && S.dropDays.includes(S.wday)) S.wday = null;
      closeModal(); render(); toast(`Usunięto z planu: ${names}. Lista zakupów przeliczona.`);
    }).finally(() => { if (t.isConnected) t.disabled = false; }),
    plansheet: () => planSheet(!!t.dataset.again, t.dataset.day != null ? +t.dataset.day : null),
    daypick: () => { const d = +t.dataset.d; S.genDays = S.genDays.includes(d) ? S.genDays.filter(x => x !== d) : [...S.genDays, d].sort(); renderGenDays(); },
    dayset: () => { S.genDays = t.dataset.set === "all" ? [0, 1, 2, 3, 4, 5, 6] : defaultGenDays(); renderGenDays(); },
    mealcell: () => {
      const d = +t.dataset.d, j = +t.dataset.j, n = genSlots().length, cur = S.genSkip[d] || [];
      const next = cur.includes(j) ? cur.filter(x => x !== j) : [...cur, j];
      if (next.length >= n) { toast("Każdy dzień musi mieć co najmniej jeden posiłek"); return; }
      if (next.length) S.genSkip[d] = next.sort((a, b) => a - b); else delete S.genSkip[d];
      renderGenDays();
    },
    mealset: () => {
      if (t.dataset.set === "all") S.genSkip = {};
      else { const days = [...S.genDays].sort((a, b) => a - b), src = S.genSkip[days[0]] || [];
        days.forEach(d => { if (src.length) S.genSkip[d] = [...src]; else delete S.genSkip[d]; }); }
      renderGenDays();
    },
    dogenerate: () => guard(async () => {
      if (!S.genDays?.length) { const e = $("#modal .daysErr"); if (e) e.hidden = false; return; }
      const mode = t.dataset.mode, wishes = $("#g-wishes")?.value || "";
      t.disabled = true; t.textContent = mode === "agent" ? "Agent układa plan…" : "Układam…";
      setPlan(await api(`api/plans/${S.week}/generate`, { seed: Date.now(), mode, wishes, prep_mode: S.prepMode, prep_limit: S.prepLimit ?? 120, days: S.genDays,
        skip: Object.fromEntries(Object.entries(S.genSkip || {}).filter(([d]) => S.genDays.includes(+d))) }));
      S.data.weeks = [...new Set([...S.data.weeks, S.week])].sort(); S.wday = null; closeModal(); render();
      toast(mode === "agent" ? "Agent diety ułożył plan" : "Plan gotowy");
    }).finally(() => { if (t.isConnected) { t.disabled = false; } }),
    rate: () => guard(async () => {
      const out = await api("api/recipes/rate", { id: t.dataset.id, delta: +t.dataset.d }); S.data.recipes = out.recipes;
      if (!$("#modal").hidden && S.view === "przepisy") recipeSheet(t.dataset.id); render();
      toast(+t.dataset.d > 0 ? "Zapamiętane: smakowało" : "Zapamiętane: rzadziej w planach");
    }),
    rtab: () => guard(async () => { S.rtab = t.dataset.k; render(); await loadRecipeTab(); render(); }),
    textsheet: () => textSheet(),
    dotext: () => guard(async () => {
      const text = $("#t-text").value, source = $("#t-src").value;
      t.disabled = true; t.textContent = "Agent czyta przepis…";
      try {
        const out = await api("api/recipes/draft", { text, source });
        S.inbox = out.items; S.data.inbox_count = out.items.length; closeModal(); S.rtab = "inbox"; render();
        toast(out.drafts.length ? `Dodano do przejrzenia: ${out.drafts.length}` : "Nie znaleziono nowego przepisu (może już jest w bazie)");
      } finally { if (t.isConnected) { t.disabled = false; t.textContent = "Utwórz szkic"; } }
    }),
    accept: () => guard(async () => { const out = await api("api/inbox/accept", { id: t.dataset.id }); applyInbox(out); toast("Dodano do biblioteki"); }),
    acceptclean: () => guard(async () => { const out = await api("api/inbox/accept_clean", {}); applyInbox(out); toast(`Zatwierdzono: ${out.accepted}`); }),
    reject: () => guard(async () => { const out = await api("api/inbox/reject", { id: t.dataset.id }); applyInbox(out); }),
    editdraft: () => { const d = S.inbox.find(x => x.id === t.dataset.id); recipeEditor({ ...d.recipe, __inbox: d.id, __newprods: d.new_products }); },
    bestimate: () => guard(async () => { const out = await api("api/books/estimate", { file: t.dataset.f }); S.books = out.books; render(); }),
    bimport: () => {
      const b = S.books.find(x => x.file === t.dataset.f), e = b.estimate;
      const cost = e ? `Szacowany koszt: ${usdTxt(e.usd)} (model ${e.model}).` : "";
      if (!confirm(`Zaimportować przepisy z „${b.title}”? ${cost} Tekst książki zostanie wysłany do Claude API we fragmentach.`)) return;
      guard(async () => { S.books = (await api("api/books/import", { file: t.dataset.f })).books; render(); toast("Import ruszył – możesz przeglądać aplikację"); });
    },
    lf: () => { const o = S[t.dataset.kind]; o[t.dataset.key] = o[t.dataset.key] === t.dataset.k && t.dataset.k ? "" : t.dataset.k; render(); },
    selclear: () => { S.sel[t.dataset.kind].clear(); render(); },
    acceptsel: () => guard(async () => {
      const out = await api("api/inbox/accept_many", { ids: [...S.sel.inbox] }); S.sel.inbox.clear(); applyInbox(out);
      toast(`Zatwierdzono: ${out.accepted}${out.skipped.length ? ` · pominięto ${out.skipped.length} (wymagają poprawek)` : ""}`);
    }),
    rejectsel: () => { const n = S.sel.inbox.size; if (!confirm(`Odrzucić ${n} ${n === 1 ? "szkic" : "szkiców"}? Przepisy z biblioteki się nie zmienią.`)) return;
      guard(async () => { const out = await api("api/inbox/reject_many", { ids: [...S.sel.inbox] }); S.sel.inbox.clear(); applyInbox(out); toast(`Odrzucono: ${n}`); }); },
    bscanest: () => guard(async () => { const out = await api("api/books/scan_estimate", { file: t.dataset.f }); S.books = out.books; S.bopen.add(t.dataset.f); render(); }),
    bscan: () => {
      const b = S.books.find(x => x.file === t.dataset.f), e = b.scan_estimate;
      if (!confirm(`Zeskanować spis przepisów „${b.title}”? Tekst książki trafi do AI, ale wróci tylko lista tytułów.${e ? ` Szacowany koszt: ${usdTxt(e.usd)}.` : ""}`)) return;
      guard(async () => { S.books = (await api("api/books/scan", { file: t.dataset.f })).books; S.bopen.add(t.dataset.f); render(); toast("Skan ruszył – działa w tle"); });
    },
    bimportsel: () => {
      const selection = {}; for (const k of S.sel.books) { const [f, key] = k.split("\u0000"); (selection[f] ||= []).push(key); }
      const n = S.sel.books.size, nb = Object.keys(selection).length;
      if (!confirm(`Zaimportować ${n} zaznaczonych przepisów${nb > 1 ? ` z ${nb} książek` : ""}? AI przeczyta tylko fragmenty, w których są, a szkice trafią do „Do przejrzenia”.`)) return;
      guard(async () => { S.books = (await api("api/books/import_selected", { selection })).books; S.sel.books.clear(); render(); toast("Import zaznaczonych ruszył – działa w tle"); });
    },
    bcancel: () => guard(async () => { S.books = (await api("api/books/cancel", {})).books; render(); toast("Import zostanie wstrzymany po bieżącym fragmencie"); }),
    bdelete: () => { if (confirm(`Usunąć plik ${t.dataset.f} z folderu książek? Zaimportowane przepisy zostaną.`)) guard(async () => { S.books = (await api("api/books/delete", { file: t.dataset.f })).books; render(); }); },
    swap: () => swapSheet(+t.dataset.slot),
    move: () => moveSheet(+t.dataset.slot),
    movemode: () => moveSheet(MV.slot, t.dataset.mode),
    domove: () => guard(async () => {
      setPlan(await api(`api/plans/${S.week}/move`, { day: S.day, slot: MV.slot, to_day: +t.dataset.to, mode: MV.mode }));
      closeModal(); render(); toast(MV.mode === "copy" ? "Danie skopiowane" : "Dania zamienione między dniami"); }),
    quick: () => quickSheet(+t.dataset.slot),
    qsearch: () => quickSearch(),
    qnoimg: () => { Q.image = null; renderQuick(); },
    qrm: () => { Q.products.splice(+t.dataset.i, 1); quickResearch(); },
    qinvent: () => (async () => { Q.loading = "invent"; renderQuick();
      try { Q.draft = (await api(`api/plans/${S.week}/invent`, { day: S.day, slot: Q.slot, items: [...Q.products, ...Q.unknown] })).draft; }
      catch (err) { toast(err.message, true); }
      Q.loading = ""; renderQuick(); })(),
    qaccept: () => guard(async () => {
      const out = await api("api/recipes", Q.draft); S.data.recipes = out.recipes;
      setPlan(await api(`api/plans/${S.week}/swap`, { day: S.day, slot: Q.slot, recipe: out.recipe.id }));
      closeModal(); render(); toast("Dodano przepis i podmieniono danie"); }),
    doswap: () => guard(async () => { setPlan(await api(`api/plans/${S.week}/swap`, { day: S.day, slot: +t.dataset.slot, recipe: t.dataset.recipe || null, seed: Date.now() })); closeModal(); render(); toast("Danie zamienione"); }),
    toggle: () => { if (e.target.closest("[data-act=rmitem],[data-act=edititem]")) return; toggleItem(t); },
    rmitem: () => guard(async () => { if (t.dataset.id.startsWith("zak:")) { S.zakDom = (await api("api/zakupy-dom/remove", { id: t.dataset.id.slice(4) })).items || []; S.editItem = null; return render(); } setPlan(await api(`api/plans/${S.week}/shopping`, { op: "remove", id: t.dataset.id })); render(); }),
    clearShop: () => { if (confirm("Odznaczyć wszystkie pozycje?")) guard(async () => { setPlan(await api(`api/plans/${S.week}/shopping`, { op: "clear" })); render(); }); },
    rfilter: () => { S.rfilter = t.dataset.k; render(); },
    recipe: () => recipeSheet(t.dataset.id),
    newrecipe: () => recipeEditor(null),
    editrecipe: () => recipeEditor(recipeMap()[t.dataset.id]),
    delrecipe: () => { if (confirm("Usunąć ten przepis z bazy? Plany, które go używają, pokażą brak dania.")) guard(async () => { S.data.recipes = (await api("api/recipes/delete", { id: t.dataset.id })).recipes; closeModal(); render(); toast("Usunięto przepis"); }); },
    adding: () => { draft.ingredients.push({ product: "", grams: "" }); renderEditor(); },
    rming: () => { draft.ingredients.splice(+t.dataset.k, 1); renderEditor(); },
    newprod: () => prodForm(),
    saveprod: () => guard(async () => {
      const p = prodFormValues();
      const out = await api("api/products", p); S.data.products = out.products; if (out.recipes) S.data.recipes = out.recipes;
      const empty = draft.ingredients.find(i => !i.product); if (empty) empty.product = out.product.name; else draft.ingredients.push({ product: out.product.name, grams: "" });
      renderEditor(); toast("Dodano produkt");
    }),
    saverecipe: () => guard(async () => {
      if (!draft.__hadPrep && !String(draft.prep_notes || "").trim()) delete draft.prep_notes;  // stary przepis – zostaje do rozpisania
      delete draft.__hadPrep;
      if (!draft.__hadMise && !String(draft.mise || "").trim()) delete draft.mise;  // brak – uzupełni zadanie AI / reguła
      delete draft.__hadMise;
      if (draft.__svAuto && draft.serving.mode === draft.__svAuto) delete draft.serving;  // zgadnięte – zostaw dla agenta
      delete draft.__svAuto;
      if (draft.__inbox) {
        const { __inbox, __newprods, ...rec } = draft;
        rec.ingredients = rec.ingredients.filter(i => i.product && num(i.grams) > 0).map(i => ({ product: i.product, grams: num(i.grams) }));
        const out = await api("api/inbox/accept", { id: __inbox, recipe: rec }); closeModal(); applyInbox(out); toast("Dodano do biblioteki"); return;
      }
      const out = await api("api/recipes", draft); S.data.recipes = out.recipes; closeModal(); render(); toast("Zapisano przepis");
    }),
    close: () => closeModal(),
    aisave: () => guard(async () => {
      S.data.ai = await api("api/ai/models", { tasks: S.aiEdit }); S.aiEdit = null; S.aiTest = {}; render(); toast("Zapisano modele AI");
    }),
    aireset: () => { S.aiEdit = null; render(); },
    aitest: () => guard(async () => {
      const t0 = t.dataset.t; t.disabled = true; t.textContent = "…";
      try { const r = await api("api/ai/test", { model: t.dataset.m });
        (S.aiTest ||= {})[t0] = { ok: r.ok, msg: r.ok ? `działa · ${String(r.seconds).replace(".", ",")} s` : "odpowiedź niezgodna ze schematem" };
      } catch (e) { (S.aiTest ||= {})[t0] = { ok: false, msg: e.message }; }
      render();
    }),
    planmenu: () => planMenu(),
    refreshplan: () => guard(async () => {
      setPlan(await api(`api/plans/${S.week}/refresh`, {})); closeModal(); render(); toast("Plan przeliczony – dania bez zmian");
    }),
    mtab: () => { S.mtab[t.dataset.key] = t.dataset.t; render(); },
    mperson: () => { S.mperson = t.dataset.id; render(); },
    addsheet: () => addSheet(),
    addbook: () => guard(async () => { closeModal(); S.rtab = "books"; render(); await loadRecipeTab(); render(); }),
    gostab: () => { S.stab = t.dataset.k; if (S.view !== "ustawienia") location.hash = "#/ustawienia"; else render(); window.scrollTo({ top: 0 }); },
    choice: () => {
      const id = t.dataset.id, f = S.edits[id].fields; f[t.dataset.key] = t.dataset.v;
      render(); refreshSaveBar(); if (S.stab === "osoby" && t.dataset.key === K.goal) calc(true);
    },
    fillfiber: () => guard(async () => {
      t.disabled = true; t.textContent = "Uzupełniam…";
      const out = await api("api/products/fiber", {}); S.data.products = out.products; S.data.recipes = out.recipes;
      const id = $("#modal [data-act=editrecipe]")?.dataset.id; if (id) recipeSheet(id); else render();
      toast(out.filled ? `Uzupełniono błonnik dla ${out.filled} produktów (szacunek)` : "Brak produktów do uzupełnienia");
    }),
    step: () => { const id = t.dataset.s; doneSteps.has(id) ? doneSteps.delete(id) : doneSteps.add(id); t.classList.toggle("done", doneSteps.has(id)); },
    iestimate: () => guard(async () => { S.instr = await api("api/instructions/estimate", { model: S.instrModel }); render(); }),
    istart: () => {
      const e = S.instr?.estimate;
      if (!confirm(`Rozpisać instrukcje dla ${S.instr.pending} przepisów modelem ${S.instr.models[S.instrModel]}?${e ? ` Szacowany koszt: ${usdTxt(e.usd)}.` : ""}`)) return;
      guard(async () => { S.instr = await api("api/instructions/start", { model: S.instrModel }); render(); toast("Rozpisywanie ruszyło – działa w tle"); });
    },
    trestimate: () => guard(async () => { S.tr = await api("api/translate/estimate", { model: S.trModel }); render(); }),
    trstart: () => {
      const e = S.tr?.estimate;
      if (!confirm(`Sprawdzić język i przetłumaczyć przepisy modelem ${S.tr.models[S.trModel]}?${e ? ` Szacowany koszt: ${usdTxt(e.usd)}.` : ""}`)) return;
      guard(async () => { S.tr = await api("api/translate/start", { model: S.trModel }); render(); toast("Tłumaczenie ruszyło – działa w tle"); });
    },
    trcancel: () => guard(async () => { S.tr = await api("api/translate/cancel", {}); render(); toast("Wstrzymam po bieżącej paczce"); }),
    goprod: () => { S.rtab = "prod"; location.hash = "#/przepisy"; window.scrollTo({ top: 0 }); },
    trretry: () => guard(async () => { S.tr = await api("api/translate/retry", {}); S.data.recipes = (await api("api/state")).recipes; render(); toast("Tytuły czekają na tłumaczenie – wybierz model i kliknij „Sprawdź i przetłumacz”"); }),
    sugaccept: () => guard(async () => { await sugApply("accept", { name: t.dataset.name, new: t.dataset.new }); toast(`Zmieniono: ${t.dataset.name} → ${t.dataset.new}`); }),
    sugedit: () => { const nn = prompt(`Polska nazwa dla „${t.dataset.name}”:`, t.dataset.new); if (!nn?.trim()) return;
      guard(async () => { await sugApply("accept", { name: t.dataset.name, new: nn }); toast("Zmieniono nazwę"); }); },
    sugreject: () => guard(async () => { await sugApply("reject", { name: t.dataset.name }); toast("Nazwa zostaje bez zmian"); }),
    trmodel: () => { S.trModel = t.dataset.m; if (S.tr) S.tr.estimate = null; render(); },
    product: () => productSheet(t.dataset.name),
    pdept: () => { S.pdept = t.dataset.k; render(); },
    rmode: () => { S.rmode = t.dataset.k; render(); },
    rprodrm: () => { S.rprods = S.rprods.filter(x => x !== t.dataset.name); render(); },
    rprodclear: () => { S.rprods = []; render(); },
    pshow: () => { S.rprods = [t.dataset.name]; S.rsearch = ""; S.rfilter = ""; S.rtab = "lib"; closeModal(); if (S.view !== "przepisy") location.hash = "#/przepisy"; else render(); window.scrollTo({ top: 0 }); },
    pedit: () => prodForm(prodMap()[t.dataset.name]),
    saveprodedit: () => guard(async () => {
      const out = await productAction("api/products", prodFormValues(), "Zapisano produkt"); productSheet(out.product.name); render();
    }),
    prename: () => {
      const nn = prompt(`Nowa nazwa produktu „${t.dataset.name}” (zmieni się we wszystkich przepisach):`, t.dataset.name);
      if (!nn || nn.trim().toLowerCase() === t.dataset.name) return;
      guard(async () => { const out = await productAction("api/products/rename", { old: t.dataset.name, new: nn }, "Zmieniono nazwę"); productSheet(out.product); render(); });
    },
    pmerge: () => {
      const dst = $("#merge-dst").value.trim(), src = t.dataset.name;
      if (!prodMap()[dst]) { toast("Wybierz produkt z listy", true); return; }
      if (!confirm(`Scalić „${src}” z „${dst}”? Przepisy z „${src}” przejdą na „${dst}” (z jego wartościami odżywczymi), a „${src}” zniknie z bazy.`)) return;
      guard(async () => { await productAction("api/products/merge", { src, dst }, "Scalono produkty"); productSheet(dst); render(); });
    },
    dupmerge: () => {
      const { src, dst } = t.dataset;
      if (!confirm(`Scalić „${src}” z „${dst}”? Przepisy przejdą na „${dst}”, a „${src}” zniknie z bazy.`)) return;
      S.dupsOpen = true; guard(async () => { await productAction("api/products/merge", { src, dst }, `Scalono: ${src} → ${dst}`); render(); });
    },
    dupskip: () => { let h = []; try { h = JSON.parse(localStorage.getItem("dp-dups") || "[]"); } catch { /* brak */ }
      h.push(t.dataset.k); try { localStorage.setItem("dp-dups", JSON.stringify(h)); } catch { /* tryb prywatny */ } S.dupsOpen = true; render(); },
    pdelete: () => { if (confirm(`Usunąć produkt „${t.dataset.name}” z bazy?`)) guard(async () => { await productAction("api/products/delete", { name: t.dataset.name }, "Usunięto produkt"); closeModal(); render(); }); },
    icancel: () => guard(async () => { S.instr = await api("api/instructions/cancel", {}); render(); toast("Wstrzymam po bieżącej paczce"); }),
    imodel: () => { S.instrModel = t.dataset.m; if (S.instr) S.instr.estimate = null; render(); },
    person: () => { S.person = t.dataset.id; render(); calc(true); },
    calcapply: () => {
      if (!calcResult) return; const f = S.edits[S.person].fields, r = calcResult;
      f[K.kcal] = String(r.kcal); f[K.protein] = String(r.protein); f[K.carbs] = String(r.carbs); f[K.fat] = String(r.fat);
      if (f[K.fiber] !== undefined) f[K.fiber] = String(r.fiber);
      f[K.source] = "wyliczone przez aplikację – szacunek (Mifflin–St Jeor)";
      render(); toast("Wstawiono – sprawdź i zapisz");
    },
    revert: () => { delete S.edits[t.dataset.id]; render(); },
    save: () => guard(async () => {
      const id = t.dataset.id, e2 = S.edits[id];
      if (id === "settings" && e2.meals?.some(m => !m.name.trim())) throw new Error("Każdy posiłek musi mieć nazwę.");
      const out = id === "settings" ? await api("api/settings", { fields: e2.fields, meals: e2.meals }) : await api(`api/profiles/${id}`, { fields: e2.fields });
      S.data = out.state; delete S.edits[id]; render();
      toast(out.changed.length ? `Zapisano: ${out.changed.length} zmian` : "Brak zmian");
    }),
    addmeal: () => { S.edits.settings.meals.push({ name: "", time: "", share: "", shared: "" }); render(); },
    delmeal: () => { S.edits.settings.meals.splice(+t.dataset.i, 1); render(); },
    openweek: () => guard(async () => { S.weekSel = S.week = t.dataset.w; S.wday = null; await loadPlan(S.week); location.hash = "#/tydzien"; }),
    delweek: () => { if (confirm(`Usunąć plan ${t.dataset.w}?`)) guard(async () => { await api(`api/plans/${t.dataset.w}/delete`, {}); S.data.weeks = S.data.weeks.filter(w => w !== t.dataset.w); if (S.planWeek === t.dataset.w) { S.plan = null; S.planWeek = null; } render(); }); },
  };
  acts[a]?.();
});
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });

document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });

document.addEventListener("input", e => {
  const t = e.target;
  if (t.dataset.input === "fb-q" || t.dataset.input === "fi-q") { const kind = t.dataset.input.slice(0, 2); S[kind].q = t.value; const pos = t.selectionStart; render();
    const el = $(`[data-input=${kind}-q]`); el.focus(); el.setSelectionRange(pos, pos); return; }
  if (t.dataset.input === "psearch") { S.psearch = t.value; const pos = t.selectionStart; render(); const s = $("[data-input=psearch]"); s.focus(); s.setSelectionRange(pos, pos); return; }
  if (t.dataset.input === "rprod") { if (!e.inputType || e.inputType === "insertReplacementText") addProdFilter(t, false); return; }
  if (t.dataset.input === "rsearch") { S.rsearch = t.value; const pos = t.selectionStart; render(); const s = $("[data-input=rsearch]"); s.focus(); s.setSelectionRange(pos, pos); return; }
  if (t.dataset.q === "text" && Q) { Q.text = t.value; return; }
  if (t.dataset.ait && S.aiEdit) { S.aiEdit[t.dataset.ait][t.dataset.k] = t.value.trim(); const b = $("[data-act=aisave]"); if (b) b.disabled = false; return; }
  if (t.dataset.d && draft) { draft[t.dataset.d] = t.type === "checkbox" ? t.checked : t.value; return; }
  if (t.dataset.sv && draft) { draft.serving[t.dataset.sv] = t.dataset.sv === "units_per_portion" ? num(t.value) || "" : t.value; return; }
  if (t.dataset.ing !== undefined && draft) { draft.ingredients[+t.dataset.ing][t.dataset.f] = t.value; return; }
  if (t.dataset.key) {
    const id = S.stab === "osoby" ? S.person : "settings";
    S.edits[id].fields[t.dataset.key] = t.value;
    t.closest(".field").classList.toggle("empty", !t.value.trim());
    if (S.stab === "osoby") { if (t.dataset.key === K.goal) calc(true); validateProfile(); }
    refreshSaveBar(); return;
  }
  if (t.dataset.meal !== undefined) { S.edits.settings.meals[+t.dataset.meal][t.dataset.mf] = t.value; validateMeals(); refreshSaveBar(); return; }
  if (["c-adj", "c-prot", "c-fat", "c-fib"].includes(t.id)) calc(false);
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.upload !== undefined && t.files[0]) { guard(() => uploadBook(t.files[0])); return; }
  if (t.dataset.input === "fb-book") { S.fb.book = t.value; render(); return; }
  if (t.dataset.sel) { const set = S.sel[t.dataset.sel]; t.checked ? set.add(t.dataset.k) : set.delete(t.dataset.k); render(); return; }
  if (t.dataset.selall) {
    const kind = t.dataset.selall, set = S.sel[kind];
    const keys = kind === "inbox" ? inboxFiltered().map(d => d.id)
      : S.books.filter(b => !S.fb.book || b.file === S.fb.book).flatMap(b => bookRows(b).filter(r => r.status === "new" || r.status === "rejected").map(r => selKey(b.file, r.key)));
    keys.forEach(k => t.checked ? set.add(k) : set.delete(k)); render(); return;
  }
  if (t.dataset.q === "image" && Q && t.files[0]) { shrinkImage(t.files[0]).then(d => { Q.image = d; renderQuick(); }).catch(err => toast(err.message, true)); return; }
  if (t.dataset.dslot && draft) { draft.slots = [...document.querySelectorAll("[data-dslot]:checked")].map(i => i.dataset.dslot); }
  if (t.dataset.d === "meal_prep" && draft) { draft.meal_prep = t.checked; renderEditor(); }
  if (t.dataset.sv === "mode" && draft) { draft.serving.mode = t.value; renderEditor(); }
  if (t.dataset.ing !== undefined && draft) renderEditor();
  if (t.matches("select[data-meal]")) { S.edits.settings.meals[+t.dataset.meal].shared = t.value; refreshSaveBar(); }
});
function addProdFilter(t, force) {  // wybór z listy (lub Enter) dodaje produkt do „Mam w lodówce”
  const v = t.value.trim().toLowerCase(), P = prodMap();
  const name = P[v] ? v : force ? S.data.products.map(p => p.name).find(n => n.includes(v)) : null;
  if (!v || !name) return;
  if (!S.rprods.includes(name)) S.rprods.push(name);
  render(); $("[data-input=rprod]")?.focus();
}
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset?.input === "rprod") { e.preventDefault(); addProdFilter(e.target, true); } });
document.addEventListener("submit", e => {
  if (e.target.dataset.form !== "additem") return;
  e.preventDefault();
  const text = e.target.elements.text.value.trim(); if (!text) return;
  const hit = suggestions(text).find(p => fold(p.name) === fold(text));  // wpisana pełna nazwa z bazy = jej dział
  addItem(text, hit?.dept);
});
document.addEventListener("toggle", e => {
  if (e.target.classList?.contains("bought")) S.boughtOpen = e.target.open;
  if (e.target.classList?.contains("dups")) S.dupsOpen = e.target.open;
  if (e.target.classList?.contains("misecard") && !e.target.open) { S.miseOpen.delete(e.target.dataset.key); render(); }
  if (e.target.classList?.contains("bk")) { const f = e.target.dataset.file; e.target.open ? S.bopen.add(f) : S.bopen.delete(f); }
}, true);

window.addEventListener("beforeunload", e => {
  const dirty = Object.keys(S.edits).some(id => isDirty(id, id === "settings" ? S.data.settings : S.data.profiles[id]));
  if (dirty) { e.preventDefault(); e.returnValue = ""; }
});

/* ---------- Synchronizacja między urządzeniami ---------- */
async function pollBooks() {
  if (document.hidden || S.view !== "przepisy" || S.rtab !== "books" || !S.books?.some(b => b.running) || !$("#modal").hidden) return;
  try {
    const out = await api("api/books"); S.books = out.books;
    S.data.inbox_count = (await api("api/inbox")).items.length; render();
  } catch { /* spróbuj później */ }
}
setInterval(pollBooks, 3000);
async function poll() {
  if (document.hidden || S.busy || !S.week || !["dzis", "tydzien", "zakupy"].includes(S.view) || !$("#modal").hidden) return;
  if (document.activeElement && document.activeElement.matches("input, textarea")) return;
  try { if (await loadPlan(S.week, true)) render(); } catch { /* offline – spróbuj później */ }
}
setInterval(poll, 5000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
window.addEventListener("hashchange", () => route().catch(e => toast(e.message, true)));
document.addEventListener("keydown", e => {  // wiersze dni w „Tydzień” działają też z klawiatury
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.('[role="button"][data-act]')) { e.preventDefault(); e.target.click(); }
});

(async () => {
  try {
    await loadState();
    S.week = S.data.current_week;
    // Brak planu na ten tydzień, a jest na następny (np. w niedzielę) → pokaż następny.
    const next = shiftWeek(S.week, 1);
    if (!S.data.weeks.includes(S.week) && S.data.weeks.includes(next)) S.week = next;
    S.weekSel = S.week;  // zakładka „Tydzień” startuje od tego tygodnia; „Dziś” zawsze od bieżącego
    await route();
  } catch (e) {
    $("#view").innerHTML = `<div class="card empty"><div class="big">${ic("warn")}</div><p>Nie udało się połączyć z serwerem: ${esc(e.message)}</p></div>`;
  }
})();
