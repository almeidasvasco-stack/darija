// Small shared pieces of interface.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ICONS = {
  today: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', course: '<path d="M4 5h6a2 2 0 012 2v13a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v13a2 2 0 012-2h6z"/>',
  practice: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/>', words: '<path d="M5 6h14M5 12h14M5 18h9"/>', progress: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor"/>',
  ear: '<path d="M7 10a5 5 0 0110 0c0 4-4 4-4 8a2.5 2.5 0 01-4.500 1.500M10 10a2 2 0 014 0c0 1.600-1.500 2-1.500 3.500"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0012 0M12 17v4"/>', grammar: '<rect x="4" y="5" width="7" height="6" rx="1"/><rect x="13" y="5" width="7" height="6" rx="1"/><rect x="8" y="14" width="8" height="6" rx="1"/>',
  talk: '<path d="M4 5h13v9H9l-5 4zM20 9v10l-3-3h-5"/>', clock: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.500 2M10 3h4"/>', repeat: '<path d="M5 11a7 7 0 0112-4l2 2M19 5v4h-4M19 13a7 7 0 01-12 4l-2-2M5 19v-4h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', weak: '<path d="M12 4l9 16H3zM12 10v4M12 17v.100"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', next: '<path d="M9 5l7 7-7 7"/>', back: '<path d="M15 5l-7 7 7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', book: '<path d="M6 4h12v16H6zM9 8h6M9 12h6"/>',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 2800); }
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const arLine = ar => S.settings.showAr ? `<div class="ar" lang="ar">${esc(ar)}</div>` : "";
const playBtn = (ar, label = "Play") => hasAudio(ar) ? `<button class="ib" data-play="${esc(ar)}" aria-label="${label}">${icon("play")}</button>` : "";
const slowBtn = ar => hasAudio(ar) ? `<button class="btn alt sm" data-play="${esc(ar)}" data-slow="1">Slow</button>` : "";
const againBtn = ar => hasAudio(ar) ? `<button class="btn alt sm" data-play="${esc(ar)}">${icon("play")}Play <kbd>R</kbd></button>` : "";
function soundNotes(d) {
  const t = d.toLowerCase(), f = SOUNDS.filter(s => t.includes(s.sym)); if (!f.length) return "";
  return `<div class="sounds">${f.map(s => `<div><b>${s.sym}</b> ${esc(s.how)}</div>`).join("")}</div>`;
}
const gauge = id => { const v = k => Math.round(Math.min(1, Math.log1p(mem(id, k)?.s || 0) / Math.log1p(30)) * 100); return `<span class="gauge" role="img" aria-label="Hear ${v("L")}%, say ${v("S")}%"><i style="--v:${v("L")}%"></i><i style="--v:${v("S")}%"></i></span>`; };

// ---------- Ask Claude ----------
// Opens the learner's own Claude (their plan, no API cost) with the question on the clipboard.
function askClaude(text) {
  const go = () => window.open(S.settings.claudeUrl || "https://claude.ai/new", "_blank");
  const copied = navigator.clipboard?.writeText(text);
  if (!copied) { prompt("Copy this, then paste it into Claude:", text); return go(); }
  copied.then(() => { toast("Copied. Paste it into Claude."); setTimeout(go, 700); }, () => { prompt("Copy this, then paste it into Claude:", text); go(); });
}
const RULES = "Use Moroccan Darija only (not standard Arabic), written in Latin letters with 3, 7, 9, kh, gh, sh.";
const askWord = w => `Darija: "${w.d}" (${w.ar}) = ${w.en}.\nExplain how to pronounce it, when Moroccans really use it, and give 3 short everyday examples with English. Tell me if the spelling or meaning in my app is wrong. ${RULES}`;
function askTalk(u) {
  const known = learned().map(w => w.d);
  return `Let's have a spoken-style conversation in Moroccan Darija. ${RULES}\nSituation: ${u.dialogue.scene} My task: ${u.sprint.task}\n` +
    `Rules: you play the other person. One short sentence at a time, then wait for me. Stay close to words I know, plus at most one new word per message, with its meaning in brackets. If I make a mistake, repeat my sentence correctly in one line, then carry on. If I write in English, help me say it in Darija. After about 10 turns, stop and list my 3 most useful corrections.\n` +
    `Words I know (${known.length}): ${known.slice(-150).join(", ") || "none yet, I'm starting from zero"}.\nStart now with a greeting.`;
}

document.addEventListener("click", e => {
  const p = e.target.closest("[data-play]"); if (p) { Sound.play(p.dataset.play, { slow: !!p.dataset.slow, voice: p.dataset.voice, file: p.dataset.file }); return; }
  const a = e.target.closest("[data-ask]"); if (a) askClaude(askWord(BY_ID[a.dataset.ask]));
});
