/* Darija learning app – v1. All data stays on this device (localStorage). */
"use strict";
const APP_VERSION = "1.4.0";
const KEY = "darija.v1";

// ---------- words ----------
const WORDS = [];
PACKS.forEach(p => p.words.forEach(w => { w.id = p.id + ":" + w.d; w.pack = p.id; WORDS.push(w); }));
const BY_ID = Object.fromEntries(WORDS.map(w => [w.id, w]));

// ---------- state ----------
const DEFAULTS = { cards: {}, days: {}, game: { coins: 0, served: 0, best: {} }, settings: { goal: 20, newPerDay: 10, dir: "d2e", showAr: true, claudeUrl: "" }, selPacks: [] };
let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return { ...DEFAULTS, ...s, settings: { ...DEFAULTS.settings, ...s.settings } }; } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAULTS));
}
// words whose spelling changed in v1.1 (keep their progress)
const RENAMED = { "food:qahwa": "food:9ahwa", "food:qahwa nss nss": "food:9ahwa nss nss", "souk:nqes shwiya": "souk:n9es shwiya", "taxi:qrib": "taxi:9rib" };
for (const [a, b] of Object.entries(RENAMED)) if (S.cards[a] && !S.cards[b]) { S.cards[b] = S.cards[a]; delete S.cards[a]; }
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

// ---------- dates ----------
function dayStr(d = new Date()) { const z = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); }
function addDays(str, n) { const [y, m, d] = str.split("-").map(Number); const t = new Date(y, m - 1, d); t.setDate(t.getDate() + n); return dayStr(t); }
function prettyDay(str) {
  const t = dayStr(); if (str === t) return "Today"; if (str === addDays(t, -1)) return "Yesterday";
  const [y, m, d] = str.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}
function today() { const t = dayStr(); if (!S.days[t]) S.days[t] = { reviews: 0, newSeen: 0 }; return S.days[t]; }
function addActivity(isNew) { const d = today(); d.reviews++; if (isNew) d.newSeen++; save(); updateStreak(); }

// ---------- streak ----------
function dayMet(str) { const d = S.days[str]; return d && d.reviews >= S.settings.goal; }
function streak() {
  let n = 0, t = dayStr();
  if (!dayMet(t)) t = addDays(t, -1);           // today not done yet doesn't break the streak
  while (dayMet(t)) { n++; t = addDays(t, -1); }
  return n;
}
function bestStreak() {
  const keys = Object.keys(S.days).filter(dayMet).sort(); let best = 0, cur = 0, prev = null;
  for (const k of keys) { cur = prev && addDays(prev, 1) === k ? cur + 1 : 1; best = Math.max(best, cur); prev = k; }
  return best;
}
function updateStreak() { document.getElementById("streakBadge").textContent = "🔥 " + streak(); }

// ---------- spaced repetition (simplified SM-2) ----------
// grade: 0 again, 1 hard, 2 good, 3 easy
function grade(id, g) {
  const t = dayStr();
  let c = S.cards[id];
  const isNew = !c;
  if (!c) c = S.cards[id] = { reps: 0, ivl: 0, ease: 2.5, due: t, lapses: 0, seen: t };
  if (g === 0) { c.lapses++; c.ease = Math.max(1.3, c.ease - 0.2); c.ivl = 0; c.reps = 0; c.due = t; }
  else {
    if (c.reps === 0) c.ivl = [0, 1, 1, 3][g];
    else if (c.reps === 1) c.ivl = [0, 2, 3, 6][g];
    else c.ivl = Math.round(c.ivl * [0, 1.2, c.ease, c.ease * 1.3][g]);
    c.ivl = Math.max(1, c.ivl);
    if (g === 1) c.ease = Math.max(1.3, c.ease - 0.15);
    if (g === 3) c.ease += 0.15;
    c.reps++; c.due = addDays(t, c.ivl);
    if (!c.learned) c.learned = t;
  }
  c.last = t;
  save(); addActivity(isNew);
}
function strength(c) { if (!c || !c.learned) return "new"; if (c.ivl >= 21) return "known"; if (c.ivl >= 4) return "good"; return "learning"; }

// ---------- helpers ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 2600); }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function learnedWords() { return WORDS.filter(w => S.cards[w.id] && S.cards[w.id].learned); }
function dueCount() { const t = dayStr(); return Object.entries(S.cards).filter(([id, c]) => BY_ID[id] && c.due <= t).length; }

