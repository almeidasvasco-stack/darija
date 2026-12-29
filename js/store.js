// Course index, saved progress, dates and the learning model.
"use strict";
const APP_VERSION = "2.1.0";
const KEY = "darija.v2", OLD_KEY = "darija.v1";

// ---------- course ----------
const ITEMS = [], BY_ID = {}, UNIT = {};
UNITS.forEach((u, n) => {
  u.n = n + 1; UNIT[u.id] = u;
  u.items = u.items.map(([d, ar, en, note]) => { const w = { id: d, d, ar, en, note, unit: u.id }; ITEMS.push(w); BY_ID[d] = w; return w; });
  u.pattern.drills = u.pattern.drills.map(([en, d, ar]) => ({ en, d, ar }));
  u.dialogue.lines = u.dialogue.lines.map(([who, d, ar, en]) => ({ who, d, ar, en }));
});

// ---------- dates ----------
const pad = n => String(n).padStart(2, "0");
function dayStr(d = new Date()) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function toDate(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
function addDays(s, n) { const t = toDate(s); t.setDate(t.getDate() + n); return dayStr(t); }
function daysBetween(a, b) { return Math.round((toDate(b) - toDate(a)) / 864e5); }

// ---------- state ----------
// cards[id] = { seen, L: memory, S: memory }   L = understand it by ear, S = say it from English
// memory    = { s, d, due, last, n, miss }
const DEFAULTS = { v: 2, cards: {}, days: {}, pat: {}, ear: {}, dlg: {}, sprint: {}, check: {}, talks: [], session: null,
  settings: { minutes: 20, showAr: true, claudeUrl: "", theme: "auto", mic: true, nti: false } };
const RENAMED = { "qahwa": "9ahwa", "qahwa nss nss": "9ahwa nss nss", "nqes shwiya": "n9es shwiya", "qrib": "9rib", "z-zenqa": "z-zen9a" };
const fill = s => ({ ...structuredClone(DEFAULTS), ...s, settings: { ...DEFAULTS.settings, ...(s.settings || {}) } });

// Version 1 had one card per word with an SM-2 interval. Its interval becomes the listening
// stability; speaking starts fresh, because v1 mostly tested Darija -> English.
function fromV1(old) {
  const s = fill({ days: old.days || {}, settings: { showAr: old.settings?.showAr !== false, claudeUrl: old.settings?.claudeUrl || "" } });
  for (const [oid, c] of Object.entries(old.cards || {})) {
    let id = oid.slice(oid.indexOf(":") + 1); id = RENAMED[id] || id;
    if (!BY_ID[id] || !c.learned) continue;
    const last = c.last || c.learned;
    s.cards[id] = { seen: c.learned, L: { s: Math.max(1, c.ivl || 1), d: Math.min(9, Math.max(2, 5 + (2.5 - (c.ease || 2.5)) * 4)), due: c.due || dayStr(), last, n: c.reps || 1, miss: c.lapses || 0 } };
  }
  return s;
}
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return fill(s); } catch (e) {}
  try { const o = JSON.parse(localStorage.getItem(OLD_KEY)); if (o) return fromV1(o); } catch (e) {}
  return fill({});
}
let S = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

function today() { const t = dayStr(); return S.days[t] ||= { sec: 0, rev: 0, ok: 0, fresh: 0 }; }
function addTime(sec) { const d = today(); d.sec = (d.sec || 0) + Math.min(90, Math.max(0, sec)); }

