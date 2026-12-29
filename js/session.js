// The study runner: one screen, one task at a time. Used by the daily session and by single practices.
// A step is { k: kind, ph: phase, ... }. Kinds: rev, new, chk, rule, drill, build, ear, mc, dlg, sprint.
const PHASES = {
  recall: { name: "Recall", icon: "repeat" }, fresh: { name: "New words", icon: "plus" }, pattern: { name: "Pattern", icon: "grammar" },
  ear: { name: "Ear training", icon: "ear" }, dialogue: { name: "Dialogue", icon: "talk" }, sprint: { name: "Speaking sprint", icon: "clock" }, talk: { name: "Conversation", icon: "talk" },
};
const LENGTHS = {   // minutes: what fits
  10: { rev: 25, fresh: 4, drill: 4, ear: 5, extra: 0 }, 20: { rev: 45, fresh: 7, drill: 6, ear: 8, extra: 1 },
  30: { rev: 70, fresh: 10, drill: 7, ear: 10, extra: 2 }, 45: { rev: 110, fresh: 16, drill: 10, ear: 14, extra: 2 },
};

// ---------- building steps ----------
// New words come in batches of four. Each is recalled by ear after one other word, then said aloud
// from English at growing gaps, all inside the same session.
function freshSteps(items) {
  const out = [], ph = "fresh", ids = items.map(w => w.id);
  const N = id => ({ k: "new", id, ph }), L = id => ({ k: "chk", id, skill: "L", ph }), Y = id => ({ k: "chk", id, skill: "S", ph });
  for (let i = 0; i < ids.length; i += 4) {
    const [a, b, c, d] = ids.slice(i, i + 4), has = x => x !== undefined;
    [[N, a], [N, b], [L, a], [N, c], [L, b], [N, d], [Y, a], [L, c], [Y, b], [L, d], [Y, c], [Y, d]].forEach(([f, x]) => has(x) && out.push(f(x)));
  }
  return out;
}
function drillSteps(u, n) {
  const seenUnits = UNITS.filter(x => x.n < u.n && S.pat[x.id]), out = [];
  if (!S.pat[u.id]) out.push({ k: "rule", u: u.id, ph: "pattern" });
  // two thirds from this unit, the rest mixed in from earlier patterns
  const old = seenUnits.length ? Math.floor(n / 3) : 0;
  const mine = shuffle(u.pattern.drills.map((_, i) => ({ u: u.id, i }))).slice(0, n - old);
  const mixed = shuffle(seenUnits.flatMap(x => x.pattern.drills.map((_, i) => ({ u: x.id, i })))).slice(0, old);
  shuffle([...mine, ...mixed]).forEach((d, n) => out.push({ k: buildable(UNIT[d.u].pattern.drills[d.i]) && n % 2 ? "build" : "drill", ph: "pattern", ...d }));
  return out;
}
const buildable = d => d.d.split(/\s+/).length >= 3;
const earPairs = c => c.pairs.filter(p => p.every(x => earClips(x[1]).length));
function earSteps(n) {
  const w = EAR.filter(c => earPairs(c).length).map(c => { const r = S.ear[c.id]; return { c, w: r && r.n >= 4 ? 1.15 - r.ok / r.n : 0.6 }; }), sum = w.reduce((a, x) => a + x.w, 0);
  if (!w.length) return [];
  return Array.from({ length: n }, () => { let t = Math.random() * sum; const c = (w.find(x => (t -= x.w) <= 0) || w[0]).c; return { k: "ear", ph: "ear", c: c.id, p: c.pairs.indexOf(pick(earPairs(c))), side: Math.random() < .5 ? 0 : 1 }; });
}
const practisedUnit = () => { const u = currentUnit(); return unitSeen(u) >= Math.min(8, u.items.length) || u.n === 1 ? u : UNITS[u.n - 2]; };
function dialogueStep(u, all) { const n = S.dlg[u.id]?.n || 0; return { k: "dlg", u: u.id, ph: "dialogue", stages: all ? ["listen", "read", "shadow", "role"] : n ? ["listen", "role"] : ["listen", "read", "shadow"] }; }
function dailySteps(minutes) {
  const L = LENGTHS[minutes], due = dueList(), rev = due.slice(0, L.rev).map(x => ({ k: "rev", ph: "recall", id: x.id, skill: x.skill }));
  const busy = due.length > L.rev;                             // a backlog comes before new words
  const more = unsaid().filter(w => !rev.some(r => r.id === w.id) && card(w.id).L.last !== dayStr()).slice(0, busy ? 0 : Math.min(8, L.rev - rev.length));
  const fresh = nextNew(busy ? Math.floor(L.fresh / 3) : L.fresh), u = fresh.length ? UNIT[fresh[0].unit] : practisedUnit(), talk = practisedUnit();
  const steps = [...rev, ...more.map(w => ({ k: "chk", ph: "recall", id: w.id, skill: "S" })), ...freshSteps(fresh), ...drillSteps(u, L.drill), ...earSteps(L.ear)];
  const odd = Object.values(S.days).filter(d => d.done).length % 2, two = [dialogueStep(talk), { k: "sprint", u: talk.id, ph: "sprint" }];
  if (L.extra) steps.push(...(L.extra === 2 ? two : [two[odd]]));
  return steps;
}
function checkSteps(u) {
  const it = shuffle(u.items), dr = shuffle(u.pattern.drills), i = d => u.pattern.drills.indexOf(d), long = dr.filter(buildable).slice(0, 4), rest = dr.filter(d => !long.includes(d));
  return shuffle([...it.slice(0, 5).map(w => ({ k: "mc", id: w.id })), ...long.map(d => ({ k: "build", u: u.id, i: i(d) })),
    ...it.slice(5, 9).map(w => ({ k: "chk", id: w.id, skill: "S", test: true })), ...rest.slice(0, 2).map(d => ({ k: "drill", u: u.id, i: i(d) }))]).map(s => ({ ...s, ph: "check" }));
}