// ---------- speech ----------
// Recorded clips (audio/clips.js, AUDIO = { wordId: "audio/file.mp3" }) play first.
// Words without a clip fall back to the device's built-in Arabic voice, which is only approximate for Darija.
const CLIPS = (typeof AUDIO === "object" && AUDIO) || {};
let arVoice = null;
function pickVoice() {
  const vs = speechSynthesis ? speechSynthesis.getVoices() : [];
  arVoice = vs.find(v => /^ar[-_]MA/i.test(v.lang)) || vs.find(v => /^ar/i.test(v.lang)) || null;
}
if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
const hasClips = () => Object.keys(CLIPS).length > 0;
function canSpeak() { return !!arVoice || hasClips(); }
let player = null;
function speak(w, quiet) {
  if (!w) return;
  if (player) { player.pause(); player = null; }
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  if (CLIPS[w.id]) {
    player = new Audio(CLIPS[w.id]);
    player.play().catch(() => robotSpeak(w, quiet));
    return;
  }
  robotSpeak(w, quiet);
}
function robotSpeak(w, quiet) {
  if (!arVoice) { if (!quiet) toast("No recording for this word yet"); return; }
  const u = new SpeechSynthesisUtterance(w.ar.replace(/[؟?…\.]/g, ""));
  u.voice = arVoice; u.lang = arVoice.lang; u.rate = 0.8; speechSynthesis.speak(u);
}
const speakBtn = id => canSpeak() ? `<button class="icon-btn" data-speak="${esc(id)}" title="Listen">🔊</button>` : "";

// ---------- Ask Claude ----------
function askClaude(text) {
  const go = () => window.open(S.settings.claudeUrl || "https://claude.ai/new", "_blank");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => { toast("Question copied. Paste it into Claude."); setTimeout(go, 700); }, () => { prompt("Copy this and paste it into Claude:", text); go(); });
  } else { prompt("Copy this and paste it into Claude:", text); go(); }
}
function wordQuestion(w) {
  return `Darija word: "${w.d}" (${w.ar}) = ${w.en}.${w.n ? " Note: " + w.n : ""}\n` +
    `Please explain how to pronounce it, when Moroccans use it, and give 3 short everyday example sentences in Latin-script Darija with English translations.` +
    (w.u ? " This entry is marked as uncertain in my app, so please check it is correct Darija." : "");
}
const askBtn = id => `<button class="btn alt small" data-ask="${esc(id)}">💬 Ask Claude</button>`;

// ---------- word of the day ----------
function wordOfDay() {
  const t = dayStr(); let h = 0; for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return WORDS[h % WORDS.length];
}

