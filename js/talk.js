// Spoken conversations. The app talks straight to Google's Gemini Live with the learner's own key.
// The key stays in this browser: it is never in the code, the backup file or the saved progress.
const Google = (() => {
  const KEY = "darija.google", BASE = "https://generativelanguage.googleapis.com/v1beta/";
  const LIVE = ["gemini-4-live", "gemini-live-1"];                                             // the first has a free tier
  const TEXT = ["gemini-helium", "gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.5-flash-lite"];
  let conf = null; try { conf = JSON.parse(localStorage.getItem(KEY)); } catch (_) { /* no key yet */ }
  const keep = c => { conf = c; try { c ? localStorage.setItem(KEY, JSON.stringify(c)) : localStorage.removeItem(KEY); } catch (_) { /* private mode: lasts until the app closes */ } };
  const fail = (code, detail = "") => Object.assign(new Error(detail || code), { code });
  const codeOf = (status, text) => /api key|API_KEY|unauthenticated|leaked/i.test(text) || status === 401 ? "key" : status === 429 || /quota|exhausted|rate limit/i.test(text) ? "limit" : status === 404 ? "model" : status === 403 ? "denied" : "service";
  async function call(path, body, key = conf?.key, signal) {
    let r; try { r = await fetch(BASE + path, { method: body ? "POST" : "GET", headers: { "x-goog-api-key": key, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body && JSON.stringify(body), signal }); }
    catch (e) { throw e.name === "AbortError" ? e : fail("offline"); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw fail(codeOf(r.status, JSON.stringify(j.error || "")), j.error?.message); return j;
  }
  async function connect(key) {
    const names = new Set(); let page = "";
    for (let n = 0; n < 5; n++) { const j = await call("models?pageSize=1000" + (page && "&pageToken=" + encodeURIComponent(page)), null, key); (j.models || []).forEach(m => names.add(m.name.replace("models/", ""))); page = j.nextPageToken; if (!page) break; }
    const live = LIVE.find(m => names.has(m)); if (!live) throw fail("model", "This key has no access to a live voice model.");
    const text = TEXT.filter(m => names.has(m)); keep({ key, live, text: text.length ? text : TEXT });
  }
  // One question with a JSON answer. A model that is gone or used up for today hands over to the next.
  async function ask(parts, schema, signal) {
    let last; for (const m of conf.text) {
      try {
        const j = await call(`models/${m}:generateContent`, { contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", responseSchema: schema } }, conf.key, signal);
        return JSON.parse((j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join(""));
      } catch (e) { if (e.name === "AbortError" || e.code === "key" || e.code === "offline") throw e; last = e.code ? e : fail("service", "The answer could not be read."); }
    }
    throw last;
  }
  const url = () => `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(conf.key)}`;
  return { connect, ask, url, fail, codeOf, forget: () => keep(null), get ready() { return !!conf; }, get live() { return conf?.live; } };
})();
const TALK_ERRORS = {
  key: "Google didn't accept the key. Copy it again from Google AI Studio.", limit: "Google's free limit is used up for now. Wait a minute and try again. If it keeps happening, the daily limit is reached and it opens again tomorrow.",
  offline: "No connection. Conversations need the internet.", model: "This key can't use Google's live voice.", denied: "Google refused this key. Check in Google AI Studio that it is active and allowed to use the Gemini API.",
  mic: "The microphone is blocked. Allow it for this app in your browser or phone settings.", service: "Google's voice service didn't answer. Try again in a moment.",
};
const talkError = e => TALK_ERRORS[e.code] || TALK_ERRORS.service;

// ---------- sound in and out, as raw samples ----------
const PCM = (() => {
  let ctx = null, node = null, stream = null, src = null, at = 0, playing = new Set(), token = 0;
  const route = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (_) { /* only Safari has this */ } };
  const WORKLET = `registerProcessor("tap", class extends AudioWorkletProcessor { process(i) { const c = i[0][0]; if (c) this.port.postMessage(c.slice(0)); return true; } });`;
  // Must run inside a tap, or iPhones keep the sound off.
  function unlock() { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== "running") ctx.resume().catch(() => {}); return ctx; }
  async function start(onChunk, onLevel) {
    const my = ++token; hush(); unlock(); route("play-and-record");
    let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (_) { route("playback"); throw Google.fail("mic"); }
    if (my !== token) return s.getTracks().forEach(t => t.stop());
    stream = s;
    if (!ctx.tapReady) { const u = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" })); await ctx.audioWorklet.addModule(u); URL.revokeObjectURL(u); ctx.tapReady = true; }
    if (my !== token) return;
    const down = downsampler(ctx.sampleRate, 16000); src = ctx.createMediaStreamSource(s); node = new AudioWorkletNode(ctx, "tap", { numberOfOutputs: 0 });
    node.port.onmessage = e => { if (my !== token) return; let top = 0; for (const v of e.data) top = Math.max(top, Math.abs(v)); onLevel(top); const out = down(e.data); if (out.length) onChunk(out); };
    src.connect(node);
  }
  // Closing the microphone each time brings iPhone sound back from the earpiece to the speaker.
  function stop() { token++; src?.disconnect(); if (node) node.port.onmessage = null; stream?.getTracks().forEach(t => t.stop()); src = node = stream = null; route("playback"); }
  function play(samples) {
    if (!samples.length) return; unlock(); const b = ctx.createBuffer(1, samples.length, 24000), ch = b.getChannelData(0); for (let i = 0; i < samples.length; i++) ch[i] = samples[i] / 32768;
    const n = ctx.createBufferSource(); n.buffer = b; n.connect(ctx.destination); at = Math.max(at, ctx.currentTime + .08); n.start(at); at += b.duration; playing.add(n); n.onended = () => playing.delete(n);
  }
  function hush() { playing.forEach(n => { n.onended = null; try { n.stop(); } catch (_) { /* already ended */ } }); playing.clear(); at = 0; }
  return { unlock, start, stop, play, hush, release: () => route("auto"), get left() { return ctx && playing.size ? Math.max(0, at - ctx.currentTime) : 0; } };
})();
// Averages the samples that fall into each output sample. State carries over between blocks.
function downsampler(from, to) {
  const step = from / to; let sum = 0, n = 0, pos = 0;
  return input => { const out = []; for (const v of input) { sum += v; n++; pos++; if (pos >= step) { pos -= step; out.push(Math.max(-32768, Math.min(32767, Math.round(sum / n * 32767)))); sum = n = 0; } } return Int16Array.from(out); };
}
const toB64 = i16 => { const u = new Uint8Array(i16.buffer, i16.byteOffset, i16.byteLength); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const fromB64 = b => { const s = atob(b), u = new Uint8Array(s.length & ~1); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new Int16Array(u.buffer); };
const joinPcm = list => { const out = new Int16Array(list.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of list) { out.set(x, i); i += x.length; } return out; };
function wav(pcm, rate) {
  const b = new ArrayBuffer(44 + pcm.byteLength), v = new DataView(b), str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + pcm.byteLength, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, pcm.byteLength, true);
  new Int16Array(b, 44).set(pcm); return new Uint8Array(b);
}

// ---------- what the AI is told ----------
const FREE_TALK = { id: "free", title: "Free talk", scene: "A friend in Morocco asks about your day and your life.", task: "Talk about whatever you like." };
const talkScene = id => id === "free" ? FREE_TALK : { id, title: UNIT[id].dialogue.title, scene: UNIT[id].dialogue.scene, task: UNIT[id].sprint.task };
const talkUnit = id => UNIT[id] || practisedUnit();
const nameOf = w => `${w.d} (${w.ar}) = ${w.en}`;
const oldFixes = n => S.talks.flatMap(t => t.fixes || []).slice(-n);
function talkPrompt(id, before) {
  const sc = talkScene(id), known = learned(), n = known.length, focus = [...new Set([...weakest(4), ...talkUnit(id).items.filter(w => card(w.id)).slice(-6)])], fixes = oldFixes(5);
  const size = n < 40 ? "The learner is a complete beginner. Use at most 5 words per line and only everyday phrases." : n < 150 ? "The learner is a beginner. Use at most 8 words per line and simple present, past and future." : "The learner knows the basics. Use one or two natural sentences of everyday speech.";
  return [`You are a friendly Moroccan from Casablanca having a spoken conversation with someone who is learning Moroccan Darija. You are their practice partner.`,
    `LANGUAGE. Speak only Moroccan Darija, the way people really talk in Casablanca, with a Moroccan accent. Never use Modern Standard Arabic, Egyptian, Levantine or Gulf Arabic. Say "daba", "bzzaf", "wakha", "shno", "fin", "3lash", "dyali", "bghit", "kan-" for the present and "ghadi" for the future. French words that Moroccans use every day are fine. Address the learner as a ${S.settings.nti ? "woman (nti)" : "man (nta)"}.`,
    `SITUATION. ${sc.scene} You play the other person. The learner's goal: ${sc.task}`,
    `LEVEL. ${size} Speak slowly and clearly. Use at most one word per line that the learner may not know.`,
    `HOW TO HELP. Say one line, end it with something easy to answer, then stop. If the learner makes a mistake, say their sentence correctly as a natural part of your reply, then carry on. Don't lecture. If they use English or another language, say the Darija for it and ask them to repeat it. If you did not understand, say so in Darija and ask them to say it again. Never pretend that you understood. After about ten exchanges, bring the conversation to a natural goodbye.`,
    known.length ? `WORDS THE LEARNER KNOWS (stay close to these): ${shuffle(known).slice(0, 120).map(w => `${w.d} (${w.ar})`).join(", ")}.` : `The learner knows no words yet. Start with "salam" and "labas?" and help them answer.`,
    focus.length ? `GET THE LEARNER TO USE THESE, without naming them: ${focus.map(nameOf).join("; ")}.` : "", fixes.length ? `EARLIER MISTAKES, give a chance to get these right: ${fixes.map(f => `${f.better} (${f.en})`).join("; ")}.` : "",
    before ? `THE CONVERSATION SO FAR (the line dropped, so continue from here and don't greet again):\n${before}` : ""].filter(Boolean).join("\n\n");
}
const LATIN = "Write Darija in Latin letters the way Moroccans text: 3 for ع, 7 for ح, 9 for ق, kh, gh, sh. Never standard Arabic.";
const str = { type: "STRING" }, obj = p => ({ type: "OBJECT", properties: p, required: Object.keys(p) }), arr = items => ({ type: "ARRAY", items });

// ---------- the conversation ----------
let T = null;   // { id, lines, ws, open, queue, state, ... } while a conversation is on
const talkText = (t = T) => t.lines.filter(l => l.text).map(l => `${l.me ? "Learner" : "You"}: ${l.text.trim()}`).join("\n");
function stopTalk() { if (!T) return; const t = T; T = null; clearInterval(t.timer); clearTimeout(t.wait); PCM.stop(); PCM.hush(); PCM.release(); if (t.ws) { t.ws.onclose = null; t.ws.close(1000); } t.abort.abort(); t.urls.forEach(u => URL.revokeObjectURL(u)); }

function startTalk(id) {
  if (!Google.ready) { closeRun(); return show("practice", "talk"); }
  PCM.unlock(); const steps = [{ k: "talk", t: id, ph: "talk" }];
  if (R) { R = { steps, i: 0, title: "Conversation", ok: 0, n: 0, missed: {}, fresh: [], sec: 0 }; renderStep(); } else startPractice(steps, "Conversation");   // from the end of a session it takes over the open screen
}
function stepTalk(s) {
  stopTalk(); const sc = talkScene(s.t);
  const t = T = { id: s.t, lines: [], ws: null, open: false, queue: [], state: "wait", drop: false, busy: false, abort: new AbortController(), urls: [], since: Date.now(), hint: null };
  draw(`<div class="talk"><div><div class="cue say">Conversation</div><h1>${esc(sc.title)}</h1><p class="soft">${esc(sc.scene)} ${esc(sc.task)}</p></div><div id="lines" class="lines" aria-live="polite"></div><div id="hint"></div></div>`,
    `<div class="talkbar"><button class="btn alt sm" id="help">What can I say?</button><button class="btn alt sm" id="easy">Simpler</button><button class="btn alt sm" id="end">Finish</button></div><p class="talkstate" id="tstate" role="status"></p><button class="btn wide talkbtn" id="tap"></button>`, { go: () => tapTalk() });
  $("#tap").onclick = () => tapTalk(); $("#help").onclick = hintTalk; $("#end").onclick = () => endTalk();
  $("#easy").onclick = () => { if (T.state !== "you") return; say("(The learner did not follow. Say your last line again in easier words, slowly, in Darija only.)"); setTalk("wait"); };
  t.timer = setInterval(() => { if (T === t && t.state === "ai" && !t.busy && !PCM.left) setTalk("you"); }, 120);
  setTalk("wait"); say("(Start the conversation now with your first line.)");
}
const TALK_STATES = { wait: ["Connecting", "mic", "Please wait"], think: ["Thinking", "mic", "Please wait"], ai: ["Listen", "mic", "Answer now"], you: ["Your turn. Take your time.", "mic", "Tap to talk"], rec: ["Listening. Pauses are fine.", "check", "Tap when you're done"], error: ["", "repeat", "Try again"] };
function setTalk(state, msg) {
  const t = T; if (!t) return; t.state = state; clearTimeout(t.wait); const [txt, ic, label] = TALK_STATES[state], b = $("#tap"); if (!b) return;
  $("#tstate").textContent = msg || (state === "wait" && t.lines.length ? "One moment" : txt); b.innerHTML = `${icon(ic)}<span>${label}</span><kbd>space</kbd>`; b.disabled = state === "wait" || state === "think"; b.className = `btn wide talkbtn ${state}`; b.style.setProperty("--lv", 0);
  $("#help").disabled = state !== "you" || !t.lines.some(l => !l.me); $("#easy").disabled = $("#help").disabled; $("#end").textContent = t.lines.some(l => l.me) ? "Finish" : "Leave";
  if (state === "wait" || state === "think") t.wait = setTimeout(() => T === t && talkFailed(Google.fail("service")), 25000);
}
function talkFailed(e) { const t = T; if (!t) return; PCM.stop(); if (t.ws) { t.ws.onclose = null; t.ws.close(); } t.ws = null; t.open = false; t.queue = []; t.busy = false; t.err = e; setTalk("error", talkError(e)); }

function connectTalk() {
  const t = T; if (t.ws) return; const ws = t.ws = new WebSocket(Google.url()); ws.binaryType = "arraybuffer"; const live = () => T === t && t.ws === ws;
  ws.onopen = () => ws.send(JSON.stringify({ setup: { model: "models/" + Google.live, generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } } }, systemInstruction: { parts: [{ text: talkPrompt(t.id, talkText(t)) }] },
    realtimeInputConfig: { automaticActivityDetection: { disabled: true } }, inputAudioTranscription: {}, outputAudioTranscription: {} } }));
  ws.onmessage = e => { if (!live()) return; let m; try { m = JSON.parse(typeof e.data === "string" ? e.data : new TextDecoder().decode(e.data)); } catch (_) { return; } if (m.setupComplete) { t.open = true; t.queue.splice(0).forEach(x => ws.send(x)); } if (m.serverContent) heard(m.serverContent); };
  // Google closes a quiet line after two minutes. That is normal: the next turn opens a new one with the story so far.
  ws.onclose = e => {
    if (!live()) return; const wasOpen = t.open; t.ws = null; t.open = false; t.busy = false; t.drop = false;
    if (!wasOpen || t.state === "think" || t.state === "wait") return talkFailed(Google.fail(navigator.onLine === false ? "offline" : Google.codeOf(0, e.reason || ""), e.reason));
    if (t.state === "rec") { t.queue = t.sent.slice(); if (t.sent.length) connectTalk(); }
  };
}
function out(msg) { const x = JSON.stringify(msg); if (T.open) T.ws.send(x); else { T.queue.push(x); connectTalk(); } if (T.state === "rec") T.sent.push(x); }
const say = text => out({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: true } });