// ---------- runner ----------
let R = null;       // { steps, i, title, daily, ok, n, missed, fresh, t0, sec }
let keys = {};      // keyboard shortcuts of the current step
let tick = null, stepStart = 0;

function startDaily(fresh) {
  if (fresh || !S.session || S.session.date !== dayStr()) S.session = { date: dayStr(), steps: dailySteps(S.settings.minutes), i: 0, ok: 0, n: 0, missed: {}, fresh: [], sec: 0 };
  save(); R = { ...S.session, daily: true }; openRun();
}
function startPractice(steps, title, onEnd) { if (!steps.length) return toast("Nothing to practise here yet"); R = { steps, i: 0, title, ok: 0, n: 0, missed: {}, fresh: [], sec: 0, onEnd }; openRun(); }
function openRun() { document.body.classList.add("running"); $("#run").classList.add("on"); history.pushState({ run: 1 }, ""); renderStep(); }
function closeRun(viaBack) {
  if (!R) return;
  clock(); persist(); clearInterval(tick); stopTalk(); Sound.stop(); Mic.stop(); Mic.clear(); R = null; keys = {};
  document.body.classList.remove("running"); $("#run").classList.remove("on"); if (!viaBack && history.state?.run) history.back(); show(tab);
}
window.addEventListener("popstate", () => closeRun(true));
function clock() { if (stepStart && R) { const s = (Date.now() - stepStart) / 1000, cap = ["dlg", "sprint", "talk"].includes(R.steps[R.i]?.k) ? 90 : 60; addTime(Math.min(cap, s)); R.sec += Math.min(cap, s); } stepStart = Date.now(); }
function persist() { if (R?.daily && S.session) { const { steps, i, ok, n, missed, fresh, sec } = R; Object.assign(S.session, { steps, i, ok, n, missed, fresh, sec }); } save(); }
function nextStep() { clock(); Sound.stop(); clearInterval(tick); if (Mic.on) Mic.stop(); Mic.clear(); R.i++; persist(); renderStep(); }
function result(ok) { R.n++; if (ok) R.ok++; }
const later = (step, gap) => R.steps.splice(Math.min(R.i + 1 + gap, lastOf(step.ph) + 1), 0, step);
const lastOf = ph => { let k = R.i; R.steps.forEach((s, i) => { if (s.ph === ph && i > k) k = i; }); return k; };