// ---------- views ----------
let tab = "today";
function show(t) {
  tab = t;
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === t));
  window.scrollTo(0, 0);
  if (typeof stopGameTimers === "function") stopGameTimers();
  ({ today: vToday, study: vStudy, practice: vPractice, games: () => vTown(), words: vWords, more: vMore })[t]();
}
$("#tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) show(b.dataset.tab); });

// global buttons
document.addEventListener("click", e => {
  const s = e.target.closest("[data-speak]"); if (s) { speak(BY_ID[s.dataset.speak]); return; }
  const a = e.target.closest("[data-ask]"); if (a) { askClaude(wordQuestion(BY_ID[a.dataset.ask])); return; }
});

// Which special sounds does a word contain? (3, 7, 9, 2, kh, gh, sh)
function soundsIn(d) {
  const found = [], t = d.toLowerCase();
  for (const s of SOUNDS) { if (s.sym === "h") continue; if (t.includes(s.sym) && !found.includes(s)) found.push(s); }
  return found;
}
function soundChips(w) {
  const f = soundsIn(w.d); if (!f.length) return "";
  return `<div class="chips">${f.map(s => `<span class="chip"><b>${esc(s.sym)}</b> <span class="arc">${s.ar}</span> ${esc(s.short)}</span>`).join("")}</div>`;
}
function wordBlock(w, opts = {}) {
  return `<div class="big">${esc(w.d)} ${speakBtn(w.id)}</div>` +
    (S.settings.showAr ? `<div class="ar">${esc(w.ar)}</div>` : "") +
    soundChips(w) +
    (opts.hideEn ? "" : `<div class="en">${esc(w.en)}</div>`) +
    (w.n && !opts.hideEn ? `<div class="note">${esc(w.n)}</div>` : "") +
    (w.u && !opts.hideEn ? `<div class="warn">⚠️ Double-check this one</div>` : "");
}

function vToday() {
  const d = today(), g = S.settings.goal, pct = Math.min(100, Math.round(d.reviews / g * 100)), w = wordOfDay();
  $("#view").innerHTML = `
  <div class="card">
    <h2>Daily goal</h2>
    <div class="row" style="justify-content:space-between"><b>${d.reviews} / ${g} cards</b><span class="muted">${pct >= 100 ? "Done for today ✅" : "Keep going"}</span></div>
    <div class="meter" style="margin-top:8px"><i style="width:${pct}%"></i></div>
    <div class="row" style="margin-top:14px">
      <button class="btn" id="goStudy">Study now${dueCount() ? ` · ${dueCount()} due` : ""}</button>
      <button class="btn alt" id="goPractice">Quick quiz</button>
    </div>
  </div>
  <div class="card">
    <h2>Word of the day</h2>
    ${wordBlock(w)}
    <div class="row" style="margin-top:12px">${askBtn(w.id)}</div>
  </div>
  <div class="card">
    <div class="stats">
      <div><b>${streak()}</b><span>day streak</span></div>
      <div><b>${learnedWords().length}</b><span>words learned</span></div>
      <div><b>${WORDS.length}</b><span>words in app</span></div>
    </div>
  </div>`;
  $("#goStudy").onclick = () => show("study");
  $("#goPractice").onclick = () => show("practice");
}

// ---- Study (flashcards) ----
let session = null;
function buildQueue(packs, extraNew = 0) {
  const t = dayStr(), inPack = w => !packs.length || packs.includes(w.pack);
  const due = shuffle(WORDS.filter(w => inPack(w) && S.cards[w.id] && S.cards[w.id].due <= t));
  const newLeft = Math.max(0, S.settings.newPerDay - today().newSeen) + extraNew;
  const fresh = WORDS.filter(w => inPack(w) && !S.cards[w.id]).slice(0, newLeft);
  return [...due, ...fresh].map(w => w.id);
}
function vStudy() {
  if (session && session.queue.length) return renderCard();
  const sel = S.selPacks || [];
  const packHtml = PACKS.map(p => {
    const learned = p.words.filter(w => S.cards[p.id + ":" + w.d]?.learned).length;
    return `<button class="pack ${sel.includes(p.id) ? "on" : ""}" data-pack="${p.id}"><div class="ico">${p.icon}</div>${esc(p.name)}<small>${learned}/${p.words.length} learned</small></button>`;
  }).join("");
  const q = buildQueue(sel);
  $("#view").innerHTML = `
  <div class="card">
    <h2>Flashcards</h2>
    <p class="muted" style="margin-top:0">Pick themes (or none for all). New words: up to ${S.settings.newPerDay} a day, plus anything due for review.</p>
    <div class="packs">${packHtml}</div>
    <div class="row" style="margin-top:14px">
      <button class="btn" id="start" ${q.length ? "" : "disabled"}>Start · ${q.length} cards</button>
      <button class="btn alt" id="more">+10 new words</button>
    </div>
  </div>`;
  document.querySelectorAll("[data-pack]").forEach(b => b.onclick = () => {
    const id = b.dataset.pack; S.selPacks = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]; save(); vStudy();
  });
  $("#start").onclick = () => { session = { queue: q, done: 0, flipped: false }; renderCard(); };
  $("#more").onclick = () => {
    const q2 = buildQueue(sel, 10);
    if (!q2.length) return toast("No new words left in these themes 🎉");
    session = { queue: q2, done: 0, flipped: false }; renderCard();
  };
}
function renderCard() {
  if (!session.queue.length) {
    session = null;
    $("#view").innerHTML = `<div class="card center"><div class="big">🎉</div><p>Session finished. Today: <b>${today().reviews}</b> cards.</p>
      <button class="btn" id="back">Back</button></div>`;
    $("#back").onclick = () => show("today"); return;
  }
  const w = BY_ID[session.queue[0]], c = S.cards[w.id];
  let dir = S.settings.dir; if (dir === "mix") dir = Math.random() < 0.5 ? "d2e" : "e2d";
  if (!session.flipped) session.dir = dir; dir = session.dir;
  const front = dir === "d2e" ? wordBlock(w, { hideEn: true }) : `<div class="en" style="font-size:26px;font-weight:700">${esc(w.en)}</div>`;
  $("#view").innerHTML = `
  <div class="row muted" style="justify-content:space-between;margin-bottom:8px"><span>${session.done} done · ${session.queue.length} left</span>
    <span>${c ? (c.learned ? "review" : "learning") : "🆕 new"}</span></div>
  <div class="card flash">
    ${session.flipped ? wordBlock(w) : front}
  </div>
  ${session.flipped ? `
    <div class="grades">
      <button class="g0" data-g="0">Again<small>forgot</small></button>
      <button class="g1" data-g="1">Hard<small>barely</small></button>
      <button class="g2" data-g="2">Good<small>got it</small></button>
      <button class="g3" data-g="3">Easy<small>too easy</small></button>
    </div>
    <div class="row" style="margin-top:12px;justify-content:center">${askBtn(w.id)}<button class="btn alt small" id="quit">Stop</button></div>`
    : `<button class="btn block" id="flip">Show answer</button>
       <div class="row" style="margin-top:12px;justify-content:center"><button class="btn alt small" id="quit">Stop</button></div>`}`;
  if (!session.flipped) { $("#flip").onclick = () => { session.flipped = true; renderCard(); speak(w, true); }; if (dir === "d2e" && canSpeak()) speak(w); }
  else document.querySelectorAll("[data-g]").forEach(b => b.onclick = () => {
    const g = +b.dataset.g; grade(w.id, g); session.queue.shift(); session.done++;
    if (g === 0) session.queue.splice(Math.min(3, session.queue.length), 0, w.id);  // see it again soon
    session.flipped = false; renderCard();
  });
  $("#quit").onclick = () => { session = null; show("today"); };
}

