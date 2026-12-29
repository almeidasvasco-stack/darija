// The five screens.
let tab = "today", sub = null;
const TABS = { today: vToday, course: vCourse, practice: vPractice, words: vWords, progress: vProgress };
function show(t, detail = null) {
  tab = t; sub = detail; Sound.stop();
  $$("#tabs button").forEach(b => b.dataset.tab === t ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  TABS[t](); window.scrollTo(0, 0);
}
const page = html => { $("#app").innerHTML = `<div class="stack">${html}</div>`; };
const on = (sel, fn) => $$(sel).forEach(b => b.addEventListener("click", () => fn(b)));
const link = (id, ic, title, text, cls = "") => `<button class="link ${cls}" data-go="${id}">${icon(ic)}<span><b>${title}</b><span class="soft small" style="display:block">${text}</span></span>${icon("next")}</button>`;
const wordRow = w => `<div class="word">${playBtn(w.ar) || "<span></span>"}<button class="open" data-word="${esc(w.id)}"><b>${esc(w.d)}</b><span class="en">${esc(w.en)}</span></button>${gauge(w.id)}</div>`;
document.addEventListener("click", e => { const b = e.target.closest("[data-word]"); if (b && !R) { const from = [tab, sub]; vWord(BY_ID[b.dataset.word], from); } });

// ---------- today ----------
function planOf(steps) {
  const n = {}; steps.forEach(s => { (n[s.ph] ||= []).push(s); });
  const txt = { recall: a => plural(a.length, "item") + " you're about to forget", fresh: a => plural(a.filter(s => s.k === "new").length, "new item") + ", each recalled twice", pattern: a => UNIT[a.find(s => s.k !== "rule")?.u || a[0].u].pattern.title,
    ear: a => plural(a.length, "sound") + " to tell apart", dialogue: a => UNIT[a[0].u].dialogue.title, sprint: () => "Speak for 60, 45, then 30 seconds" };
  return Object.keys(PHASES).filter(p => n[p]).map(p => `<li>${icon(PHASES[p].icon)}<div><b>${PHASES[p].name}</b><div class="soft">${esc(txt[p](n[p]))}</div></div></li>`).join("");
}
function vToday() {
  const d = today(), ses = S.session?.date === dayStr() && S.session.i > 0 ? S.session : null, first = !learned().length;
  const steps = ses ? ses.steps.slice(ses.i) : dailySteps(S.settings.minutes), u = currentUnit(), seen = unitSeen(u), st = streak();
  const newToday = ITEMS.filter(w => card(w.id)?.seen === dayStr());
  page(`<div class="head"><p class="soft">${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p><h1>${ses ? "Pick up where you stopped" : d.done ? "Today's session is done" : first ? "Your first session" : "Today's session"}</h1></div>
  <div class="card">
    ${ses ? "" : `<div class="seg" role="group" aria-label="Session length">${Object.keys(LENGTHS).map(m => `<button data-min="${m}" aria-pressed="${+m === S.settings.minutes}">${m} min</button>`).join("")}</div>`}
    <ul class="plan">${planOf(steps)}</ul>
    <button class="btn wide" id="start">${ses ? `Continue, ${ses.steps.length - ses.i} steps left` : d.done ? "Do another session" : "Start"}</button>
    ${first ? `<p class="soft small">Say everything out loud. That is what makes this work. Your progress is saved after every step, so you can stop any time.</p>` : ""}
  </div>
  <div class="card"><button class="link" data-go="unit" style="padding:0;min-height:44px"><span class="uno">${u.n}</span><span><b>${esc(u.title)}</b><span class="soft small" style="display:block">${seen} of ${u.items.length} items met</span></span>${icon("next")}</button><div class="bar"><i style="width:${seen / u.items.length * 100}%"></i></div></div>
  <div class="card"><div class="stats"><div><b>${canHear().length}</b><span class="key">understand by ear</span></div><div><b>${canSay().length}</b><span class="key s">can say</span></div><div><b>${st}</b><span>${st === 1 ? "day" : "days"} in a row</span></div></div></div>
  ${newToday.length ? `<div class="card"><h2>New today</h2><div class="words">${newToday.map(wordRow).join("")}</div></div>` : ""}`);
  on("[data-min]", b => { S.settings.minutes = +b.dataset.min; S.session = null; save(); vToday(); });
  on("[data-go]", () => show("course", u.id)); $("#start").onclick = () => startDaily(!ses);
}

// ---------- course ----------
function vCourse() {
  if (sub) return vUnit(UNIT[sub]);
  const cur = currentUnit();
  page(`<div class="head"><h1>Course</h1><p class="soft">${ITEMS.length} words and phrases, ${UNITS.length} patterns, ${UNITS.length} dialogues. Sessions follow this order. Open any unit whenever you need it.</p></div>
  <div class="card" data-list>${UNITS.map(u => { const n = unitSeen(u), c = S.check[u.id]; return `<button class="link ${u === cur ? "now" : ""}" data-u="${u.id}"><span class="uno">${u.n}</span><span><b>${esc(u.title)}</b><span class="soft small" style="display:block">${esc(u.goal)}</span></span>${c?.best >= 80 ? `<span class="tag good">${c.best}%</span>` : n ? `<span class="tag ${u === cur ? "hear" : ""} num">${n}/${u.items.length}</span>` : icon("next")}</button>`; }).join("")}</div>`);
  on("[data-u]", b => show("course", b.dataset.u));
}
function vUnit(u) {
  const c = S.check[u.id], fresh = u.items.filter(w => !card(w.id));
  page(`<div><button class="back" id="back">${icon("back")}Course</button><div class="head"><h1>${esc(u.title)}</h1><p class="soft">${esc(u.goal)}</p></div></div>
  <div class="card" data-list>
    ${fresh.length ? link("learn", "plus", `Learn the next ${Math.min(5, fresh.length)}`, `${fresh.length} not met yet`) : ""}
    ${link("drill", "grammar", "Pattern drills", esc(u.pattern.title))}
    ${link("dlg", "talk", "Dialogue", esc(u.dialogue.title) + (S.dlg[u.id] ? `, done ${plural(S.dlg[u.id].n, "time")}` : ""))}
    ${link("sprint", "clock", "Speaking sprint", "The same talk three times, faster each round", "say")}
    ${link("talk", "mic", "Talk out loud", "A spoken conversation in this situation, with corrections", "say")}
    ${link("claude", "talk", "Role-play with Claude", "The same situation in writing, in your own Claude", "say")}
    ${link("check", "check", "Checkpoint", c ? `Best ${c.best}%. 80% means the unit is yours` : "15 mixed questions, no help. Aim for 80%")}
  </div>
  <div class="card"><h2>${esc(u.pattern.title)}</h2><p>${esc(u.pattern.rule)}</p>${formsTable(u.pattern)}</div>
  <div class="card"><h2>Words and phrases</h2><div class="words">${u.items.map(wordRow).join("")}</div></div>
  <div class="card"><h2>${esc(u.dialogue.title)}</h2><p class="soft">${esc(u.dialogue.scene)} Tap a line for the English.</p><div>${dialogueLines(u.dialogue)}</div></div>`);
  $("#back").onclick = () => show("course"); wireLines();
  const go = { learn: () => startPractice(freshSteps(fresh.slice(0, 5)), "New words"), drill: () => startPractice(drillSteps(u, 8), "Pattern"), dlg: () => startPractice([dialogueStep(u, true)], "Dialogue"),
    sprint: () => startPractice([{ k: "sprint", u: u.id, ph: "sprint" }], "Sprint"), talk: () => startTalk(u.id), claude: () => askClaude(askTalk(u)),
    check: () => startPractice(checkSteps(u), "Checkpoint", pct => { const r = S.check[u.id] ||= { best: 0 }; r.best = Math.max(r.best, pct); r.last = dayStr(); }) };
  on("[data-go]", b => go[b.dataset.go]());
}

// ---------- one word ----------
function vWord(w, from) {
  const c = card(w.id), when = k => c?.[k] ? `${c[k].due <= dayStr() ? "due now" : "in " + plural(daysBetween(dayStr(), c[k].due), "day")}` : "not yet";
  Sound.stop();
  page(`<div><button class="back" id="back">${icon("back")}Back</button></div><div class="card">${answerBlock(w)}<div class="row">${againBtn(w.ar)}${slowBtn(w.ar)}</div>${soundNotes(w.d)}</div>
  ${inContext(w) ? `<div class="card"><h3>In a sentence</h3>${inContext(w)}</div>` : ""}
  <div class="card"><table class="forms"><tr><td>Understand by ear</td><td>next recall ${when("L")}</td></tr><tr><td>Say it</td><td>next recall ${when("S")}</td></tr></table><button class="btn alt" data-ask="${esc(w.id)}">Ask Claude about this</button></div>`);
  window.scrollTo(0, 0); $("#back").onclick = () => show(...from);
}

// ---------- practice ----------
function vPractice() {
  if (sub === "talk") return vTalk();
  const weak = weakest(12), known = learned(), u = practisedUnit();
  page(`<div class="head"><h1>Practice</h1><p class="soft">Extra work on one skill. These don't move the review dates, except where noted.</p></div>
  <div class="card" data-list>
    ${link("talk", "talk", "Talk out loud", "A spoken conversation in Darija, with corrections", "say")}
    ${link("say", "mic", "Say it", "English to Darija, out loud, words you know", "say")}
    ${link("claude", "book", "Role-play with Claude", "In writing, with the words you know", "say")}
    ${link("sprint", "clock", "Speaking sprint", "One talk in 60, 45, then 30 seconds", "say")}
    ${link("hear", "ear", "Listen and choose", "Words you know, by ear only")}
    ${link("ear", "practice", "Ear training", "7 or h, 9 or k: hear the difference")}
    ${link("drill", "grammar", "Mixed patterns", "Build sentences with every pattern so far")}
    ${link("weak", "weak", "Weak spots", weak.length ? `${plural(weak.length, "item")} you keep missing` : "Nothing yet. Missed items gather here")}
    ${link("ahead", "repeat", "Review ahead", "Tomorrow's recalls, today. This moves their dates")}
  </div>
  <div class="card"><h2>Dialogues</h2><div>${UNITS.map(x => `<button class="link" data-dlg="${x.id}"><span class="uno">${x.n}</span><span><b>${esc(x.dialogue.title)}</b><span class="soft small" style="display:block">${esc(x.dialogue.scene)}</span></span>${S.dlg[x.id] ? `<span class="tag good num">${S.dlg[x.id].n}x</span>` : icon("next")}</button>`).join("")}</div></div>`);
  const test = (list, skill) => shuffle(list).slice(0, 12).map(w => ({ k: "chk", id: w.id, skill, test: true, ph: "check" })), need = fn => known.length < 4 ? toast("Do your first session, then come back here") : fn();
  const go = { talk: () => show("practice", "talk"), say: () => need(() => startPractice(test(known, "S"), "Say it")), hear: () => need(() => startPractice(shuffle(known).slice(0, 12).map(w => ({ k: "mc", id: w.id, ph: "check" })), "Listening")),
    ear: () => startPractice(earSteps(16), "Ear training"), drill: () => { const us = UNITS.filter(x => S.pat[x.id]); us.length ? startPractice(shuffle(us.flatMap(x => x.pattern.drills.map((d, i) => ({ k: buildable(d) && Math.random() < .5 ? "build" : "drill", u: x.id, i, ph: "pattern" })))).slice(0, 12), "Patterns") : startPractice(drillSteps(u, 6), "Pattern"); },
    weak: () => startPractice(shuffle(weak).flatMap(w => [{ k: "chk", id: w.id, skill: "L", test: true, ph: "check" }, { k: "chk", id: w.id, skill: "S", test: true, ph: "check" }]), "Weak spots"),
    ahead: () => startPractice(dueList(addDays(dayStr(), 1)).filter(x => card(x.id)[x.skill]?.last !== dayStr()).slice(0, 40).map(x => ({ k: "rev", ph: "recall", id: x.id, skill: x.skill })), "Review ahead"), sprint: () => startPractice([{ k: "sprint", u: u.id, ph: "sprint" }], "Sprint"), claude: () => askClaude(askTalk(u)) };
  on("[data-go]", b => go[b.dataset.go]()); on("[data-dlg]", b => startPractice([dialogueStep(UNIT[b.dataset.dlg], true)], "Dialogue"));
}

// ---------- words ----------
let hide = "none", query = "", group = "day";
function vWords() {
  page(`<div class="head"><h1>My words</h1><p class="soft">Hide one side and test yourself, on the bus or in a queue.</p></div>
  <div class="seg" role="group" aria-label="What to hide">${[["none", "Show both"], ["en", "Hide English"], ["d", "Hide Darija"]].map(([k, t]) => `<button data-h="${k}" aria-pressed="${hide === k}">${t}</button>`).join("")}</div>
  <div class="seg" role="group" aria-label="Order">${[["day", "By day"], ["weak", "Weakest first"], ["all", "Whole course"]].map(([k, t]) => `<button data-gr="${k}" aria-pressed="${group === k}">${t}</button>`).join("")}</div>
  <input class="search" type="search" id="q" placeholder="Search Darija or English" aria-label="Search" value="${esc(query)}"><div class="card" id="list" style="padding-block:8px"></div>
  <p class="soft small row"><span class="key">hear</span><span class="key s">say</span> A full bar means you'll still know it in a month.</p>`);
  const paint = () => {
    const q = query.trim().toLowerCase(), list = (group === "all" ? ITEMS : learned()).filter(w => !q || (w.d + " " + w.en).toLowerCase().includes(q)), groups = new Map();
    const min = w => Math.min(mem(w.id, "L")?.s || 0, mem(w.id, "S")?.s || 0);
    if (group === "weak") groups.set("", list.sort((a, b) => min(a) - min(b))); else list.forEach(w => { const k = group === "day" ? card(w.id).seen : w.unit; groups.has(k) ? groups.get(k).push(w) : groups.set(k, [w]); });
    const ks = [...groups.keys()]; if (group === "day") ks.sort().reverse();
    const name = k => group === "all" ? `${UNIT[k].n}. ${esc(UNIT[k].title)}` : k === dayStr() ? "Today" : k === addDays(dayStr(), -1) ? "Yesterday" : toDate(k).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    $("#list").innerHTML = ks.map(k => `${k ? `<div class="day">${name(k)} <span class="soft num">${groups.get(k).length}</span></div>` : ""}<div class="words">${groups.get(k).map(wordRow).join("")}</div>`).join("") || `<p class="soft" style="padding:12px 0">${query ? "No match." : "Words appear here by day after your first session."}</p>`;
    if (hide !== "none") $$(hide === "en" ? "#list .en" : "#list .open b").forEach(x => { x.classList.add("masked"); });
  };
  $("#list").addEventListener("click", e => { const b = e.target.closest(".open"), m = b && $(".masked", b); if (m) { m.classList.remove("masked"); e.stopPropagation(); } });
  on("[data-h]", b => { hide = b.dataset.h; vWords(); }); on("[data-gr]", b => { group = b.dataset.gr; vWords(); }); $("#q").oninput = e => { query = e.target.value; paint(); }; paint();
}

// ---------- progress ----------
function vProgress() {
  if (sub === "method") return vMethod(); if (sub === "settings") return vSettings();
  const t = dayStr(), days = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13)), min = days.map(d => Math.round((S.days[d]?.sec || 0) / 60)), top = Math.max(10, ...min), ret = retention();
  const due = Array.from({ length: 7 }, (_, i) => { const d = addDays(t, i); return { d, n: ITEMS.reduce((a, w) => a + ["L", "S"].filter(k => { const m = mem(w.id, k); return m && (i ? m.due === d : m.due <= d); }).length, 0) }; }), dt = Math.max(5, ...due.map(x => x.n));
  const chart = (rows, max) => `<div class="chart">${rows.map(([l, v, full]) => `<div title="${full}"><span class="num">${v || ""}</span><i class="${v ? "" : "zero"}" style="height:${v / max * 72}px"></i>${l}</div>`).join("")}</div>`, wd = d => toDate(d).toLocaleDateString("en-GB", { weekday: "narrow" });
  const ears = EAR.filter(c => S.ear[c.id]?.n);
  page(`<div class="head"><h1>Progress</h1></div>
  <div class="card"><div class="stats"><div><b>${canHear().length}</b><span class="key">understand by ear</span></div><div><b>${canSay().length}</b><span class="key s">can say</span></div><div><b>${learned().length}</b><span>met, of ${ITEMS.length}</span></div><div><b>${ret ? ret.pct + "%" : "–"}</b><span>remembered, 30 days</span></div></div>
    <p class="soft small">An item counts when you should still know it a week from now. ${ret ? "Around 90% remembered is the target. Much higher means you could go faster." : "The remembered score appears after ten reviews."}</p></div>
  <div class="card"><h2>Minutes, last 14 days</h2>${chart(days.map((d, i) => [wd(d), min[i], `${d}: ${min[i]} min`]), top)}</div>
  <div class="card"><h2>Recalls coming up</h2>${chart(due.map((x, i) => [i ? wd(x.d) : "Now", x.n, `${x.d}: ${x.n}`]), dt)}</div>
  ${ears.length ? `<div class="card"><h2>Your ear</h2><table class="forms">${ears.map(c => { const r = S.ear[c.id], p = Math.round(r.ok / r.n * 100); return `<tr><td>${esc(c.labels.join(" / "))}</td><td style="width:60%"><div class="bar" style="margin-top:8px"><i style="width:${p}%"></i></div></td><td class="num" style="text-align:right;padding-right:0">${p}%</td></tr>`; }).join("")}</table><p class="soft small">50% is guessing.</p></div>` : ""}
  <div class="card" data-list>${link("method", "book", "Why it works this way", "The studies behind each part, and how solid they are")}${link("export", "words", "Send my words to Claude", "A file for your Darija Tutor project")}${link("settings", "gear", "Settings and backup", "Session length, Arabic script, moving to another device")}</div>`);
  on("[data-go]", b => b.dataset.go === "export" ? (learned().length ? share(exportText(), `darija-words-${t}.md`, "text/markdown") : toast("No words yet")) : show("progress", b.dataset.go));
}