function heard(c) {
  const t = T, last = t.lines.at(-1);
  if (c.inputTranscription?.text) { const l = t.lines.findLast(l => l.me); if (l) l.text += c.inputTranscription.text; }
  if (t.drop) { if (c.interrupted || c.turnComplete) { t.drop = false; t.busy = false; } return; }
  const audio = (c.modelTurn?.parts || []).filter(p => /^audio\//.test(p.inlineData?.mimeType || "")).map(p => fromB64(p.inlineData.data)).filter(x => x.length > 2), text = c.outputTranscription?.text;
  if (audio.length || text) {
    let l = last; if (!l || l.me || l.done) { l = { me: false, text: "", pcm: [], done: false }; t.lines.push(l); paintTalk(); }
    if (text) l.text += text; if (audio.length) { t.busy = true; audio.forEach(a => { l.pcm.push(a); PCM.play(a); }); if (t.state !== "ai") setTalk("ai"); }
  }
  if (c.interrupted) { PCM.hush(); if (last && !last.me) last.done = true; t.busy = false; }
  if (c.turnComplete) { t.busy = false; const l = t.lines.at(-1); if (l && !l.me) l.done = true; clock(); save(); if (t.state === "think" || t.state === "wait") setTalk("you"); paintTalk(); }
}
async function tapTalk() {
  const t = T; if (!t) return; PCM.unlock();
  if (t.state === "error") { const e = t.err; if (e?.code === "key") { closeRun(); return show("practice", "talk"); } if (t.lines.length) return setTalk("you"); setTalk("wait"); return say("(Start the conversation now with your first line.)"); }
  if (t.state === "rec") return doneTalking();
  if (t.state !== "you" && t.state !== "ai") return;
  Sound.stop(); PCM.hush(); if (t.busy) t.drop = true; const prev = t.lines.at(-1); if (prev && !prev.me) prev.done = true;
  t.sent = []; t.hold = []; t.pcm = []; t.count = 0; t.peak = 0; t.hint = null; $("#hint").innerHTML = ""; setTalk("rec"); connectTalk();
  let pack = [], n = 0;
  const flush = () => { if (!n) return; const x = joinPcm(pack); pack = []; n = 0; t.pcm.push(x); t.count += x.length; const m = { realtimeInput: { audio: { mimeType: "audio/pcm;rate=16000", data: toB64(x) } } };
    // A tap by accident sends nothing: the turn opens after a third of a second.
    if (t.hold) { t.hold.push(m); if (t.count >= 5300) { const h = t.hold; t.hold = null; out({ realtimeInput: { activityStart: {} } }); h.forEach(out); } } else out(m); };
  t.flush = flush;
  try { await PCM.start(x => { if (T !== t || t.state !== "rec") return; pack.push(x); n += x.length; if (n >= 1600) flush(); if (t.count > 16000 * 60) doneTalking(); }, v => { t.peak = Math.max(t.peak, v); $("#tap")?.style.setProperty("--lv", Math.min(1, v * 2).toFixed(2)); }); }
  catch (e) { if (T === t) talkFailed(e.code ? e : Google.fail("mic")); }
}
function doneTalking() {
  const t = T; t.flush(); PCM.stop();
  if (t.hold) { toast("That was very short. Tap, speak, then tap again."); return setTalk("you"); }
  out({ realtimeInput: { activityEnd: {} } });
  if (t.peak < .01) toast("I heard almost nothing. Is the microphone covered or muted?");
  t.lines.push({ me: true, text: "", pcm: t.pcm, done: true }); t.pcm = []; setTalk("think"); paintTalk();
}

function lineUrl(l) { if (!l.url) { l.url = URL.createObjectURL(new Blob([wav(joinPcm(l.pcm), l.me ? 16000 : 24000)], { type: "audio/wav" })); T.urls.push(l.url); } return l.url; }
function paintTalk() {
  const t = T, box = $("#lines"); if (!t || !box) return;
  box.innerHTML = t.lines.map((l, i) => l.me ? `<div class="say1 me"><button class="btn rec sm" data-hear="${i}">${icon("play")}You, ${Math.max(1, Math.round(joinPcm(l.pcm).length / 16000))} s</button></div>`
    : `<div class="say1">${l.tr ? `<b>${esc(l.tr.latin)}</b>${arLine(l.text.trim())}<span class="soft">${esc(l.tr.en)}</span>` : ""}<div class="row">${l.done ? `<button class="btn alt sm" data-hear="${i}">${icon("play")}Again</button><button class="btn alt sm" data-hear="${i}" data-slow="1">Slow</button>${l.tr ? "" : `<button class="btn alt sm" data-tr="${i}" ${l.wait ? "disabled" : ""}>${l.wait ? "One moment" : "Show the words"}</button>`}` : `<span class="soft">Speaking</span>`}</div></div>`).join("");
  $$("[data-hear]", box).forEach(b => b.onclick = () => { if (T.state === "rec") return; PCM.hush(); Sound.src(lineUrl(t.lines[+b.dataset.hear]), b.dataset.slow ? .7 : 1); });
  $$("[data-tr]", box).forEach(b => b.onclick = () => showWords(t.lines[+b.dataset.tr]));
  $(".rmain").scrollTop = 1e6;
}
async function showWords(l) {
  const t = T; l.wait = true; paintTalk();
  try { if (!l.text.trim()) throw Google.fail("service"); l.tr = await Google.ask([{ text: `This is an automatic transcript of a line spoken in Moroccan Darija: "${l.text.trim()}"\nReturn it in Latin letters and its meaning in plain English. ${LATIN}` }], obj({ latin: str, en: str }), t.abort.signal); }
  catch (e) { if (e.name !== "AbortError") toast(l.text.trim() ? talkError(e) : "No text for this line. Listen to it again."); }
  l.wait = false; if (T === t) paintTalk();
}
async function hintTalk() {
  const t = T; if (t.state !== "you") return; const box = $("#hint"), n = t.lines.length; box.innerHTML = `<p class="soft">Finding two easy answers</p>`; $(".rmain").scrollTop = 1e6;
  try {
    const known = learned().slice(-120).map(w => w.d).join(", "), sc = talkScene(t.id);
    const r = await Google.ask([{ text: `A beginner is practising spoken Moroccan Darija. Situation: ${sc.scene} Their goal: ${sc.task}\nConversation so far:\n${talkText(t)}\n\nGive two short, different things the learner could say next, at most 6 words each, as a ${S.settings.nti ? "woman" : "man"} would say them. Prefer words they know: ${known || "none yet"}. "ar" is the same line in Arabic script. ${LATIN}` }], arr(obj({ latin: str, ar: str, en: str })), t.abort.signal);
    if (T !== t || t.lines.length !== n || t.state !== "you") return;
    box.innerHTML = `<div class="card" data-list><div class="soft small">You could say</div>${r.slice(0, 2).map(x => `<div><b>${esc(x.latin)}</b>${arLine(x.ar)}<div class="soft small">${esc(x.en)}</div></div>`).join("")}</div>`; $(".rmain").scrollTop = 1e6;
  } catch (e) { if (e.name !== "AbortError" && T === t) { box.innerHTML = ""; toast(talkError(e)); } }
}

// ---------- the review ----------
const REVIEW = obj({ good: str, fixes: arr(obj({ heard: str, better: str, ar: str, en: str, why: str })), words: arr(obj({ latin: str, ar: str, en: str })) });
function reviewParts(t) {
  const parts = [{ text: `You are a careful teacher of Moroccan Darija. Below is a spoken practice conversation. The learner's turns come as audio. The transcripts are automatic and often wrong, so trust the audio.\nReturn:\n"good": one specific thing the learner did well, in one plain English sentence.\n"fixes": at most 3 corrections that matter most, only where you clearly heard a mistake. An empty list is fine. "heard" is what they said, "better" is how a Moroccan would say it, "ar" is "better" in Arabic script, "en" its meaning, "why" one short plain English sentence.\n"words": at most 4 useful words or phrases from this conversation that are not in the known list.\n${LATIN}\nKnown list: ${learned().slice(-200).map(w => w.d).join(", ") || "empty"}\n\nConversation:` }];
  let room = 16000 * 180; const mine = t.lines.filter(l => l.me), keep = new Set(); for (const l of mine.slice().reverse()) { const n = joinPcm(l.pcm).length; if (n > room) break; room -= n; keep.add(l); }   // the last three minutes of speech
  for (const l of t.lines) { parts.push({ text: `${l.me ? "Learner" : "Partner"} (transcript): ${l.text.trim() || "none"}` }); if (keep.has(l)) { const w = wav(joinPcm(l.pcm), 16000); parts.push({ inlineData: { mimeType: "audio/wav", data: toB64(w) } }); } }
  return parts;
}
async function endTalk() {
  const t = T; if (!t) return; if (t.state === "rec") PCM.stop(); if (!t.lines.some(l => l.me)) return closeRun();
  clearInterval(t.timer); clearTimeout(t.wait); PCM.hush(); Sound.stop(); if (t.ws) { t.ws.onclose = null; t.ws.close(1000); t.ws = null; } t.open = false; t.state = "review"; clock();
  const rec = t.rec ||= { date: dayStr(), id: t.id, turns: t.lines.filter(l => l.me).length, sec: Math.round((Date.now() - t.since) / 1000), fixes: [], words: [] };
  if (!t.saved) { t.saved = true; S.talks.push(rec); S.talks = S.talks.slice(-40); save(); }
  const foot = `<button class="btn wide" id="ok">Done <kbd>space</kbd></button>`, again = i => `<button class="btn rec sm" data-hear="${i}">${icon("play")}${t.lines.filter((l, n) => l.me && n <= i).length}</button>`;
  const head = `<h1>Conversation done</h1><div class="stats"><div><b>${rec.turns}</b><span>${rec.turns === 1 ? "answer" : "answers"} spoken</span></div><div><b>${Math.max(1, Math.round(rec.sec / 60))}</b><span>minutes</span></div></div>`;
  const wire = () => { $("#ok").onclick = () => closeRun(); $$("[data-hear]").forEach(b => b.onclick = () => Sound.src(lineUrl(t.lines[+b.dataset.hear]))); };
  draw(`${head}<p class="soft">Listening back to what you said. This can take half a minute.</p>`, foot, { go: () => closeRun() }); wire();
  let body; try {
    const r = await Google.ask(reviewParts(t), REVIEW, t.abort.signal); if (T !== t) return;
    rec.fixes = (r.fixes || []).slice(0, 3); rec.words = (r.words || []).slice(0, 4); rec.good = r.good || ""; save(); body = reviewBody(rec);
  } catch (e) { if (T !== t) return; body = `<p class="note">${esc(talkError(e))} Your conversation is counted, only the corrections are missing.</p><button class="btn alt" id="retry">Try the review again</button>`; }
  draw(`${head}${body}<div class="card"><h3>Your answers</h3><div class="row">${t.lines.map((l, i) => l.me ? again(i) : "").join("")}</div><p class="soft small">These recordings are deleted when you leave this screen.</p></div>`, foot, { go: () => closeRun() }); wire(); const x = $("#retry"); if (x) x.onclick = endTalk;
}
const reviewBody = r => `${r.good ? `<p class="fb good">${esc(r.good)}</p>` : ""}
  <div class="card" data-list><h3>${r.fixes.length ? "Say it like this" : "No clear mistakes heard"}</h3>${r.fixes.map(f => `<div class="fix"><div class="row"><b>${esc(f.better)}</b>${playBtn(f.ar)}</div>${arLine(f.ar)}<div class="soft">${esc(f.en)}</div><div class="small">You said: ${esc(f.heard)}. ${esc(f.why)}</div></div>`).join("")}${r.fixes.length ? `<p class="soft small">Say each one aloud three times. They come back in your next conversation.</p>` : ""}</div>
  ${r.words.length ? `<div class="card" data-list><h3>Worth keeping</h3>${r.words.map(w => `<div class="fix"><div class="row"><b>${esc(w.latin)}</b>${playBtn(w.ar)}</div>${arLine(w.ar)}<div class="soft">${esc(w.en)}</div></div>`).join("")}</div>` : ""}
  <p class="soft small">An AI made these corrections and it can be wrong. Check anything surprising with a Moroccan.</p>`;

// ---------- the page ----------
function vTalk() {
  if (!Google.ready) return vTalkSetup();
  const u = practisedUnit(), row = sc => `<button class="link" data-talk="${sc.id}"><span class="uno">${sc.id === "free" ? icon("talk") : UNIT[sc.id].n}</span><span><b>${esc(sc.title)}</b><span class="soft small" style="display:block">${esc(sc.scene)}</span></span>${icon("next")}</button>`, past = S.talks.slice(-10).reverse();
  page(`<div><button class="back" id="back">${icon("back")}Practice</button><div class="head"><h1>Talk out loud</h1><p class="soft">Pick a situation. The AI plays the other person, in Darija, close to the words you know. You get your corrections at the end.</p></div></div>
  <div class="card"><h2>${esc(u.dialogue.title)}</h2><p class="soft">${esc(u.dialogue.scene)} It fits the unit you're on.</p><button class="btn wide" data-talk="${u.id}">${icon("mic")}Start talking</button>
    <div class="seg" role="group" aria-label="How to address you"><button data-nti="0" aria-pressed="${!S.settings.nti}">Call me nta (man)</button><button data-nti="1" aria-pressed="${!!S.settings.nti}">nti (woman)</button></div></div>
  <div class="card"><h2>Other situations</h2><div>${[FREE_TALK, ...UNITS.filter(x => x !== u).map(x => talkScene(x.id))].map(row).join("")}</div></div>
  ${past.length ? `<div class="card"><h2>Earlier conversations</h2>${past.map(r => `<details class="past"><summary><b>${esc((r.id === "free" || UNIT[r.id]) ? talkScene(r.id).title : "Conversation")}</b> <span class="soft small">${esc(r.date)}, ${plural(r.turns, "answer")}</span></summary><div class="stack">${reviewBody({ good: r.good, fixes: r.fixes || [], words: r.words || [] })}</div></details>`).join("")}</div>` : ""}
  <div class="card"><p class="soft small">Your voice goes to Google while you talk and for the review. Don't say anything private. Google may use what you say on the free plan to improve its products.</p><div class="row"><button class="btn alt sm" id="other">Role-play with Claude instead</button><button class="btn alt sm" id="forget">Remove my Google key</button></div></div>`);
  $("#back").onclick = () => show("practice"); on("[data-talk]", b => startTalk(b.dataset.talk)); on("[data-nti]", b => { S.settings.nti = b.dataset.nti === "1"; save(); vTalk(); });
  $("#other").onclick = () => askClaude(askTalk(u)); $("#forget").onclick = () => { if (confirm("Remove the key from this device? You can paste it again later.")) { Google.forget(); vTalk(); } };
}
function vTalkSetup() {
  page(`<div><button class="back" id="back">${icon("back")}Practice</button><div class="head"><h1>Talk out loud</h1><p class="soft">Real spoken conversations in Darija. You talk, the AI answers by voice, and you get corrections at the end.</p></div></div>
  <div class="card"><h2>One-time setup</h2><p>The voice comes from Google's Gemini. It needs a key from your own Google account.</p>
    <ol class="steps"><li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> and create an API key. Leave billing off, so it can't cost you anything.</li><li>Copy the key and paste it here.</li></ol>
    <div class="field"><label for="gkey">Google API key</label><input type="password" id="gkey" autocomplete="off" autocapitalize="off" spellcheck="false"></div><button class="btn wide" id="gsave">Save and check the key</button><p class="fb bad" id="gerr" role="alert" hidden></p>
    <p class="soft small">The key is saved on this device only. It isn't in your backup file, so paste it again on your other devices. Google requires you to be 18 or older. Your voice goes to Google while you talk, and on the free plan Google may use it to improve its products.</p></div>
  <div class="card"><h3>Without a key</h3><p class="soft">Role-play the same situation in writing with your own Claude.</p><button class="btn alt" id="other">Role-play with Claude</button></div>`);
  $("#back").onclick = () => show("practice"); $("#other").onclick = () => askClaude(askTalk(practisedUnit()));
  const go = async () => {
    const k = $("#gkey").value.trim(), b = $("#gsave"), err = $("#gerr"); if (!k) return $("#gkey").focus(); b.disabled = true; b.textContent = "Checking"; err.hidden = true;
    try { await Google.connect(k); if (tab === "practice" && sub === "talk") vTalk(); } catch (e) { if (!b.isConnected) return; err.textContent = talkError(e); err.hidden = false; b.disabled = false; b.textContent = "Save and check the key"; }
  };
  $("#gsave").onclick = go; $("#gkey").onkeydown = e => { if (e.key === "Enter") go(); };
}