// ---------- learning model ----------
const card = id => S.cards[id];
const mem = (id, skill) => S.cards[id]?.[skill];
// Grade a recall. `first` is false for repeats inside the same session, which don't count in the statistics.
function gradeItem(id, skill, g, first = true) {
  const t = dayStr(), c = S.cards[id] ||= { seen: t }, m = c[skill];
  const n = FSRS.next(m || null, g, m ? daysBetween(m.last, t) : 0);
  let ivl = g === 1 ? 1 : FSRS.interval(n.s);
  if (ivl >= 5) ivl = Math.round(ivl * (0.95 + Math.random() * 0.1));   // spread, so days don't pile up
  c[skill] = { s: +n.s.toFixed(3), d: +n.d.toFixed(3), due: addDays(t, ivl), last: t, n: (m?.n || 0) + 1, miss: (m?.miss || 0) + (g === 1 ? 1 : 0) };
  if (first && m) { const d = today(); d.rev = (d.rev || 0) + 1; if (g > 1) d.ok = (d.ok || 0) + 1; }
  save();
}
function previewDays(id, skill, g) { const m = mem(id, skill); return g === 1 ? 1 : FSRS.interval(FSRS.next(m || null, g, m ? daysBetween(m.last, dayStr()) : 0).s); }
const learned = () => ITEMS.filter(w => card(w.id));
const STRONG = 7;   // days of stability before we call something solid
const canSay = () => ITEMS.filter(w => (mem(w.id, "S")?.s || 0) >= STRONG);
const canHear = () => ITEMS.filter(w => (mem(w.id, "L")?.s || 0) >= STRONG);
function level(id) {
  const c = card(id); if (!c) return "new";
  const s = Math.min(c.L?.s || 0, c.S?.s || 0);
  return s >= 21 ? "strong" : s >= STRONG ? "solid" : "learning";
}
// Everything due today, most forgotten first; one skill per item per day so one answer doesn't give away the other.
function dueList(day = dayStr()) {
  const out = [];
  for (const w of ITEMS) {
    const c = card(w.id); if (!c) continue;
    if (c.L?.last === day || c.S?.last === day) continue;
    if (!c.L) { out.push({ id: w.id, skill: "L", r: 0 }); continue; }   // met, but the session stopped before the first recall
    const opts = ["S", "L"].filter(k => c[k] && c[k].due <= day).map(k => ({ id: w.id, skill: k, r: FSRS.recall(Math.max(0, daysBetween(c[k].last, day)), c[k].s) }));
    if (opts.length) out.push(opts.sort((a, b) => a.r - b.r)[0]);
  }
  return out.sort((a, b) => a.r - b.r);
}
// Items understood but never practised aloud (mostly words brought over from version 1).
const unsaid = () => ITEMS.filter(w => card(w.id)?.L && !card(w.id).S);
const nextNew = n => ITEMS.filter(w => !card(w.id)).slice(0, n);
function currentUnit() { const w = ITEMS.find(w => !card(w.id)); return w ? UNIT[w.unit] : UNITS[UNITS.length - 1]; }
const unitSeen = u => u.items.filter(w => card(w.id)).length;
const weakest = n => learned().filter(w => (mem(w.id, "L")?.miss || 0) + (mem(w.id, "S")?.miss || 0) > 0)
  .sort((a, b) => score(b) - score(a)).slice(0, n);
const score = w => { const c = card(w.id); return ((c.L?.miss || 0) + (c.S?.miss || 0)) / (1 + Math.min(c.L?.s || 0, c.S?.s || 0)); };

// ---------- streak ----------
// A day counts with 5 minutes of study, or 20 cards back in version 1.
const dayMet = s => { const d = S.days[s]; return !!d && (d.done || (d.sec || 0) >= 300 || (d.reviews || 0) >= 20); };
function streak() { let n = 0, t = dayStr(); if (!dayMet(t)) t = addDays(t, -1); while (dayMet(t)) { n++; t = addDays(t, -1); } return n; }
function retention(days = 30) {
  let rev = 0, ok = 0; const from = addDays(dayStr(), -days);
  for (const [k, d] of Object.entries(S.days)) if (k >= from) { rev += d.rev || 0; ok += d.ok || 0; }
  return rev >= 10 ? { pct: Math.round(ok / rev * 100), rev } : null;
}

// ---------- helpers ----------
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const pick = a => a[Math.floor(Math.random() * a.length)];