const METHOD = [
  ["Recall before you see the answer", "Strong evidence", "You always try first, then check. In a review of 242 studies, testing yourself (d = 0.74) beat re-reading (0.47) and underlining (0.44).", "Donoghue & Hattie 2021", "https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full"],
  ["Space it out", "Strong evidence", "The most effective of the ten techniques in the same review (d = 0.85). For languages, 48 experiments found that longer gaps win on later tests. The app predicts when you're about to forget each item and asks then.", "Kim & Webb 2022", "https://eld.bl.uk/catalog/100152978253_0x000001"],
  ["Hearing and saying are two memories", "Our design choice", "Knowing a word when you hear it doesn't mean you can say it. Each item has a separate schedule for hearing and for saying."],
  ["Train the ear on sounds you don't have yet", "Strong evidence", "Across 79 studies, short listen-and-choose training gave large gains (g = 0.92, or 0.71 after correcting for publication bias), and they lasted. It carried over less well to new voices, so more voices help.", "Meta-analysis of phonetic training", "https://www.cambridge.org/core/product/6ABB8C1F32D88D53EA8D05A4565E76F6/core-reader"],
  ["Learn the pattern, then use it", "Good evidence", "A meta-analysis of 34 studies found that explaining a rule works better than leaving you to guess it. One short rule per unit, then you produce sentences with it.", "Goo et al. 2015", "https://www.degruyterbrill.com/document/doi/10.1075/sibil.48.18goo/html"],
  ["Same talk, less time", "Promising, small studies", "Repeating the same talk with a shrinking clock made people pause less, and it carried over to new topics weeks later. It trains fluency, not accuracy, so get corrections separately.", "de Jong & Perfetti 2011", "https://www.lrdc.pitt.edu/perfettilab/pubpdfs/de%20Jong%20Language%20Learning.pdf"],
  ["Speak along with the voice", "Promising", "A review of 44 studies found that shadowing seems to help rhythm, fluency and being understood. For single sounds it is unclear, which is why ear training is separate.", "Whitworth 2024", "https://ora.ox.ac.uk/objects/uuid:3104cae1-3a6b-400a-b173-de44384238d2"],
  ["Talk with someone", "Strong evidence", "Two meta-analyses found large gains from real back-and-forth conversation. An app can't replace that. Use Talk out loud for practice, and any Moroccan who will talk to you.", "Loewen & Sato 2018", "https://www.cambridge.org/core/product/78A156EE200F744F5978F99BFB073DBE/core-reader"],
  ["Guess first on new words", "Mixed evidence", "Guessing before you see the meaning helps you recognise a word later, but in some studies did not help link word and meaning. It takes seconds, so the app keeps it.", "Seabrooke et al. 2021", "https://link.springer.com/article/10.3758/s13421-021-01218-6"],
];
function vMethod() {
  page(`<div><button class="back" id="back">${icon("back")}Progress</button><div class="head"><h1>Why it works this way</h1><p class="soft">What the research supports, and how sure it is. In these studies, 0.2 is a small effect, 0.5 medium and 0.8 large.</p></div></div>
  <div class="card">${METHOD.map(([t, lv, x, src, url]) => `<div class="method"><div class="row between"><h2>${t}</h2><span class="tag ${/Strong|Good/.test(lv) ? "good" : /Promising/.test(lv) ? "hear" : ""}">${lv}</span></div><p>${x}</p>${url ? `<p class="small"><a href="${url}" target="_blank" rel="noopener">${src}</a></p>` : ""}</div>`).join("")}</div>
  <div class="card"><h2>What to expect</h2><p>Following about 95% of everyday talk takes roughly 3,000 word families in English (<a href="https://nottingham-repository.worktribe.com/OutputFile/748317" target="_blank" rel="noopener">van Zeeland & Schmitt</a>). This course has ${ITEMS.length} items: enough to handle daily situations and start real conversations, which is where the rest comes from.</p><p>Short daily sessions work better than one long one at the weekend, because of the spacing.</p></div>`);
  $("#back").onclick = () => show("progress");
}