function draw(body, bottom, k = {}) {
  keys = k; $("#rbody").innerHTML = body; $("#rbot").innerHTML = `<div>${bottom || ""}</div>`; $("#rbot").hidden = !bottom; $(".rmain").scrollTop = 0;
}
function renderTop() {
  const ph = [...new Set(R.steps.map(s => s.ph))], cur = R.steps[R.i]?.ph;
  $("#rtop").innerHTML = `<div class="row" style="flex-wrap:nowrap"><button class="ib plain" id="quit" aria-label="Leave and save">${icon("close")}</button>
    <div class="phases" role="progressbar" aria-valuemin="0" aria-valuemax="${R.steps.length}" aria-valuenow="${R.i}">${ph.map(p => { const all = R.steps.map((s, i) => [s, i]).filter(([s]) => s.ph === p); return `<i style="flex:${all.length + 3};--v:${Math.round(all.filter(([, i]) => i < R.i).length / all.length * 100)}%"></i>`; }).join("")}</div>
    <span class="soft small" style="min-width:92px;text-align:right">${esc(PHASES[cur]?.name || R.title || "")}</span></div>`;
  $("#quit").onclick = () => closeRun();
}
function renderStep() {
  if (R.i >= R.steps.length) return finish();
  renderTop(); stepStart = Date.now();
  const s = R.steps[R.i]; ({ rev: stepRecall, chk: stepRecall, new: stepNew, rule: stepRule, drill: stepDrill, build: stepBuild, ear: stepEar, mc: stepChoice, dlg: stepDialogue, sprint: stepSprint, talk: stepTalk })[s.k](s);
}
document.addEventListener("keydown", e => {
  if (!R || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key === " " || e.key === "Enter" ? "go" : e.key.toLowerCase();
  if (k === "escape") return closeRun();
  if (keys[k]) { e.preventDefault(); if (!e.repeat) keys[k](); }
});

// Record yourself, then compare with the clip.
const micBtn = () => Mic.ok && S.settings.mic ? `<button class="btn rec sm" id="mic">${icon("mic")}<span>Record yourself</span></button>` : "";
function wireMic(after) {
  const b = $("#mic"); if (!b) return;
  b.onclick = async () => {
    if (Mic.on) { await Mic.stop(); b.classList.remove("on"); $("span", b).textContent = "Record again"; after?.(); return; }
    try { await Mic.start(); b.classList.add("on"); $("span", b).textContent = "Stop"; }
    catch (_) { toast("The microphone isn't available. Say it out loud anyway."); b.remove(); }
  };
}
const mineBtn = () => Mic.url ? `<button class="btn sm rec" id="mine">${icon("play")}You</button>` : "";
const wireMine = () => { const m = $("#mine"); if (m) m.onclick = () => Sound.src(Mic.url); };

function answerBlock(w) {
  return `<div><div class="dar">${esc(w.d)}</div>${arLine(w.ar)}</div><div class="mean">${esc(w.en)}</div>${w.note ? `<div class="note">${esc(w.note)}</div>` : ""}`;
}
function inContext(w) {   // a real line from the course that uses the item
  const key = w.d.replace(/[?.!…]/g, "").trim().toLowerCase(); if (key.length < 3) return "";
  const re = new RegExp("(^|[\\s-])" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=$|[\\s,.!?])", "i");
  for (const u of UNITS.slice(UNIT[w.unit].n - 1)) for (const l of [...u.pattern.drills, ...u.dialogue.lines]) if (re.test(l.d) && l.d.length > key.length + 3)
    return `<div class="line"><span>${playBtn(l.ar, "Play example")}</span><div><b>${esc(l.d)}</b><div class="soft small">${esc(l.en)}</div></div></div>`;
  return "";
}

// ---------- recall ----------
function stepRecall(s) {
  const w = BY_ID[s.id], say = s.skill === "S" || !hasAudio(w.ar) && s.skill === "S", mute = !say && !hasAudio(w.ar);
  const reveal = async () => {
    if (Mic.on) await Mic.stop();
    const relearn = s.again, test = s.test, isNew = s.k === "chk" && !mem(w.id, s.skill);
    draw(`<div class="cue ${say ? "say" : "hear"}">${say ? "Did you say this?" : "Is this what you understood?"}</div>${answerBlock(w)}
      <div class="row">${againBtn(w.ar)}${slowBtn(w.ar)}${mineBtn()}<button class="btn alt sm" data-ask="${esc(w.id)}">Ask Claude</button></div>${soundNotes(w.d)}`,
      relearn || test ? `<div class="grades g2"><button class="bad" data-g="1">Missed</button><button class="ok" data-g="3">Got it</button></div>`
        : `<div class="grades">${[[1, "Missed", "bad"], [2, "Hard", ""], [3, "Good", "ok"], [4, "Easy", ""]].map(([g, t, c]) => `<button class="${c}" data-g="${g}">${t}<small>${g === 1 ? "again soon" : plural(previewDays(w.id, s.skill, isNew && R.missed[w.id + s.skill] ? 2 : g), "day")}</small></button>`).join("")}</div>`,
      { r: () => Sound.play(w.ar), go: () => grade(3), 1: () => grade(1), 2: () => grade(2), 3: () => grade(3), 4: () => grade(4) });
    $$("[data-g]").forEach(b => b.onclick = () => grade(+b.dataset.g)); wireMine(); Sound.play(w.ar);
  };
  const grade = g => {
    const key = w.id + s.skill;
    if (s.test) { result(g > 1); return nextStep(); }
    if (!s.again) result(g > 1);
    if (g === 1) { if (s.k === "rev" && !s.again) gradeItem(w.id, s.skill, 1); R.missed[key] = 1; later({ ...s, again: s.k === "rev" }, 4); }
    else if (!s.again) gradeItem(w.id, s.skill, R.missed[key] ? 2 : g);
    nextStep();
  };
  if (say || mute) draw(`<div class="cue ${say ? "say" : "hear"}">${say ? "Say it in Darija, out loud" : "What does it mean?"}</div><div class="prompt">${esc(say ? w.en : w.d)}</div>${say ? `<div class="row">${micBtn()}</div>` : ""}`,
    `<button class="btn wide" id="rv">Check <kbd>space</kbd></button>`, { go: reveal });
  else { draw(`<div class="cue hear">Listen. What does it mean?</div><button class="play" data-play="${esc(w.ar)}" aria-label="Play again">${icon("play")}</button><div class="row">${slowBtn(w.ar)}</div>`,
    `<button class="btn wide" id="rv">Show the meaning <kbd>space</kbd></button>`, { go: reveal, r: () => Sound.play(w.ar) }); Sound.play(w.ar); }
  $("#rv").onclick = reveal; wireMic(reveal);
}

// ---------- a new word: guess, learn, say ----------
function stepNew(s) {
  const w = BY_ID[s.id], opts = shuffle([w, ...shuffle(UNIT[w.unit].items.filter(x => x.id !== w.id && x.en !== w.en)).slice(0, 2)]);
  const skip = () => { gradeItem(w.id, "L", 4, false); gradeItem(w.id, "S", 4, false); R.steps = R.steps.filter((x, i) => i <= R.i || !(x.k === "chk" && x.id === w.id)); nextStep(); };
  const learn = ok => {
    if (!card(w.id)) { S.cards[w.id] = { seen: dayStr() }; today().fresh = (today().fresh || 0) + 1; } if (!R.fresh.includes(w.id)) R.fresh.push(w.id); save();
    const ex = inContext(w);
    draw(`<div class="fb ${ok ? "good" : ""}">${ok ? "Right guess." : "Now you know. A wrong guess first is fine."}</div>${answerBlock(w)}
      <div class="row">${againBtn(w.ar)}${slowBtn(w.ar)}${micBtn()}<span id="mineAt"></span></div>${soundNotes(w.d)}${ex ? `<div class="card">${ex}</div>` : ""}`,
      `<button class="btn wide" id="ok">I've said it aloud twice <kbd>space</kbd></button>`, { go: nextStep, r: () => Sound.play(w.ar) });
    $("#ok").onclick = nextStep; wireMic(() => { $("#mineAt").innerHTML = mineBtn(); wireMine(); }); Sound.play(w.ar);
  };
  const choose = i => learn(opts[i] === w);
  draw(`<div class="cue hear">New. Guess what it means.</div><div class="row" style="flex-wrap:nowrap"><div style="min-width:0"><div class="dar">${esc(w.d)}</div>${arLine(w.ar)}</div>${playBtn(w.ar)}</div>
    <div class="opts">${opts.map((o, i) => `<button class="opt" data-o="${i}">${esc(o.en)}<kbd>${i + 1}</kbd></button>`).join("")}</div>`,
    `<button class="btn alt wide" id="known">I already know this one</button>`, { r: () => Sound.play(w.ar), 1: () => choose(0), 2: () => choose(1), 3: () => choose(2) });
  $$("[data-o]").forEach(b => b.onclick = () => choose(+b.dataset.o)); $("#known").onclick = skip; Sound.play(w.ar);
}

// ---------- patterns ----------
const formsTable = p => `<table class="forms">${p.table.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
function stepRule(s) {
  const p = UNIT[s.u].pattern;
  draw(`<div class="cue">Pattern</div><h1>${esc(p.title)}</h1><p>${esc(p.rule)}</p><div class="card">${formsTable(p)}</div>`, `<button class="btn wide" id="ok">Try it <kbd>space</kbd></button>`, { go });
  function go() { S.pat[s.u] ||= { n: 0, ok: 0 }; nextStep(); } $("#ok").onclick = go;
}
function markPattern(u, ok) { const p = S.pat[u] ||= { n: 0, ok: 0 }; p.n++; if (ok) p.ok++; result(ok); }
function stepDrill(s) {
  const p = UNIT[s.u].pattern, d = p.drills[s.i];
  const grade = ok => { if (!s.again) markPattern(s.u, ok); if (!ok && s.ph !== "check") later({ ...s, again: true }, 3); nextStep(); };
  const reveal = async () => {
    if (Mic.on) await Mic.stop();
    draw(`<div class="cue say">Did you say this?</div>${answerBlock(d)}<div class="row">${againBtn(d.ar)}${slowBtn(d.ar)}${mineBtn()}</div><div class="note"><b>${esc(p.title)}.</b> ${esc(p.rule)}</div>`,
      `<div class="grades g2"><button class="bad" id="no">Missed</button><button class="ok" id="yes">Got it</button></div>`, { r: () => Sound.play(d.ar), 1: () => grade(false), 2: () => grade(true), go: () => grade(true) });
    $("#no").onclick = () => grade(false); $("#yes").onclick = () => grade(true); wireMine(); Sound.play(d.ar);
  };
  draw(`<div class="cue say">Say it in Darija, out loud</div><div class="prompt">${esc(d.en)}</div><div class="row">${micBtn()}</div>`, `<button class="btn wide" id="rv">Check <kbd>space</kbd></button>`, { go: reveal });
  $("#rv").onclick = reveal; wireMic(reveal);
}
const bare = t => t.replace(/[?!.,…]/g, "").toLowerCase();
function stepBuild(s) {
  const p = UNIT[s.u].pattern, d = p.drills[s.i], want = d.d.split(/\s+/).map(bare);
  const extra = shuffle([...new Set(UNITS.slice(0, UNIT[s.u].n).flatMap(u => u.pattern.drills).flatMap(x => x.d.split(/\s+/).map(bare)))].filter(x => x && !want.includes(x))).slice(0, 2);
  const tiles = shuffle([...want, ...extra]); let put = [];
  const paint = () => {
    draw(`<div class="cue">Say it first, then build it</div><div class="prompt">${esc(d.en)}</div><div class="slot">${put.map((t, n) => `<button class="tile" data-rm="${n}">${esc(tiles[t])}</button>`).join("")}</div>
      <div class="tiles">${tiles.map((t, i) => `<button class="tile ${put.includes(i) ? "used" : ""}" data-t="${i}">${esc(t)}</button>`).join("")}</div>`,
      `<button class="btn wide" id="ck" ${put.length ? "" : "disabled"}>Check <kbd>space</kbd></button>`, { go: () => put.length && check(), backspace: () => { put.pop(); paint(); } });
    $$("[data-t]").forEach(b => b.onclick = () => { put.push(+b.dataset.t); paint(); }); $$("[data-rm]").forEach(b => b.onclick = () => { put.splice(+b.dataset.rm, 1); paint(); }); $("#ck").onclick = check;
  };
  const check = () => {
    const got = put.map(i => tiles[i]).join(" "), ok = got === want.join(" ");
    const go = () => { if (!s.again) markPattern(s.u, ok); if (!ok && s.ph !== "check") later({ ...s, again: true }, 3); nextStep(); };
    draw(`<div class="fb ${ok ? "good" : "bad"}">${ok ? "Correct." : `You built: ${esc(got)}`}</div>${answerBlock(d)}<div class="row">${againBtn(d.ar)}${slowBtn(d.ar)}</div>${ok ? "" : `<div class="note"><b>${esc(p.title)}.</b> ${esc(p.rule)}</div>`}`,
      `<button class="btn wide" id="ok">Next <kbd>space</kbd></button>`, { go, r: () => Sound.play(d.ar) });
    $("#ok").onclick = go; Sound.play(d.ar);
  };
  paint();
}

// ---------- listening choices ----------
function stepChoice(s) {
  const w = BY_ID[s.id], opts = shuffle([w, ...shuffle(UNIT[w.unit].items.filter(x => x.en !== w.en)).slice(0, 3)]);
  draw(`<div class="cue hear">Listen and choose</div><button class="play" data-play="${esc(w.ar)}" aria-label="Play again">${icon("play")}</button><div class="opts">${opts.map((o, i) => `<button class="opt" data-o="${i}">${esc(o.en)}<kbd>${i + 1}</kbd></button>`).join("")}</div>`, "",
    { r: () => Sound.play(w.ar), ...Object.fromEntries(opts.map((_, i) => [i + 1, () => choose(i)])) });
  if (hasAudio(w.ar)) Sound.play(w.ar); else $(".play").outerHTML = `<div class="dar">${esc(w.d)}</div>`;
  function choose(i) {
    const ok = opts[i] === w; result(ok);
    draw(`<div class="fb ${ok ? "good" : "bad"}">${ok ? "Correct." : `Not "${esc(opts[i].en)}".`}</div>${answerBlock(w)}<div class="row">${againBtn(w.ar)}</div>`, `<button class="btn wide" id="ok">Next <kbd>space</kbd></button>`, { go: nextStep });
    $("#ok").onclick = nextStep;
  }
  $$("[data-o]").forEach(b => b.onclick = () => choose(+b.dataset.o));
}

// ---------- ear training ----------
function stepEar(s) {
  const c = EAR.find(x => x.id === s.c), pair = c.pairs[s.p], w = pair[s.side], file = pick(earClips(w[1]));
  if (!file) return nextStep();
  const again = () => Sound.play(w[1], { file });
  draw(`<div class="cue hear">Which sound do you hear?</div><button class="play" id="pl" aria-label="Play again">${icon("play")}</button><div class="opts two">${c.labels.map((l, i) => `<button class="opt" data-o="${i}"><span>${esc(l)}</span><small><span class="ar" lang="ar">${c.ar[i]}</span></small></button>`).join("")}</div>`, "",
    { r: again, 1: () => choose(0), 2: () => choose(1) });
  $("#pl").onclick = again; again();
  $$("[data-o]").forEach(b => b.onclick = () => choose(+b.dataset.o));
  function choose(i) {
    const ok = i === s.side, r = S.ear[c.id] ||= { n: 0, ok: 0 };
    if (r.n >= 40) { r.n = Math.round(r.n / 2); r.ok = Math.round(r.ok / 2); }   // weigh recent answers more
    r.n++; if (ok) r.ok++; result(ok); save();
    draw(`<div class="fb ${ok ? "good" : "bad"}">${ok ? "Correct" : "Not this time"}: it was ${esc(c.labels[s.side])}.</div><p>${esc(c.tip)}</p>
      <div class="card" data-list><div class="soft small">Compare the two</div>${pair.map((x, n) => `<div class="line"><span><button class="ib" data-play="${esc(x[1])}" data-file="${esc(n === s.side ? file : pick(earClips(x[1])))}" aria-label="Play">${icon("play")}</button></span><div><b>${esc(x[0])}</b> ${n === s.side ? `<span class="tag hear">you heard this</span>` : ""}<div class="soft small">${esc(x[2])}</div></div></div>`).join("")}</div>`,
      `<button class="btn wide" id="ok">Next <kbd>space</kbd></button>`, { go: nextStep, r: again });
    $("#ok").onclick = nextStep; if (!ok) again();
  }
}

// ---------- dialogue ----------
function stepDialogue(s) {
  const u = UNIT[s.u], D = u.dialogue, V = { A: "m", Y: "f" }, say = (l, o) => Sound.play(l.ar, { voice: V[l.who], ...o }); let at = 0;
  const nextStage = () => { clock(); Sound.stop(); at++; at < s.stages.length ? go() : done(); };
  const done = () => { const r = S.dlg[u.id] ||= { n: 0 }; r.n++; r.last = dayStr(); nextStep(); };
  const go = () => ({ listen, read, shadow: () => walk("shadow"), role: () => walk("role") })[s.stages[at]]();
  const foot = (t, id = "ok") => `<button class="btn wide" id="${id}">${t} <kbd>space</kbd></button>`;
  function listen() {
    let running = false;
    const run = async () => {
      if (running) { running = false; Sound.stop(); paint(); return; }
      running = true; paint(); const me = R; await new Promise(r => setTimeout(r, 50));
      for (const l of D.lines) { if (!running || R !== me) return; await say(l); if (!running || R !== me) return; await new Promise(r => setTimeout(r, 350)); }
      running = false; if (R === me) paint();
    };
    const paint = () => { $("#pl").innerHTML = icon(running ? "stop" : "play"); $("#pl").setAttribute("aria-label", running ? "Stop" : "Play the dialogue"); };
    const leave = () => { running = false; quiz(0); };
    draw(`<div class="cue hear">Just listen, no text yet</div><h1>${esc(D.title)}</h1><p class="soft">${esc(D.scene)}</p><button class="play" id="pl">${icon("play")}</button><p class="small soft">Play it two or three times. Catching the main idea is enough.</p>`, foot("Answer two questions"), { go: leave, r: run });
    $("#pl").onclick = run; $("#ok").onclick = leave; paint();
  }
  function quiz(q) {
    Sound.stop(); if (q >= D.qs.length) return nextStage();
    const [t, a] = D.qs[q], opts = shuffle(a);
    const choose = i => { const ok = opts[i] === a[0]; result(ok); $$(".opt").forEach((b, n) => { b.disabled = true; if (opts[n] === a[0]) b.classList.add("right"); else if (n === i) b.classList.add("wrong"); }); $("#rbot").hidden = false; $("#rbot").innerHTML = `<div>${foot("Next")}</div>`; $("#ok").onclick = () => quiz(q + 1); keys = { go: () => quiz(q + 1) }; };
    draw(`<div class="cue hear">What did you catch?</div><div class="prompt">${esc(t)}</div><div class="opts">${opts.map((o, i) => `<button class="opt" data-o="${i}">${esc(o)}<kbd>${i + 1}</kbd></button>`).join("")}</div>`, "", { 1: () => choose(0), 2: () => choose(1), 3: () => choose(2) });
    $$("[data-o]").forEach(b => b.onclick = () => choose(+b.dataset.o));
  }
  function read() {
    let en = false;
    draw(`<div class="cue">Read and listen</div><h1>${esc(D.title)}</h1><p class="soft">Work out each line first. Tap a line to see the English.</p>
      <div class="card">${dialogueLines(D)}</div>`, foot("Repeat it line by line"), { go: nextStage });
    wireLines(D); $("#ok").onclick = nextStage;
  }
  // Shadowing: say every line with the voice. Role-play: say your own lines from the English.
  function walk(mode) {
    let i = 0, open = false;
    const step = () => { i++; open = false; if (i >= D.lines.length) return nextStage(); paint(); };
    const paint = () => {
      const l = D.lines[i], hide = mode === "role" && l.who === "Y" && !open, mine = l.who === "Y";
      const count = `<span class="soft small num">${i + 1} of ${D.lines.length}</span>`;
      const act = hide ? async () => { if (Mic.on) await Mic.stop(); open = true; paint(); } : step;
      draw(`<div class="row between"><span class="cue ${mine || mode === "shadow" ? "say" : "hear"}">${mode === "shadow" ? "Say it together with the voice" : mine ? "Your turn. Say it in Darija." : "They say"}</span>${count}</div>
        ${hide ? `<div class="prompt">${esc(l.en)}</div><div class="row">${micBtn()}</div>` : `<div><div class="dar">${esc(l.d)}</div>${arLine(l.ar)}</div><div class="mean soft">${esc(l.en)}</div><div class="row">${againBtn(l.ar)}${slowBtn(l.ar)}${mode === "shadow" ? micBtn() : ""}<span id="mineAt">${mineBtn()}</span></div>`}`,
        foot(hide ? "Check" : "Next line"), { go: act, r: () => !hide && say(l) });
      $("#ok").onclick = act; wireMine(); wireMic(hide ? act : () => { $("#mineAt").innerHTML = mineBtn(); wireMine(); }); if (!hide) say(l); if (!open) Mic.on || (hide && Mic.clear());
    };
    paint();
  }
  go();
}
const dialogueLines = D => D.lines.map((l, i) => `<div class="line ${l.who === "Y" ? "you" : ""}"><span>${playBtn(l.ar).replace("data-play", `data-voice="${l.who === "Y" ? "f" : "m"}" data-play`)}</span><button class="txt" data-line="${i}" aria-expanded="false"><b>${esc(l.d)}</b><span class="soft small" hidden>${esc(l.en)}</span></button></div>`).join("");
const wireLines = () => $$("[data-line]").forEach(b => b.onclick = () => { const e = $("span", b); e.hidden = !e.hidden; b.setAttribute("aria-expanded", !e.hidden); });

// ---------- speaking sprint: same talk three times, less time each round ----------
function stepSprint(s) {
  const u = UNIT[s.u], rounds = [60, 45, 30], clips = []; let n = 0;
  const help = u.sprint.use.map(id => BY_ID[id]).filter(Boolean);
  const helpList = `<div class="card" data-list><div class="soft small">Useful pieces</div>${help.map(w => `<div class="line"><span>${playBtn(w.ar)}</span><div><b>${esc(w.d)}</b><div class="soft small">${esc(w.en)}</div></div></div>`).join("")}</div>`;
  const free = () => clips.forEach(c => c && URL.revokeObjectURL(c));
  const leave = () => { free(); const r = S.sprint[u.id] ||= { n: 0 }; r.n++; r.last = dayStr(); nextStep(); };
  const prep = () => {
    draw(`<div class="cue say">${n ? `Round ${n + 1}: same talk, ${rounds[n]} seconds` : "Speaking sprint"}</div><div class="prompt" style="font-size:24px">${esc(u.sprint.task)}</div>
      <p class="soft">${n ? "Say the same things with fewer pauses. Don't add anything new." : "Talk for 60 seconds, then again in 45, then in 30. Don't stop to fix mistakes. If a word is missing, go around it."}</p>${n < 2 ? helpList : `<p class="note">No help this time.</p>`}`,
      `<button class="btn wide" id="ok">Start talking (${rounds[n]} s) <kbd>space</kbd></button>${n ? "" : `<button class="btn alt wide" id="skip">I can't talk out loud right now</button>`}`, { go: talk });
    $("#ok").onclick = talk; if (!n) $("#skip").onclick = nextStep;
  };
  const talk = async () => {
    const me = R; keys = {}; $("#ok").disabled = true; Sound.stop();
    let rec = false; if (Mic.ok && S.settings.mic) { try { await Mic.start(); rec = true; } catch (_) { /* no microphone: the timer alone still works */ } }
    if (R !== me) return Mic.stop();
    const end = Date.now() + rounds[n] * 1000; let over = false;
    const stop = async () => { if (over) return; over = true; clearInterval(tick); if (rec) { const url = await Mic.stop(); clips[n] = url && URL.createObjectURL(await (await fetch(url)).blob()); Mic.clear(); } if (R !== me) return; clock(); n++; n < 3 ? prep() : wrap(); };
    draw(`<div class="cue say">Round ${n + 1} of 3${rec ? ", recording" : ""}</div><div class="clock" id="ck" role="timer">${rounds[n]}</div><div class="mean">${esc(u.sprint.task)}</div>${n < 2 ? `<p class="soft">${help.map(w => esc(w.d)).join(" · ")}</p>` : ""}`, `<button class="btn alt wide" id="ok">Finish this round</button>`, { go: stop });
    $("#ok").onclick = stop; tick = setInterval(() => { const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)), c = $("#ck"); if (c) c.textContent = left; if (!left) stop(); }, 200);
  };
  const wrap = () => {
    draw(`<div class="fb good">Three rounds done.</div><h1>Listen to the first and the last</h1><p class="soft">The third should have fewer and shorter pauses. That is the thing this trains.</p>
      <div class="row">${clips.map((c, i) => c ? `<button class="btn rec sm" data-c="${i}">${icon("play")}Round ${i + 1}</button>` : "").join("") || `<span class="soft">No recordings this time.</span>`}</div>
      <div class="card"><h3>Which words were missing?</h3><p class="soft">Ask Claude how to say them, then repeat the talk tomorrow.</p><button class="btn alt" id="ask">Talk it through with Claude</button></div>`, `<button class="btn wide" id="ok">Done <kbd>space</kbd></button>`, { go: leave });
    $$("[data-c]").forEach(b => b.onclick = () => Sound.src(clips[+b.dataset.c])); $("#ask").onclick = () => askClaude(askTalk(u)); $("#ok").onclick = leave;
  };
  prep();
}

// ---------- end ----------
function finish() {
  const r = R, pct = r.n ? Math.round(r.ok / r.n * 100) : 0; stepStart = 0; clearInterval(tick);
  if (r.daily) { today().done = (today().done || 0) + 1; S.session = null; } r.onEnd?.(pct); save();
  const tomorrow = dueList(addDays(dayStr(), 1)).length, words = r.fresh.map(id => BY_ID[id]);
  $("#rtop").innerHTML = "";
  draw(`<h1>${r.daily ? "Session done" : esc(r.title)}</h1><div class="stats"><div><b>${pct}%</b><span>correct, ${r.ok} of ${r.n}</span></div><div><b>${Math.max(1, Math.round(r.sec / 60))}</b><span>minutes</span></div>${r.daily ? `<div><b>${tomorrow}</b><span>to recall tomorrow</span></div>` : ""}</div>
    ${r.daily && r.n ? `<p class="soft">${pct > 95 ? "Very high. You could take a longer session, or press Easy more often." : pct < 75 ? "That was a hard one. Missed words come back tomorrow, so there's nothing to fix now." : "Right in the zone where memory grows: hard enough to work for, not so hard you guess."}</p>` : ""}
    ${words.length ? `<div class="card"><h3>New today</h3><div class="words">${words.map(wordRow).join("")}</div></div>` : ""}
    ${r.daily ? `<div class="card"><h3>Best next step: use it with someone</h3><p class="soft">Five minutes of conversation, out loud, with the words you know.</p><button class="btn alt" id="talk">Start a conversation</button></div>` : ""}`,
    `<button class="btn wide" id="ok">Finish <kbd>space</kbd></button>`, { go: () => closeRun() });
  $("#ok").onclick = () => closeRun(); const t = $("#talk"); if (t) t.onclick = () => startTalk(practisedUnit().id);
  R.i = R.steps.length;
}