// ---- Practice (quizzes + sounds) ----
let quiz = null;
function vPractice() {
  $("#view").innerHTML = `
  <div class="card">
    <h2>Practice</h2>
    <div class="opts">
      <button class="opt" id="qMeaning">📖 <b>Meaning quiz</b><br><small class="muted">See a Darija word, pick the meaning</small></button>
      <button class="opt" id="qReverse">🔁 <b>Say it in Darija</b><br><small class="muted">See the English, pick the Darija</small></button>
      <button class="opt" id="qListen">🎧 <b>Listen and choose</b><br><small class="muted">${canSpeak() ? "Hear the word, pick what it means" : "Needs an Arabic voice on this device (see below)"}</small></button>
      <button class="opt" id="qBuild">🧱 <b>Word builder</b><br><small class="muted">Build the Darija word from letter tiles</small></button>
      <button class="opt" id="qSounds">🗣️ <b>Hard sounds drill</b><br><small class="muted">3, 7, 9, kh, gh... what they mean and how to say them</small></button>
    </div>
    ${hasClips() ? `<p class="note">Words play recorded Darija clips (${Object.keys(CLIPS).length} of ${WORDS.length} words)${arVoice ? "; the rest use this device's voice" : ""}.</p>`
      : canSpeak() ? `<p class="note">Voice: ${esc(arVoice.name)}. ${/MA/i.test(arVoice.lang) ? "A Moroccan voice 👍" : "A standard-Arabic voice, so it is only close to real Darija. On the PC, the Edge browser has real Moroccan voices."}</p>`
      : `<p class="note">To enable listening: on iPhone, Settings › Accessibility › Spoken Content › Voices › Arabic. On the PC, use the app in Microsoft Edge, which has Moroccan voices built in.</p>`}
  </div>`;
  $("#qMeaning").onclick = () => startQuiz("meaning");
  $("#qReverse").onclick = () => startQuiz("reverse");
  $("#qListen").onclick = () => canSpeak() ? startQuiz("listen") : toast("No Arabic voice found on this device");
  $("#qSounds").onclick = vSounds;
  $("#qBuild").onclick = startBuilder;
}
function startQuiz(mode) {
  const pool = learnedWords();
  if (pool.length < 4) { toast("Study at least 4 words in Flashcards first, then the quiz uses only those"); return; }
  // Without a device voice, the listening quiz can only ask words that have a recorded clip.
  const items = mode === "listen" && !arVoice ? pool.filter(w => CLIPS[w.id]) : pool;
  if (!items.length) { toast("None of your studied words has a recording yet"); return; }
  quiz = { mode, items: shuffle(items).slice(0, 10), i: 0, score: 0, answered: false };
  renderQuiz();
}
// Wrong answers that look like the right one: words you studied, same theme first, similar length.
function distractors(w) {
  const ok = x => x.id !== w.id && x.en !== w.en && x.d !== w.d;
  const studied = learnedWords().filter(ok), samePack = studied.filter(x => x.pack === w.pack);
  const close = a => a.sort((x, y) => Math.abs(x.d.length - w.d.length) - Math.abs(y.d.length - w.d.length) + (Math.random() - 0.5) * 3);
  let pick = close(shuffle(samePack)).slice(0, 3);
  if (pick.length < 3) pick = pick.concat(close(shuffle(studied.filter(x => !pick.includes(x)))).slice(0, 3 - pick.length));
  if (pick.length < 3) pick = pick.concat(shuffle(WORDS.filter(x => ok(x) && x.pack === w.pack && !pick.includes(x))).slice(0, 3 - pick.length));
  return pick;
}
function renderQuiz() {
  const q = quiz;
  if (q.i >= q.items.length) {
    $("#view").innerHTML = `<div class="card center"><div class="big">${q.score}/${q.items.length}</div><p>${q.score >= 8 ? "Excellent! 🎉" : q.score >= 5 ? "Nice work 👍" : "Keep practising 💪"}</p>
      <div class="row" style="justify-content:center"><button class="btn" id="again">Again</button><button class="btn alt" id="back">Back</button></div></div>`;
    $("#again").onclick = () => startQuiz(q.mode); $("#back").onclick = () => show("practice"); return;
  }
  const w = q.items[q.i];
  if (!q.opts) {
    q.opts = shuffle([w, ...distractors(w)]);
  }
  const label = x => q.mode === "reverse" ? x.d : x.en;
  const prompt = q.mode === "meaning" ? wordBlock(w, { hideEn: true })
    : q.mode === "reverse" ? `<div class="en" style="font-size:24px;font-weight:700">${esc(w.en)}</div>`
    : `<div class="center"><button class="btn terra" data-speak="${esc(w.id)}" style="font-size:22px">🔊 Play again</button></div>`;
  $("#view").innerHTML = `
  <div class="row muted" style="justify-content:space-between;margin-bottom:8px"><span>Question ${q.i + 1}/${q.items.length}</span><span>Score ${q.score}</span></div>
  ${q.answered ? (q.opts[q.pick].id === w.id ? `<div class="verdict good">✅ Correct!</div>` : `<div class="verdict bad">❌ Not quite. The answer is: <b>${esc(label(w))}</b></div>`) : ""}
  <div class="card flash">${prompt}${q.answered ? `<hr><div class="big" style="font-size:22px">${esc(w.d)} ${speakBtn(w.id)}</div>${soundChips(w)}<div class="en">${esc(w.en)}</div>${w.n ? `<div class="note">${esc(w.n)}</div>` : ""}<div class="row" style="justify-content:center;margin-top:10px">${askBtn(w.id)}</div>` : ""}</div>
  <div class="opts">${q.opts.map((o, k) => `<div class="optrow"><button class="opt ${q.answered ? (o.id === w.id ? "right" : (k === q.pick ? "wrong" : "")) : ""}" data-k="${k}">${q.answered && o.id === w.id ? "✅ " : q.answered && k === q.pick ? "❌ " : ""}${esc(label(o))}${q.answered && q.mode !== "reverse" ? `<small class="muted"> · ${esc(o.d)}</small>` : ""}</button>${(q.mode === "reverse" || q.answered) && canSpeak() ? `<button class="icon-btn" data-speak="${esc(o.id)}" title="Listen">🔊</button>` : ""}</div>`).join("")}</div>
  ${q.mode === "reverse" && !q.answered && canSpeak() ? `<p class="note center">Tap 🔊 to hear a choice before you answer.</p>` : ""}
  <div class="row" style="margin-top:12px;justify-content:center">${q.answered ? `<button class="btn" id="next">Next</button>` : ""}<button class="btn alt small" id="quit">Stop</button></div>`;
  if (q.mode === "listen" && !q.answered) speak(w);
  if (!q.answered) document.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
    q.pick = +b.dataset.k; q.answered = true; if (q.opts[q.pick].id === w.id) q.score++;
    addActivity(false); renderQuiz(); speak(w, true);
  });
  else { document.querySelectorAll("[data-k]").forEach(b => b.onclick = () => speak(q.opts[+b.dataset.k], true)); }
  if (q.answered) $("#next").onclick = () => { q.i++; q.answered = false; q.opts = null; renderQuiz(); };
  $("#quit").onclick = () => show("practice");
}
// ---- Word builder ----
let build = null;
function tilesFor(d) {
  // phrases: one tile per word; single words: letters, keeping kh / gh / sh together
  d = d.replace(/[?!.,…؟]/g, "").trim();
  if (/\s/.test(d)) return d.split(/\s+/);
  return d.match(/kh|gh|sh|./g);
}
function startBuilder() {
  const pool = learnedWords();
  if (pool.length < 4) { toast("Study at least 4 words in Flashcards first"); return; }
  build = { items: shuffle(pool).slice(0, 8), i: 0, score: 0 };
  newBuild(); renderBuild();
}
function newBuild() {
  const w = build.items[build.i], t = tilesFor(w.d);
  let extra = [];
  if (t.length > 1 && !/\s/.test(w.d.trim())) extra = shuffle("abdfiklmnorstuwyz3779".split("")).slice(0, 2);
  else if (t.length > 1) extra = shuffle(WORDS.flatMap(x => tilesFor(x.d)).filter(x => !t.includes(x) && x.length > 1)).slice(0, 2);
  build.tiles = shuffle([...t, ...extra].map((x, k) => ({ x, k })));
  build.placed = []; build.done = false; build.target = t;
}
function renderBuild() {
  const b = build;
  if (b.i >= b.items.length) {
    $("#view").innerHTML = `<div class="card center"><div class="big">${b.score}/${b.items.length}</div><p>${b.score >= 6 ? "Great builder! 🧱🎉" : "Keep practising 💪"}</p>
      <div class="row" style="justify-content:center"><button class="btn" id="again">Again</button><button class="btn alt" id="back">Back</button></div></div>`;
    $("#again").onclick = startBuilder; $("#back").onclick = () => show("practice"); return;
  }
  const w = b.items[b.i], phrase = /\s/.test(w.d.trim());
  const built = b.placed.map(k => b.tiles.find(t => t.k === k).x).join(phrase ? " " : "");
  const correct = b.done && built === b.target.join(phrase ? " " : "");
  $("#view").innerHTML = `
  <div class="row muted" style="justify-content:space-between;margin-bottom:8px"><span>Word ${b.i + 1}/${b.items.length}</span><span>Score ${b.score}</span></div>
  ${b.done ? (correct ? `<div class="verdict good">✅ Correct!</div>` : `<div class="verdict bad">❌ Not quite. It's: <b>${esc(w.d)}</b></div>`) : ""}
  <div class="card flash">
    <div class="muted">Build the Darija for</div>
    <div class="en" style="font-size:24px;font-weight:700">${esc(w.en)} ${speakBtn(w.id)}</div>
    <div class="slot">${b.placed.length ? b.placed.map(k => `<button class="tile on" data-un="${k}">${esc(b.tiles.find(t => t.k === k).x)}</button>`).join("") : `<span class="muted">tap the tiles below</span>`}</div>
    ${b.done ? soundChips(w) + (S.settings.showAr ? `<div class="ar">${esc(w.ar)}</div>` : "") : ""}
  </div>
  <div class="tiles">${b.tiles.filter(t => !b.placed.includes(t.k)).map(t => `<button class="tile" data-t="${t.k}">${esc(t.x)}</button>`).join("")}</div>
  <div class="row" style="margin-top:14px;justify-content:center">
    ${b.done ? `<button class="btn" id="next">Next</button>` : `<button class="btn" id="check" ${b.placed.length ? "" : "disabled"}>Check</button><button class="btn alt small" id="hint">Hint</button>`}
    <button class="btn alt small" id="quit">Stop</button></div>`;
  if (!b.done) {
    document.querySelectorAll("[data-t]").forEach(x => x.onclick = () => { b.placed.push(+x.dataset.t); renderBuild(); });
    document.querySelectorAll("[data-un]").forEach(x => x.onclick = () => { b.placed = b.placed.filter(k => k !== +x.dataset.un); renderBuild(); });
    $("#check").onclick = () => { b.done = true; const ok = b.placed.map(k => b.tiles.find(t => t.k === k).x).join(phrase ? " " : "") === b.target.join(phrase ? " " : ""); if (ok) b.score++; addActivity(false); renderBuild(); speak(w, true); };
    $("#hint").onclick = () => { // place the next correct tile
      const need = b.target[b.placed.length]; if (need == null) return;
      const ok = b.placed.every((k, n) => b.tiles.find(t => t.k === k).x === b.target[n]);
      if (!ok) { b.placed = []; toast("Started again from the first tile"); }
      const t = b.tiles.find(t => t.x === b.target[b.placed.length] && !b.placed.includes(t.k)); if (t) b.placed.push(t.k); renderBuild();
    };
  } else $("#next").onclick = () => { b.i++; if (b.i < b.items.length) newBuild(); renderBuild(); };
  $("#quit").onclick = () => show("practice");
}

function vSounds() {
  $("#view").innerHTML = `
  <div class="card">
    <h2>The hard sounds</h2>
    <p class="muted" style="margin-top:0">Darija in Latin letters uses numbers for sounds English doesn't have. Tap an example to hear it (if a voice is available).</p>
    ${SOUNDS.map(s => `<div class="sound"><div class="sym">${esc(s.sym)}<div class="ar" style="font-size:20px">${s.ar}</div></div>
      <div><b>${esc(s.name)}</b>${s.n ? ` <span class="muted">(${esc(s.n)})</span>` : ""}<div>${esc(s.how)}</div>
      <div class="row" style="margin-top:6px">${s.ex.map(e => { const w = WORDS.find(x => x.d === e); return w ? `<button class="btn alt small" data-speak="${esc(w.id)}">${esc(e)}</button>` : `<span class="muted">${esc(e)}</span>`; }).join("")}</div></div></div><hr>`).join("")}
    <button class="btn block" id="sq">Test me on the sounds</button>
    <button class="btn alt block" style="margin-top:8px" id="back">Back</button>
  </div>`;
  $("#back").onclick = () => show("practice");
  $("#sq").onclick = soundQuiz;
}
function soundQuiz() {
  // Which symbol does this Arabic letter / description match?
  const items = shuffle(SOUNDS).map(s => ({ s, opts: shuffle([s, ...shuffle(SOUNDS.filter(x => x !== s)).slice(0, 3)]) }));
  let i = 0, score = 0;
  const render = (picked) => {
    if (i >= items.length) {
      $("#view").innerHTML = `<div class="card center"><div class="big">${score}/${items.length}</div><button class="btn" id="b">Back to sounds</button></div>`;
      $("#b").onclick = vSounds; return;
    }
    const it = items[i];
    $("#view").innerHTML = `<div class="card flash"><div class="muted">Which Latin symbol is this letter?</div><div class="ar" style="font-size:56px;color:var(--ink)">${it.s.ar}</div>
      ${picked != null ? `<div class="note">${esc(it.s.name)}: ${esc(it.s.how)}</div>` : ""}</div>
      <div class="opts">${it.opts.map((o, k) => `<button class="opt ${picked != null ? (o === it.s ? "right" : (k === picked ? "wrong" : "")) : ""}" data-k="${k}">${esc(o.sym)}</button>`).join("")}</div>
      <div class="row" style="margin-top:12px;justify-content:center">${picked != null ? `<button class="btn" id="n">Next</button>` : ""}<button class="btn alt small" id="q">Stop</button></div>`;
    if (picked == null) document.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { const k = +b.dataset.k; if (it.opts[k] === it.s) score++; render(k); });
    else $("#n").onclick = () => { i++; render(null); };
    $("#q").onclick = vSounds;
  };
  render(null);
}

// ---- My words (day by day) ----
let hideMode = "none", search = "";
function vWords() {
  const lw = learnedWords().filter(w => !search || (w.d + " " + w.en).toLowerCase().includes(search.toLowerCase()));
  const groups = {};
  lw.forEach(w => (groups[S.cards[w.id].learned] ||= []).push(w));
  const days = Object.keys(groups).sort().reverse();
  $("#view").innerHTML = `
  <div class="card">
    <h2>Words I learned</h2>
    <div class="seg">
      <button data-h="none" class="${hideMode === "none" ? "on" : ""}">Show all</button>
      <button data-h="en" class="${hideMode === "en" ? "on" : ""}">Hide English</button>
      <button data-h="d" class="${hideMode === "d" ? "on" : ""}">Hide Darija</button>
    </div>
    <input type="search" id="q" placeholder="Search..." value="${esc(search)}">
    <p class="note">${hideMode === "none" ? "Use the hide buttons to test yourself. Tap a row to reveal it." : "Tap a row to reveal the answer."}</p>
    <div class="list">${days.length ? days.map(d => `<div class="day">${prettyDay(d)} · ${groups[d].length}</div>` +
      groups[d].map(w => `<div class="item" data-rev><span class="d ${hideMode === "d" ? "hide" : ""}">${esc(w.d)}</span><span class="m ${hideMode === "en" ? "hide" : ""}">${esc(w.en)}</span></div>`).join("")).join("")
      : `<p class="muted">No words yet. Study some flashcards and the words you get right will show up here, grouped by day.</p>`}</div>
  </div>`;
  document.querySelectorAll("[data-h]").forEach(b => b.onclick = () => { hideMode = b.dataset.h; vWords(); });
  document.querySelectorAll("[data-rev]").forEach(r => r.onclick = () => r.querySelectorAll(".hide").forEach(x => x.classList.remove("hide")));
  const q = $("#q"); q.oninput = () => { search = q.value; const pos = q.selectionStart; vWords(); const n = $("#q"); n.focus(); n.setSelectionRange(pos, pos); };
}

// ---- Progress + settings ----
function exportText() {
  const lw = learnedWords(); const groups = {};
  lw.forEach(w => (groups[S.cards[w.id].learned] ||= []).push(w));
  let out = `# My Darija words\nExported ${dayStr()} · ${lw.length} words learned · streak ${streak()} days\n` +
    `Format: Darija (Arabic script) = English [strength]\n`;
  Object.keys(groups).sort().forEach(d => {
    out += `\n## Learned ${d}\n`;
    groups[d].forEach(w => out += `- ${w.d} (${w.ar}) = ${w.en} [${strength(S.cards[w.id])}]${w.u ? " (marked uncertain)" : ""}\n`);
  });
  const weak = lw.filter(w => S.cards[w.id].lapses >= 2);
  if (weak.length) out += `\n## Words I keep forgetting\n` + weak.map(w => `- ${w.d} = ${w.en} (forgot ${S.cards[w.id].lapses} times)`).join("\n") + "\n";
  return out;
}
async function shareOrDownload(text, filename, mime) {
  const file = new File([text], filename, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function vMore() {
  const t = dayStr(), last = [...Array(14)].map((_, i) => addDays(t, i - 13));
  const max = Math.max(S.settings.goal, ...last.map(d => S.days[d]?.reviews || 0));
  const st = S.settings;
  const counts = { new: 0, learning: 0, good: 0, known: 0 }; WORDS.forEach(w => counts[strength(S.cards[w.id])]++);
  $("#view").innerHTML = `
  <div class="card">
    <h2>Progress</h2>
    <div class="stats">
      <div><b>${streak()}</b><span>day streak</span></div>
      <div><b>${bestStreak()}</b><span>best streak</span></div>
      <div><b>${dueCount()}</b><span>due today</span></div>
      <div><b>${counts.learning}</b><span>learning</span></div>
      <div><b>${counts.good}</b><span>getting there</span></div>
      <div><b>${counts.known}</b><span>known well</span></div>
    </div>
    <hr><b>Last 14 days</b> <span class="muted">(green = goal reached)</span>
    <div class="bars">${last.map(d => { const r = S.days[d]?.reviews || 0; return `<div class="${r >= st.goal ? "met" : ""}" style="height:${Math.round(r / max * 100)}%" title="${d}: ${r}"></div>`; }).join("")}</div>
    <div class="barlbl">${last.map(d => `<span>${+d.slice(8)}</span>`).join("")}</div>
    <hr><b>Themes</b>
    ${PACKS.map(p => { const n = p.words.filter(w => S.cards[p.id + ":" + w.d]?.learned).length; return `<div style="margin-top:8px">${p.icon} ${esc(p.name)} <span class="muted">${n}/${p.words.length}</span><div class="meter"><i style="width:${n / p.words.length * 100}%"></i></div></div>`; }).join("")}
  </div>
  <div class="card">
    <h2>My words → Claude</h2>
    <p class="muted" style="margin-top:0">Export your learned words and upload the file to your "Darija Tutor" project in Claude, so it knows what you've studied.</p>
    <div class="row"><button class="btn" id="exp">⬇️ Export my words</button><button class="btn alt" id="cpy">Copy list</button></div>
  </div>
  <div class="card">
    <h2>Settings</h2>
    <label>Daily goal (cards per day)</label><input type="number" id="sGoal" min="5" max="200" value="${st.goal}">
    <label>New words per day</label><input type="number" id="sNew" min="0" max="50" value="${st.newPerDay}">
    <label>Flashcards show first</label>
    <select id="sDir"><option value="d2e">Darija → English</option><option value="e2d">English → Darija</option><option value="mix">Mixed</option></select>
    <label><input type="checkbox" id="sAr" ${st.showAr ? "checked" : ""}> Show Arabic script too</label>
    <label>Link to my Claude project ("Darija Tutor")</label>
    <input type="url" id="sUrl" placeholder="https://claude.ai/project/..." value="${esc(st.claudeUrl)}">
    <p class="note">Open your project on claude.ai, copy the address from the browser, paste it here. Empty = opens a new Claude chat.</p>
    <hr>
    <h2>Backup</h2>
    <p class="muted" style="margin-top:0">Your progress is saved on this device only. Phone and PC each keep their own progress. Make a backup now and then, or move progress from one device to the other.</p>
    <div class="row"><button class="btn alt" id="bk">Save backup file</button><button class="btn alt" id="rs">Restore from file</button><input type="file" id="rsFile" accept=".json,application/json" hidden></div>
    <hr><p class="note">Darija app v${APP_VERSION} · ${WORDS.length} words · entries marked ⚠️ should be double-checked.</p>
  </div>`;
  $("#sDir").value = st.dir;
  const num = (el, k, lo, hi) => el.onchange = () => { st[k] = Math.min(hi, Math.max(lo, +el.value || lo)); save(); updateStreak(); toast("Saved"); };
  num($("#sGoal"), "goal", 5, 200); num($("#sNew"), "newPerDay", 0, 50);
  $("#sDir").onchange = e => { st.dir = e.target.value; save(); toast("Saved"); };
  $("#sAr").onchange = e => { st.showAr = e.target.checked; save(); };
  $("#sUrl").onchange = e => { st.claudeUrl = e.target.value.trim(); save(); toast("Saved"); };
  $("#exp").onclick = () => learnedWords().length ? shareOrDownload(exportText(), `darija-words-${dayStr()}.md`, "text/markdown") : toast("No learned words yet");
  $("#cpy").onclick = () => navigator.clipboard.writeText(exportText()).then(() => toast("Copied"), () => toast("Couldn't copy"));
  $("#bk").onclick = () => shareOrDownload(JSON.stringify(S), `darija-backup-${dayStr()}.json`, "application/json");
  $("#rs").onclick = () => $("#rsFile").click();
  $("#rsFile").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!d.cards || !d.days) throw 0;
      if (!confirm("Replace the progress on this device with the backup?")) return;
      S = { ...DEFAULTS, ...d, settings: { ...DEFAULTS.settings, ...d.settings } }; save(); updateStreak(); toast("Backup restored"); vMore();
    } catch (_) { toast("That file isn't a Darija backup"); }
  };
}

// ---------- start ----------
updateStreak();
show("today");
if ("speechSynthesis" in window) setTimeout(() => { const had = canSpeak(); pickVoice(); if (!had && canSpeak() && tab !== "study") show(tab); }, 800);

// offline + automatic updates
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").then(r => r.update && r.update());
  let reloaded = false; const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloaded || session || quiz && quiz.i < quiz.items.length && tab === "practice") return;
    reloaded = true; location.reload();
  });
}