function exportText() {
  const by = {}; learned().forEach(w => (by[card(w.id).seen] ||= []).push(w)); const weak = weakest(20);
  let o = `# My Darija words\nExported ${dayStr()}. ${learned().length} met, ${canHear().length} solid by ear, ${canSay().length} solid when speaking.\n`;
  if (weak.length) o += `\n## Words I keep forgetting\n` + weak.map(w => `- ${w.d} (${w.ar}) = ${w.en}`).join("\n") + "\n";
  Object.keys(by).sort().forEach(d => { o += `\n## Learned ${d}\n` + by[d].map(w => `- ${w.d} (${w.ar}) = ${w.en} [${level(w.id)}]`).join("\n") + "\n"; });
  return o;
}
async function share(text, name, type) {
  const f = new File([text], name, { type });
  if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function theme() { const m = S.settings.theme, dark = m === "dark" || m === "auto" && matchMedia("(prefers-color-scheme: dark)").matches; document.documentElement.dataset.theme = dark ? "dark" : "light"; $("meta[name=theme-color]").content = dark ? "#0e1220" : "#f4f6fa"; }
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", theme);
function vSettings() {
  const s = S.settings;
  page(`<div><button class="back" id="back">${icon("back")}Progress</button><h1>Settings</h1></div>
  <div class="card"><label class="switch">Show Arabic script <input type="checkbox" id="sAr" ${s.showAr ? "checked" : ""}></label><label class="switch">Offer to record my voice <input type="checkbox" id="sMic" ${s.mic ? "checked" : ""}></label><p class="soft small">Recordings stay on this device and are deleted when you move on. Talk out loud is the exception: it sends your voice to Google.</p>
    <div class="field"><label for="sTheme">Appearance</label><select id="sTheme"><option value="auto">Same as the device</option><option value="light">Light</option><option value="dark">Dark</option></select></div>
    <div class="field"><label for="sUrl">Link to my Claude project</label><input type="url" id="sUrl" placeholder="https://claude.ai/project/..." value="${esc(s.claudeUrl)}"><span class="soft small">Open your Darija Tutor project, copy its address and paste it here. Empty opens a new chat.</span></div></div>
  <div class="card"><h2>Backup</h2><p class="soft">Progress lives on this device only. To move it to your phone or PC, save a file here and restore it there.</p><div class="row"><button class="btn alt" id="bk">Save backup</button><button class="btn alt" id="rs">Restore backup</button><input type="file" id="rsFile" accept=".json,application/json" hidden></div></div>
  <p class="soft small">Version ${APP_VERSION}. Word voices made with ElevenLabs, conversations with Google Gemini. Spellings checked against the <a href="https://github.com/darija-open-dataset/dataset" target="_blank" rel="noopener">Darija Open Dataset</a>.</p>`);
  $("#back").onclick = () => show("progress"); $("#sTheme").value = s.theme;
  $("#sTheme").onchange = e => { s.theme = e.target.value; save(); theme(); }; $("#sAr").onchange = e => { s.showAr = e.target.checked; save(); }; $("#sMic").onchange = e => { s.mic = e.target.checked; save(); };
  $("#sUrl").onchange = e => { const v = e.target.value.trim(); if (v && !/^https:\/\//.test(v)) return toast("The link should start with https://"); s.claudeUrl = v; save(); toast("Saved"); };
  $("#bk").onclick = () => share(JSON.stringify(S), `darija-backup-${dayStr()}.json`, "application/json"); $("#rs").onclick = () => $("#rsFile").click();
  $("#rsFile").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (typeof d.cards !== "object" || typeof d.days !== "object") throw 0; if (!confirm("Replace the progress on this device with this backup?")) return;
      S = d.v === 2 ? fill(d) : fromV1(d); save(); theme(); toast("Backup restored"); show("today"); } catch (_) { toast("That file isn't a Darija backup"); }
  };
}

// ---------- start ----------
$("#tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) show(b.dataset.tab); });
$$("#tabs [data-tab]").forEach(b => b.insertAdjacentHTML("afterbegin", icon(b.dataset.tab)));
theme(); save(); show("today");
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (R) { clock(); persist(); } } else { stepStart = Date.now(); if (!R && tab === "today") vToday(); } });

// offline use and automatic updates
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").then(r => r.update()).catch(() => {});
  const had = !!navigator.serviceWorker.controller; let done = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !done && !R) { done = true; location.reload(); } });
  navigator.serviceWorker.ready.then(r => r.active?.postMessage("fill-audio"));
}
