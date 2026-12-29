// End-to-end checks. Needs Playwright:  node tests/app.test.js
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.dirname(__dirname), TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".mp3": "audio/mpeg", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split("?")[0]); if (f === "/") f = "/index.html"; fs.readFile(ROOT + f, (e, d) => { r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(f)] || "text/plain" }); r.end(d); }); });

(async () => {
  await new Promise(r => server.listen(0, r)); const URL_ = `http://localhost:${server.address().port}/`;
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  let failed = 0;
  const open = async (o = {}, init) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone", "clipboard-read", "clipboard-write"], serviceWorkers: "block", ...o }), p = await c.newPage(); p.errors = [];
    p.on("pageerror", e => p.errors.push(e.message)); p.on("console", m => m.type() === "error" && p.errors.push(m.text())); p.on("response", r => r.status() >= 400 && p.errors.push(r.status() + " " + r.url()));
    if (init) await p.addInitScript(init); await p.goto(URL_); return p;
  };
  const test = async (name, fn) => { try { await fn(); console.log("ok   ", name); } catch (e) { failed++; console.log("FAIL ", name, "\n", e.stack.split("\n").slice(0, 4).join("\n")); } };
  // Plays whatever step is on screen, like a person would. `miss` answers wrongly now and then.
  const play = async (p, max = 400, miss = 0) => {
    const kinds = new Set();
    for (let n = 0; n < max; n++) {
      const s = await p.evaluate(miss => {
        if (!R) return "closed"; if (R.i >= R.steps.length) return "end"; const k = R.steps[R.i].k, bad = Math.random() < miss;
        const g = document.querySelectorAll("[data-g]"); if (g.length) { g[bad ? 0 : Math.min(2, g.length - 1)].click(); return k; }
        const no = document.querySelector("#no"); if (no) { (bad ? no : document.querySelector("#yes")).click(); return k; }
        const o = document.querySelectorAll(".opt:not(:disabled)"); if (o.length) { o[Math.floor(Math.random() * o.length)].click(); return k; }
        const t = document.querySelector("[data-t]:not(.used)"), slot = document.querySelectorAll(".slot .tile").length;
        const s = R.steps[R.i], words = k === "build" ? UNIT[s.u].pattern.drills[s.i].d.split(/\s+/).map(bare) : [];
        if (t && slot < words.length) { ([...document.querySelectorAll("[data-t]:not(.used)")].find(x => x.textContent === words[slot]) || t).click(); return k; }
        const go = document.querySelector("#skip") || document.querySelector("#ck") || document.querySelector("#rv") || document.querySelector("#ok"); if (go) go.click(); return k;
      }, miss);
      kinds.add(s); if (s === "end" || s === "closed") return kinds;
      await p.waitForTimeout(8);
    }
    throw new Error("session never ended, saw " + [...kinds]);
  };
  const fits = p => p.evaluate(() => { const w = document.documentElement.clientWidth; return document.documentElement.scrollWidth > w + 1 || [...document.querySelectorAll("#app *, #run.on *")].some(e => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1; }) ? [...document.querySelectorAll("#app *, #run.on *")].filter(e => e.getBoundingClientRect().right > w + 1).map(e => e.outerHTML.slice(0, 90))[0] || "page" : ""; });

  const suites = [
    () => test("content: ids unique, audio for everything, valid references", async () => {
      const p = await open(); const r = await p.evaluate(() => ({ n: ITEMS.length, ids: new Set(ITEMS.map(w => w.id)).size, mute: [...ITEMS, ...UNITS.flatMap(u => [...u.pattern.drills, ...u.dialogue.lines])].filter(x => !hasAudio(x.ar)).map(x => x.d), refs: UNITS.flatMap(u => u.sprint.use).filter(x => !BY_ID[x]), qs: UNITS.every(u => u.dialogue.qs.length === 2 && u.dialogue.qs.every(q => new Set(q[1]).size === 3)) }));
      assert.equal(r.ids, r.n); assert.deepEqual(r.mute, []); assert.deepEqual(r.refs, []); assert(r.qs);
    }),
    ...[10, 20, 30, 45].map(m => () => test(`a full first session of ${m} minutes`, async () => {
      const p = await open(); await p.click(`[data-min="${m}"]`); await p.click("#start"); const k = await play(p, 900, .15);
      const r = await p.evaluate(() => ({ met: learned().length, bad: learned().filter(w => !mem(w.id, "L") || !mem(w.id, "S")).map(w => w.id), want: LENGTHS[S.settings.minutes].fresh, ses: S.session, done: today().done, streak: streak(), due: dueList(addDays(dayStr(), 1)).length }));
      assert(k.has("end")); assert.equal(r.met, r.want); assert.deepEqual(r.bad, []); assert.equal(r.ses, null); assert.equal(r.done, 1); assert.equal(r.streak, 1);
      await p.click("#ok"); assert.equal(await p.locator("#run.on").count(), 0); assert.deepEqual(p.errors, []);
    })),
    () => test("60 days in a row: reviews stay manageable and the course finishes", async () => {
      const p = await open(); const r = await p.evaluate(() => {
        const real = Date, log = []; let now = real.now(); window.Date = class extends real { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } };
        S.settings.minutes = 20; let stuck = 0;
        for (let d = 0; d < 60; d++) {
          const st = dailySteps(20); log.push([st.filter(s => s.k === "rev").length, st.filter(s => s.k === "new").length]);
          for (const s of st) { if (s.k === "new") S.cards[s.id] = { seen: dayStr() }; else if (s.k === "rev" || s.k === "chk") gradeItem(s.id, s.skill, Math.random() < .1 ? 1 : 3); else if (s.k === "rule") S.pat[s.u] = { n: 1, ok: 1 }; }
          if (st.length < 5) stuck++; now += 864e5;
        }
        window.Date = real; return { log, met: learned().length, stuck, all: ITEMS.length, say: canSay().length };
      });
      console.log("       reviews/new by day:", r.log.filter((_, i) => i % 6 === 0).map(x => x.join("/")).join("  "), "| met", r.met, "of", r.all, "| can say", r.say); assert.equal(r.stuck, 0); assert(r.met > 200);
    }),
    () => test("leave in the middle, reload, continue", async () => {
      const p = await open(); await p.click("#start"); await play(p, 12).catch(() => {}); const i = await p.evaluate(() => R.i); assert(i > 0); await p.click("#quit"); await p.reload();
      assert.match(await p.textContent("#start"), /Continue/); await p.click("#start"); assert.equal(await p.evaluate(() => R.i), i); await p.goBack(); assert.equal(await p.evaluate(() => R), null); assert.deepEqual(p.errors, []);
    }),
    () => test("progress from version 1 is carried over", async () => {
      const p = await open({}, () => { if (!localStorage["darija.v2"]) localStorage["darija.v1"] = JSON.stringify({ cards: { "greet:salam": { reps: 5, ivl: 30, ease: 2.6, due: "2026-12-30", lapses: 1, seen: "2026-12-02", learned: "2026-12-02", last: "2026-11-30" }, "taxi:z-zenqa": { reps: 1, ivl: 1, ease: 2.5, due: "2026-12-20", lapses: 0, learned: "2026-12-19", last: "2026-12-19" }, "game:pizza": { reps: 1, ivl: 1, ease: 2.5, due: "2026-12-20", lapses: 0, learned: "2026-12-19" } }, days: { "2026-12-19": { reviews: 25, newSeen: 3 } }, game: { coins: 40 }, settings: { claudeUrl: "https://claude.ai/project/x", showAr: false } }); });
      const r = await p.evaluate(() => ({ ids: Object.keys(S.cards), s: S.cards.salam.L.s, url: S.settings.claudeUrl, ar: S.settings.showAr, day: dayMet("2026-12-19"), old: !!localStorage["darija.v1"], unsaid: unsaid().length }));
      assert.deepEqual(r, { ids: ["salam", "z-zen9a"], s: 30, url: "https://claude.ai/project/x", ar: false, day: true, old: true, unsaid: 2 }); await p.click("#start"); await play(p, 600); assert.deepEqual(p.errors, []);
    }),
    () => test("every unit: page, dialogue, sprint with recording, checkpoint", async () => {
      const p = await open(); for (const id of await p.evaluate(() => UNITS.map(u => u.id))) {
        await p.evaluate(id => show("course", id), id); assert.equal(await fits(p), "", id); await p.click("[data-go=dlg]"); await play(p, 200); await p.click("#ok");
        await p.evaluate(id => show("course", id), id); await p.click("[data-go=check]"); await play(p, 200); await p.click("#ok"); assert(await p.evaluate(id => S.check[id].best >= 0, id));
      }
      await p.evaluate(() => show("course", "u1")); await p.click("[data-go=sprint]");
      for (let i = 0; i < 3; i++) { await p.click("#ok"); await p.waitForSelector("#ck"); await p.waitForTimeout(700); await p.click("#ok"); await p.waitForTimeout(300); }
      assert.equal(await p.locator("[data-c]").count(), 3); await p.click("[data-c='0']"); await p.click("#ok"); await p.click("#ok"); assert.equal(await p.evaluate(() => S.sprint.u1.n), 1); assert.deepEqual(p.errors, []);
    }),
    () => test("record yourself on a speaking card and compare", async () => {
      const p = await open(); await p.evaluate(() => startPractice([{ k: "chk", id: "salam", skill: "S", test: true, ph: "check" }], "t")); await p.click("#mic"); await p.waitForTimeout(500); await p.click("#mic"); await p.waitForSelector("#mine"); assert.equal(await p.evaluate(() => Mic.on), false); await p.click("#mine"); assert.deepEqual(p.errors, []);
    }),
    () => test("keyboard: space, grades, escape", async () => {
      const p = await open(); await p.evaluate(() => startPractice([{ k: "chk", id: "salam", skill: "S", test: true, ph: "check" }, { k: "mc", id: "la", ph: "check" }, { k: "mc", id: "la", ph: "check" }], "t")); await p.keyboard.press("Space"); await p.keyboard.press("3"); await p.waitForSelector(".opt"); await p.keyboard.press("1"); await p.keyboard.press("Space"); assert.equal(await p.evaluate(() => R.i), 2); await p.keyboard.press("Escape"); assert.equal(await p.locator("#run.on").count(), 0);
    }),
    ...[320, 390, 768, 1280].map(w => () => test(`nothing runs off the screen at ${w}px, light and dark`, async () => {
      for (const colorScheme of ["light", "dark"]) {
        const p = await open({ viewport: { width: w, height: 800 }, colorScheme }); await p.evaluate(() => { ITEMS.forEach((x, i) => { S.cards[x.id] = { seen: addDays(dayStr(), -i % 9) }; gradeItem(x.id, "L", 1 + i % 4); gradeItem(x.id, "S", 1 + i % 3); }); EAR.forEach(c => S.ear[c.id] = { n: 9, ok: 5 }); });
        for (const v of [["today"], ["course"], ["practice"], ["words"], ["progress"], ["progress", "method"], ["progress", "settings"]]) { await p.evaluate(v => show(...v), v); assert.equal(await fits(p), "", v.join()); }
        await p.evaluate(() => startPractice([...UNITS.flatMap(u => [{ k: "rule", u: u.id, ph: "pattern" }, { k: "build", u: u.id, i: 5, ph: "pattern" }]), ...ITEMS.slice().sort((a, b) => b.d.length - a.d.length).slice(0, 12).map(x => ({ k: "new", id: x.id, ph: "fresh" })), ...earSteps(3)], "t"));
        for (;;) { const i = await p.evaluate(() => R.i < R.steps.length ? R.i : -1); if (i < 0) break; assert.equal(await fits(p), "", "step " + i); await p.evaluate(() => { document.querySelector("#rbody .opt")?.click(); }); assert.equal(await fits(p), "", "answer " + i); await p.evaluate(() => nextStep()); }
        assert.deepEqual(p.errors, []);
      }
    })),
    () => test("words screen: hide, reveal, search; backup and restore", async () => {
      const p = await open(); await p.evaluate(() => { ITEMS.slice(0, 9).forEach(w => { S.cards[w.id] = { seen: dayStr() }; gradeItem(w.id, "L", 3); }); show("words"); }); await p.click("[data-h=en]"); assert.equal(await p.locator(".masked").count(), 9); await p.click(".open >> nth=0"); assert.equal(await p.locator(".masked").count(), 8);
      await p.fill("#q", "thank"); assert.equal(await p.locator(".word").count(), 2); await p.evaluate(() => show("progress", "settings")); const [d] = await Promise.all([p.waitForEvent("download"), p.click("#bk")]); const f = await d.path(), copy = f + ".json"; fs.copyFileSync(f, copy);
      const q = await open(); q.on("dialog", x => x.accept()); await q.evaluate(() => show("progress", "settings")); await q.setInputFiles("#rsFile", copy); await q.waitForFunction(() => learned().length === 9); assert.deepEqual(q.errors, []);
    }),
    () => test("Claude role-play prompt includes known words", async () => { const p = await open(); await p.evaluate(() => { window.open = u => { window.opened = u; }; S.cards.salam = { seen: dayStr() }; show("practice"); }); await p.click("[data-go=claude]"); await p.waitForFunction(() => window.opened); assert.match(await p.evaluate(() => navigator.clipboard.readText()), /Words I know \(1\): salam/); }),
    ...["ok", "drop", "mid"].map(mode => () => test(`spoken conversation with a stand-in for Google (${mode})`, async () => {
      const p = await open(); const seen = [], asks = []; let sockets = 0, chunks = 0;
      const tone = Buffer.from(Int16Array.from({ length: 12000 }, (_, i) => Math.sin(i / 12) * 6000).buffer).toString("base64");
      await p.route("https://generativelanguage.googleapis.com/**", r => {
        const u = r.request().url(), json = (b, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(b) });
        if (r.request().method() === "OPTIONS") return json({}); if (r.request().headers()["x-goog-api-key"] !== "key-123") return json({ error: { message: "API key not valid.", details: [{ reason: "API_KEY_INVALID" }] } }, 400);
        if (/models\?/.test(u)) return json({ models: ["gemini-4-live", "gemini-helium", "gemini-4-hydrogen"].map(n => ({ name: "models/" + n })) });
        const body = JSON.parse(r.request().postData()); asks.push([u, body]); if (/helium/.test(u)) return json({ error: { message: "Quota exceeded" } }, 429);   // the next model takes over
        const type = body.generationConfig.responseSchema, a = type.type === "ARRAY" ? [{ latin: "labas, w nta?", ar: "لاباس، ونتا؟", en: "Fine, and you?" }, { latin: "l-7amdulillah", ar: "الحمد لله", en: "Thank God" }] : type.properties.fixes ? { good: "You answered quickly.", fixes: [{ heard: "ana labas", better: "labas 3liya", ar: "لاباس عليا", en: "I'm fine", why: "<b>Moroccans</b> say it this way." }], words: [{ latin: "daba", ar: "دابا", en: "now" }] } : { latin: "salam, kidayr?", en: "Hi, how are you?" };
        return json({ candidates: [{ content: { parts: [{ text: JSON.stringify(a) }] } }] });
      });
      await p.routeWebSocket(/generativelanguage/, ws => {
        const n = ++sockets, tell = o => ws.send(Buffer.from(JSON.stringify(o))); assert.match(ws.url(), /key=key-123$/);
        const turn = () => { tell({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: tone } }] } } }); tell({ serverContent: { outputTranscription: { text: "سلام، " } } }); tell({ serverContent: { outputTranscription: { text: "كيداير؟" } } }); tell({ serverContent: { turnComplete: true } }); if (mode === "drop" && n === 1) setTimeout(() => ws.close({ code: 1008, reason: "Inactive" }), 100); };
        ws.onMessage(m => { const o = JSON.parse(m); if (mode === "mid" && n === 1 && o.realtimeInput?.audio && ++chunks === 5) { seen.splice(1); return ws.close({ code: 1011, reason: "Internal error" }); } seen.push(o); if (o.setup) tell({ setupComplete: {} }); if (o.clientContent) turn(); if (o.realtimeInput?.activityEnd) { tell({ serverContent: { inputTranscription: { text: "لاباس" } } }); turn(); } });
      });
      await p.reload();   // a stand-in socket only works on pages loaded after it is set up
      await p.evaluate(() => { S.cards.salam = { seen: dayStr() }; show("practice"); }); await p.click("[data-go=talk]"); await p.fill("#gkey", "bad"); await p.click("#gsave"); await p.waitForSelector("#gerr:not([hidden])"); assert.match(await p.textContent("#gerr"), /didn't accept/);
      await p.fill("#gkey", "key-123"); await p.click("#gsave"); await p.waitForSelector("[data-talk]"); assert.equal(await fits(p), ""); await p.click(".btn[data-talk]");
      const yours = () => p.waitForSelector("#tap.you:not(:disabled)", { timeout: 8000 }).catch(async e => { throw new Error(JSON.stringify(await p.evaluate(() => T && [T.state, T.busy, T.open, T.err?.message, T.err?.code, PCM.left, T.lines.length])) + p.errors + JSON.stringify(seen).slice(0, 200)); }); await yours(); assert.equal(await fits(p), "");
      const setup = seen[0].setup; assert.equal(setup.model, "models/gemini-4-live"); assert.equal(setup.realtimeInputConfig.automaticActivityDetection.disabled, true); assert.match(setup.systemInstruction.parts[0].text, /salam/);
      await p.click("[data-tr]"); await p.waitForSelector(".say1 b"); assert.match(await p.textContent(".say1"), /kidayr.*how are you/s); await p.click("#help"); await p.waitForSelector("#hint b"); assert.equal(await fits(p), "");
      await p.click("#tap"); await p.waitForTimeout(100); await p.click("#tap"); await yours(); assert.equal(seen.filter(o => o.realtimeInput).length, 0);   // an accidental tap sends nothing
      for (let i = 0; i < 2; i++) { await p.click("#tap"); await p.waitForTimeout(1500); await p.click("#tap"); await yours(); }
      const input = seen.filter(o => o.realtimeInput).map(o => Object.keys(o.realtimeInput)[0]); assert.equal(input[0], "activityStart"); assert.equal(input.at(-1), "activityEnd"); assert.equal(input.filter(x => x === "activityStart").length, 2);
      const bytes = seen.reduce((a, o) => a + (o.realtimeInput?.audio ? Buffer.from(o.realtimeInput.audio.data, "base64").length : 0), 0) / 32000; assert(bytes > 2 && bytes < 4.5, "sent seconds " + bytes);
      assert.equal(sockets, mode === "ok" ? 1 : 2); if (mode !== "ok") assert.match(seen.filter(o => o.setup)[1].setup.systemInstruction.parts[0].text, /SO FAR[^]*You: سلام، كيداير؟/);
      await p.click("[data-hear='1']"); await p.click("#end"); await p.waitForSelector(".fix"); assert.equal(await fits(p), ""); assert.match(await p.textContent("#rbody"), /<b>Moroccans<\/b>/);
      const rv = asks.at(-1)[1].contents[0].parts; assert.equal(rv.filter(x => x.inlineData?.mimeType === "audio/wav").length, 2); assert(asks.some(a => /helium/.test(a[0])));
      await p.click("#ok"); const r = await p.evaluate(() => ({ n: S.talks.length, fix: S.talks[0].fixes[0].better, T, leak: localStorage["darija.v2"].includes("key-123"), prompt: talkPrompt("u1") })); assert.equal(r.n, 1); assert.equal(r.fix, "labas 3liya"); assert.equal(r.T, null); assert.equal(r.leak, false); assert.match(r.prompt, /EARLIER MISTAKES[^]*labas 3liya/);
      await p.click("[data-go=talk]"); await p.click(".past summary"); assert.equal(await fits(p), ""); assert.deepEqual(p.errors.filter(e => !/400|429/.test(e)), []);
    })),
    () => test("offline: app and voices work without a network, ranges included", async () => {
      const c = await b.newContext({ serviceWorkers: "allow" }), p = await c.newPage(); await p.goto(URL_); const full = () => p.evaluate(async () => !!navigator.serviceWorker.controller && (await (await caches.open("darija-voices")).keys()).length >= new Set(Object.values(AUDIO).flatMap(x => Object.values(x).flat())).size); for (let n = 0; n < 120 && !await full(); n++) await p.waitForTimeout(250);
      await c.setOffline(true); await p.reload(); assert.match(await p.textContent("h1"), /session/); const r = await p.evaluate(async () => { const f = Object.values(AUDIO)[0].f[0], x = await fetch(f, { headers: { Range: "bytes=0-1" } }), y = await Sound.play(ITEMS[3].ar); return [x.status, (await x.arrayBuffer()).byteLength, x.headers.get("content-range").startsWith("bytes 0-1/"), y]; }); assert.deepEqual(r, [206, 2, true, true]);
    }),
  ];
  const only = process.argv[2], queue = only ? suites.filter(f => f.toString().includes(only)) : suites.slice(); await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await queue.shift()(); }));
  await b.close(); server.close(); console.log(failed ? failed + " failed" : "all passed"); process.exit(failed ? 1 : 0);
})();
