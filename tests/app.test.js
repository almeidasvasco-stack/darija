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
    ...[[20, 170], [30, 100], [45, 70]].map(([min, days]) => () => test(`${days} days of ${min} minutes: reviews stay manageable and the course finishes`, async () => {
      const p = await open(); const r = await p.evaluate(([min, days]) => {
        const real = Date, log = []; let now = real.now(); window.Date = class extends real { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } };
        S.settings.minutes = min; let stuck = 0, finished = 0;
        for (let d = 0; d < days; d++) {
          const st = dailySteps(min); log.push([st.filter(s => s.k === "rev").length, st.filter(s => s.k === "new").length]);
          for (const s of st) { if (s.k === "new") S.cards[s.id] = { seen: dayStr() }; else if (s.k === "rev" || s.k === "chk") gradeItem(s.id, s.skill, Math.random() < .1 ? 1 : 3); else if (s.k === "rule") S.pat[s.u] = { n: 1, ok: 1 }; }
          if (st.length < 5) stuck++; if (!finished && learned().length === ITEMS.length) finished = d + 1; now += 864e5;
        }
        window.Date = real; return { log, met: learned().length, stuck, all: ITEMS.length, say: canSay().length, finished };
      }, [min, days]);
      console.log("       reviews/new by day:", r.log.filter((_, i) => i % 10 === 0).map(x => x.join("/")).join("  "), "| met", r.met, "of", r.all, "| can say", r.say, "| all met on day", r.finished); assert.equal(r.stuck, 0); assert(r.finished);
    })),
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
    () => test("offline: app and voices work without a network, ranges included", async () => {
      const c = await b.newContext({ serviceWorkers: "allow" }), p = await c.newPage(); await p.goto(URL_); const full = () => p.evaluate(async () => !!navigator.serviceWorker.controller && (await (await caches.open("darija-voices")).keys()).length >= new Set(Object.values(AUDIO).flatMap(x => Object.values(x).flat())).size); for (let n = 0; n < 120 && !await full(); n++) await p.waitForTimeout(250);
      await c.setOffline(true); await p.reload(); assert.match(await p.textContent("h1"), /session/); const r = await p.evaluate(async () => { const f = Object.values(AUDIO)[0].f[0], x = await fetch(f, { headers: { Range: "bytes=0-1" } }), y = await Sound.play(ITEMS[3].ar); return [x.status, (await x.arrayBuffer()).byteLength, x.headers.get("content-range").startsWith("bytes 0-1/"), y]; }); assert.deepEqual(r, [206, 2, true, true]);
    }),
  ];
  const queue = suites.slice(); await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await queue.shift()(); }));
  await b.close(); server.close(); console.log(failed ? failed + " failed" : "all passed"); process.exit(failed ? 1 : 0);
})();
