// Playing clips, and recording yourself.
const CLIPS = typeof AUDIO === "object" ? AUDIO : {};
const clipKey = ar => ar.replace(/[؟?….!،,]/g, "").replace(/\s+/g, " ").trim();   // must match tools/make-audio.py
// Ear training only uses clips whose consonant was verified, so a pair needs one for each side.
const EAR_OK = typeof EAR_CLIPS === "object" ? EAR_CLIPS : {};
const earClips = ar => EAR_OK[clipKey(ar)] || [];
const hasAudio = ar => !!CLIPS[clipKey(ar)];

const Sound = (() => {
  const el = new Audio(); el.preload = "auto";   // one element: iPhones only allow sound from an element already unlocked by a tap
  let token = 0;
  function clip(ar, voice) {
    const c = CLIPS[clipKey(ar)]; if (!c) return null;
    return pick(voice && c[voice] ? c[voice] : Object.values(c).flat());
  }
  // Resolves when the clip ends, is stopped, or can't play.
  function src(url, rate = 1) {
    const my = ++token;
    return new Promise(done => {
      const end = ok => { if (my === token) { el.onended = el.onerror = null; } done(ok); };
      el.pause(); el.src = url; el.playbackRate = rate; el.preservesPitch = el.webkitPreservesPitch = true;
      el.onended = () => end(true); el.onerror = () => end(false);
      el.play().then(() => { el.playbackRate = rate; }, () => end(false));
      const poll = setInterval(() => { if (my !== token) { clearInterval(poll); done(false); } else if (el.ended) clearInterval(poll); }, 150);
    });
  }
  function play(ar, o = {}) { const f = o.file || clip(ar, o.voice); return f ? src(f, o.slow ? 0.7 : 1) : Promise.resolve(false); }
  function stop() { token++; el.pause(); }
  return { play, src, stop, clip };
})();

const Mic = (() => {
  const ok = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  let rec = null, stream = null, chunks = [], url = null;
  function release() { stream?.getTracks().forEach(t => t.stop()); stream = null; }
  async function start() {
    Sound.stop(); clear();
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true } });
    chunks = []; rec = new MediaRecorder(stream); rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.start();
  }
  // The microphone is released straight away: while it is open, iPhones play sound through the earpiece.
  function stop() {
    return new Promise(done => {
      if (!rec || rec.state === "inactive") { release(); return done(url); }
      rec.onstop = () => { release(); url = chunks.length ? URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })) : null; rec = null; done(url); };
      rec.stop();
    });
  }
  function clear() { if (url) URL.revokeObjectURL(url); url = null; }
  return { ok, start, stop, clear, get url() { return url; }, get on() { return rec?.state === "recording"; } };
})();
