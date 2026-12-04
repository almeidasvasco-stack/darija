/* Darija Town – small role-play games: customers speak Darija, you serve them. */
"use strict";

// ---------- numbers in Darija (for prices) ----------
const N_UNITS = [null, ["wa7ed", "واحد"], ["juj", "جوج"], ["tlata", "تلاتة"], ["rb3a", "ربعة"], ["khamsa", "خمسة"], ["setta", "ستة"], ["sb3a", "سبعة"], ["tmenya", "تمنية"], ["ts3ud", "تسعود"], ["3ashra", "عشرة"]];
const N_TEENS = { 11: ["7daash", "حضاش"], 12: ["tnash", "طناش"], 13: ["tlettash", "تلطاش"], 14: ["rb3tash", "ربعطاش"], 15: ["khmstash", "خمسطاش"], 16: ["settash", "سطاش"], 17: ["sb3tash", "سبعطاش"], 18: ["tmentash", "تمنطاش"], 19: ["ts3tash", "تسعطاش"] };
const N_TENS = { 20: ["3eshrin", "عشرين"], 30: ["tlatin", "تلاتين"], 40: ["rb3in", "ربعين"], 50: ["khamsin", "خمسين"], 60: ["settin", "ستين"], 70: ["sb3in", "سبعين"], 80: ["tmanin", "تمانين"], 90: ["tes3in", "تسعين"] };
function numD(n) {
  if (n === 100) return ["mya", "مية"];
  if (n === 200) return ["miyatayn", "ميتين"];
  if (n <= 10) return N_UNITS[n];
  if (n < 20) return N_TEENS[n];
  const t = Math.floor(n / 10) * 10, u = n % 10;
  if (!u) return N_TENS[t];
  const unit = u === 2 ? ["tnin", "تنين"] : N_UNITS[u];   // 22 = tnin w 3eshrin
  return [unit[0] + " w " + N_TENS[t][0], unit[1] + " و " + N_TENS[t][1]];
}
function priceD(n) {
  if (n === 1) return { d: "drhem wa7ed", ar: "درهم واحد", en: "1 dirham" };
  const [d, ar] = numD(n);
  return n <= 10 ? { d: d + " drahem", ar: ar + " دراهم", en: n + " dirhams" } : { d: d + " drhem", ar: ar + " درهم", en: n + " dirhams" };
}

// ---------- people & phrases ----------
const PEOPLE = [["👳‍♂️", "Si Brahim"], ["👵", "Lalla Zahra"], ["🧑", "Yassine"], ["👩‍🦱", "Salma"], ["🧔", "Hamza"], ["👧", "Nora"], ["👨‍🦳", "3ammi Driss"], ["👩", "Khadija"], ["🧑‍🦱", "Anas"], ["👱‍♀️", "Imane"]];
const P = (d, ar, en) => ({ d, ar, en });
const GREETS = [
  { c: P("salamu 3alaykum", "السلام عليكم", "Peace be upon you (hello)"), ok: P("wa 3alaykum salam", "وعليكم السلام", "And upon you peace") },
  { c: P("salam, labas?", "سلام، لاباس؟", "Hi, how are you?"), ok: P("labas, l-7amdulillah", "لاباس، الحمد لله", "Fine, thank God") },
  { c: P("sba7 l-khir!", "صباح الخير", "Good morning!"), ok: P("sba7 n-nur", "صباح النور", "Good morning (reply, lit. morning of light)") },
  { c: P("msa l-khir", "مسا الخير", "Good evening"), ok: P("msa n-nur", "مسا النور", "Good evening (reply)") },
  { c: P("salam, kidayr?", "سلام، كيداير؟", "Hi, how are you doing?"), ok: P("bikhir, l-7amdulillah", "بخير، الحمد لله", "Well, thank God") },
];
const WRONG_LINES = [P("bslama", "بسلامة", "goodbye"), P("ghali bzaf", "غالي بزاف", "too expensive"), P("sir nishan", "سير نيشان", "go straight"),
  P("ma bghitsh", "ما بغيتش", "I don't want"), P("3la limen", "على ليمن", "to the right"), P("tsba7 3la khir", "تصبح على خير", "good night"), P("ana ji3an", "أنا جيعان", "I'm hungry")];
const BYES = {
  cafe: { c: P("shukran, bslama!", "شكرا، بسلامة", "Thanks, bye!"), ok: P("bes77a, bslama", "بالصحة، بسلامة", "Enjoy it, bye") },
  taxi: { c: P("shukran, bslama!", "شكرا، بسلامة", "Thanks, bye!"), ok: P("bslama, nhar mzyan", "بسلامة، نهار مزيان", "Bye, have a good day") },
  pizza: { c: P("shukran, bslama!", "شكرا، بسلامة", "Thanks, bye!"), ok: P("bes77a, bslama", "بالصحة، بسلامة", "Enjoy it, bye") },
  shop: { c: P("shukran, bslama!", "شكرا، بسلامة", "Thanks, bye!"), ok: P("bla jmil, bslama", "بلا جميل، بسلامة", "You're welcome, bye") },
};
const ASK_PRICE = P("sh7al?", "شحال؟", "How much?");

const TOPPINGS = [
  { id: "formaj", d: "l-formaj", ar: "الفرماج", en: "cheese", e: "🧀" },
  { id: "matisha", d: "l-matisha", ar: "الماطيشة", en: "tomato", e: "🍅" },
  { id: "tun", d: "t-tun", ar: "التون", en: "tuna", e: "🐟" },
  { id: "djaj", d: "d-djaj", ar: "الدجاج", en: "chicken", e: "🍗" },
  { id: "zitun", d: "z-zitun", ar: "الزيتون", en: "olives", e: "🫒" },
  { id: "bsla", d: "l-bsla", ar: "البصلة", en: "onion", e: "🧅" },
  { id: "felfla", d: "l-felfla", ar: "الفلفلة", en: "pepper", e: "🫑" },
  { id: "kefta", d: "l-kefta", ar: "الكفتة", en: "minced meat", e: "🥩" },
];
const ITEMS = [
  { id: "khobz", d: "khobza", ar: "خبزة", en: "a loaf of bread", e: "🍞", p: 2 },
  { id: "7lib", d: "l-7lib", ar: "الحليب", en: "milk", e: "🥛", p: 7 },
  { id: "atay", d: "atay", ar: "أتاي", en: "tea", e: "🍵", p: 10 },
  { id: "sukkar", d: "sukkar", ar: "السكر", en: "sugar", e: "🍬", p: 8 },
  { id: "zit", d: "zit", ar: "الزيت", en: "oil", e: "🫙", p: 15 },
  { id: "lma", d: "9er3a d lma", ar: "قرعة د الما", en: "a bottle of water", e: "💧", p: 5 },
  { id: "bid", d: "l-bid", ar: "البيض", en: "eggs", e: "🥚", p: 12 },
  { id: "btata", d: "btata", ar: "البطاطا", en: "potatoes", e: "🥔", p: 6 },
  { id: "limun", d: "limun", ar: "الليمون", en: "oranges", e: "🍊", p: 9 },
];
const joinD = a => a.length === 1 ? a[0] : a.slice(0, -1).join(", ") + " w " + a[a.length - 1];
const joinAr = a => a.length === 1 ? a[0] : a.slice(0, -1).join("، ") + " و" + a[a.length - 1];
const joinEn = a => a.length === 1 ? a[0] : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];

// ---------- shared game state ----------
let G = null, gTimer = null;
function stopGameTimers() { clearInterval(gTimer); gTimer = null; if (typeof stopVillage === "function") stopVillage(); }
function gameState() {
  if (!S.game) S.game = { coins: 0, served: 0, best: {} };
  const g = S.game;
  if (!g.stock) { g.stock = { pizza: 10, shop: 10, cafe: 10, taxi: 10 }; g.coins += 100; g.welcome = true; }   // starter gift
  g.stock.cafe ??= 10; g.stock.taxi ??= 10;
  g.up ||= {}; g.deco ||= {}; g.talked ||= {}; g.friends ||= {}; g.last ||= Date.now();
  return g;
}
const hasUp = id => !!gameState().up[id];
const say = (line) => speak({ ar: line.ar }, true);

function startDay(kind) {
  if (gameState().stock[kind] <= 0) { toast("No stock! Buy some at the souk stall 🧺"); return; }
  G = { kind, n: 0, total: Infinity, coins: 0, stars: 0, maxStars: 0 };
  nextCustomer();
}
function nextCustomer() {
  stopGameTimers();
  if (gameState().stock[G.kind] <= 0) return endDay(true);
  const [face, name] = PEOPLE[Math.floor(Math.random() * PEOPLE.length)];
  const greet = GREETS[Math.floor(Math.random() * GREETS.length)];
  G.c = { face, name, greet, mood: 100, hint: false, stars: 0, phase: "greet", pick: null };
  G.c.greetOpts = shuffle([greet.ok, ...shuffle(WRONG_LINES).slice(0, 2)]);
  ({ pizza: makePizzaOrder, shop: makeShopOrder, cafe: makeCafeOrder, taxi: makeTaxiOrder })[G.kind]();
  G.n++;
  const patient = hasUp(G.kind + "_patience");
  gTimer = setInterval(() => { if (!G || !G.c) return; G.c.mood = Math.max(0, G.c.mood - (patient ? 0.5 : 1)); const m = document.querySelector(".mood i"); if (m) { m.style.width = G.c.mood + "%"; document.querySelector(".mood-face").textContent = moodFace(); } }, 1200);
  renderGame(true);
}
const moodFace = () => G.c.mood > 60 ? "😀" : G.c.mood > 30 ? "😐" : "😠";

function bubble(line, extra = "") {
  return `<div class="bubble"><div class="bd">${esc(line.d)}</div>${S.settings.showAr ? `<div class="ar" style="font-size:18px;text-align:inherit">${esc(line.ar)}</div>` : ""}
    ${G.c.showEn ? `<div class="note">“${esc(line.en)}”</div>` : ""}
    <div class="row" style="margin-top:6px;gap:4px">${canSpeak() ? `<button class="icon-btn" id="sayAgain">🔊</button>` : ""}<button class="icon-btn" id="hintBtn" title="Show English">❓</button>${extra}</div></div>`;
}
function customerHead() {
  const c = G.c;
  return `<div class="row muted" style="justify-content:space-between"><span>${{ pizza: "🍕 Pizzeria Zwina", shop: "🏪 7anut", cafe: "🍵 Café Atay", taxi: "🚕 Taxi" }[G.kind]} · ${G.kind === "taxi" ? "ride" : "customer"} ${G.n} · 📦 ${gameState().stock[G.kind]}</span><span>💰 ${gameState().coins} dh</span></div>
  <div class="customer"><div class="face">${c.face}</div><div style="flex:1"><b>${esc(c.name)}</b>
    <div class="row" style="gap:6px"><span class="mood-face">${moodFace()}</span><div class="meter mood" style="flex:1"><i style="width:${c.mood}%"></i></div></div></div></div>`;
}
function currentLine() {
  const c = G.c;
  return { greet: c.greet.c, order: c.orderLine, bake: c.orderLine, price: ASK_PRICE, change: c.payLine, bye: BYES[G.kind].c, drive: c.route && c.route[c.ri] }[c.phase] || c.orderLine;
}
function wireBubble(line) {
  const s = $("#sayAgain"); if (s) s.onclick = () => say(line);
  $("#hintBtn").onclick = () => { G.c.showEn = true; G.c.hint = true; renderGame(false); };
}
function choiceStep(opts, okLine, onDone) {
  // multiple-choice reply in Darija
  const c = G.c, answered = c.pick != null;
  const html = `<div class="opts">${opts.map((o, k) => `<div class="optrow"><button class="opt ${answered ? (o === okLine ? "right" : k === c.pick ? "wrong" : "") : ""}" data-k="${k}">${answered && o === okLine ? "✅ " : answered && k === c.pick ? "❌ " : ""}${esc(o.d)}${answered ? `<small class="muted"> · ${esc(o.en)}</small>` : ""}</button>${canSpeak() ? `<button class="icon-btn" data-say="${k}">🔊</button>` : ""}</div>`).join("")}</div>
    ${answered ? `<button class="btn block" id="cont" style="margin-top:12px">Continue</button>` : ""}`;
  return { html, wire: () => {
    document.querySelectorAll("[data-say]").forEach(b => b.onclick = () => say(opts[+b.dataset.say]));
    if (!answered) document.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
      c.pick = +b.dataset.k; const ok = opts[c.pick] === okLine; G.maxStars++; if (ok) { c.stars++; G.stars++; }
      say(okLine); renderGame(false);
    });
    else $("#cont").onclick = () => { c.pick = null; c.showEn = false; onDone(); };
  }};
}
function step(phase) { G.c.phase = phase; renderGame(true); }

function renderGame(sayIt) {
  const c = G.c, line = currentLine();
  let body = "", wire = () => {};
  if (c.phase === "greet") { const s = choiceStep(c.greetOpts, c.greet.ok, () => step("order")); body = `<p class="muted">Greet the customer back:</p>` + s.html; wire = s.wire; }
  else if (c.phase === "bye") { const s = choiceStep(c.byeOpts, BYES[G.kind].ok, finishCustomer); body = `<p class="muted">Say goodbye:</p>` + s.html; wire = s.wire; }
  else if (c.phase === "price") { const s = choiceStep(c.priceOpts, c.priceOk, () => step(G.kind === "shop" ? "change" : "bye")); body = `<p class="muted">Tell them the price:</p>` + s.html; wire = s.wire; }
  else ({ body, wire } = { pizza: pizzaStep, shop: shopStep, cafe: cafeStep, taxi: taxiStep }[G.kind]());
  $("#view").innerHTML = customerHead() + bubble(line) + `<div class="card">${body}</div>
    <div class="center"><button class="btn alt small" id="leave">Close shop</button></div>`;
  wireBubble(line); wire();
  $("#leave").onclick = () => endDay(false);
  if (sayIt) say(line);
}
function finishCustomer() {
  stopGameTimers();
  const c = G.c;
  let tip = c.stars >= c.maxLocal - 1 ? Math.round(c.mood / 20) * (c.hint ? 1 : 2) : 0;
  if (hasUp(G.kind + "_tips")) tip = Math.round(tip * 1.5);
  const earned = (c.okMain ? c.price : Math.floor(c.price / 2)) + tip;
  G.coins += earned;
  const g = gameState(); g.served++; g.coins += earned; g.stock[G.kind] = Math.max(0, g.stock[G.kind] - 1); save();
  $("#view").innerHTML = customerHead() + `<div class="card center"><div class="big">${c.okMain ? "😋" : "😕"}</div>
    <p>${c.okMain ? `<b>${esc(c.name)}</b> is happy!` : `<b>${esc(c.name)}</b> didn't get what they asked for.`}</p>
    ${c.okMain ? "" : `<p class="note">${c.wrongInfo}</p>`}
    <p>+${earned} dh ${tip ? `(tip ${tip} dh)` : ""} · ${"⭐".repeat(c.stars)}${"☆".repeat(Math.max(0, c.maxLocal - c.stars))}</p>
    <div class="row" style="justify-content:center"><button class="btn" id="nextC">${g.stock[G.kind] > 0 ? "Next customer" : "Out of stock"}</button><button class="btn alt" id="closeC">Close shop</button></div></div>`;
  $("#nextC").onclick = nextCustomer; $("#closeC").onclick = () => endDay(false);
}
function endDay(outOfStock) {
  stopGameTimers();
  const g = gameState(); g.best[G.kind] = Math.max(g.best[G.kind] || 0, G.coins); save();
  $("#view").innerHTML = `<div class="card center"><div class="big">${outOfStock ? "📦" : "🔒"}</div><h3>${outOfStock ? "Out of stock!" : "Shop closed"}</h3>
    <p>This shift: <b>${G.coins} dh</b> earned · ${G.stars}/${G.maxStars} ⭐</p>
    ${outOfStock ? `<p class="muted">Buy more stock at the souk stall in the village.</p>` : ""}
    <p class="muted">${G.maxStars && G.stars >= G.maxStars * 0.8 ? "mzyan bzaf! (very good!)" : "Practice makes perfect."}</p>
    <button class="btn" id="town">🚶 Back to the village</button></div>`;
  $("#town").onclick = () => vTown(G.kind);
}
function priceOptions(total, stepBy) {
  const set = new Set([total]);
  while (set.size < 4) { const v = total + stepBy * (Math.floor(Math.random() * 7) - 3); if (v > 0) set.add(v); }
  const opts = shuffle([...set].map(priceD)); return { opts, ok: opts.find(o => o.en === priceD(total).en) };
}
function setByeOpts() { G.c.byeOpts = shuffle([BYES[G.kind].ok, ...shuffle(WRONG_LINES).slice(0, 2)]); }

// ---------- Pizzeria ----------
function makePizzaOrder() {
  const c = G.c, want = shuffle(TOPPINGS).slice(0, 1 + Math.floor(Math.random() * 3));
  const others = TOPPINGS.filter(t => !want.includes(t));
  const without = Math.random() < 0.45 ? others[Math.floor(Math.random() * others.length)] : null;
  c.want = want; c.without = without; c.on = []; c.baked = false; c.maxLocal = 5;
  c.price = 20 + 5 * want.length;
  c.orderLine = {
    d: "bghit pizza b " + joinD(want.map(t => t.d)) + (without ? ", bla " + without.d : "") + " 3afak",
    ar: "بغيت بيتزا ب" + joinAr(want.map(t => t.ar)) + (without ? "، بلا " + without.ar : "") + " عافاك",
    en: "I want a pizza with " + joinEn(want.map(t => t.en)) + (without ? ", without " + without.en : "") + ", please",
  };
  const po = priceOptions(c.price, 5); c.priceOpts = po.opts; c.priceOk = po.ok; setByeOpts();
}
const SPOTS = [[50, 28], [30, 42], [70, 40], [42, 64], [62, 66], [26, 60], [74, 58], [50, 47], [36, 30], [64, 28], [50, 76], [20, 48], [80, 46]];
function pizzaSVG(on, baked) {
  let tops = "";
  on.forEach((id, n) => { const t = TOPPINGS.find(x => x.id === id); for (let k = 0; k < 4; k++) { const [x, y] = SPOTS[(n * 4 + k * 3) % SPOTS.length]; tops += `<text x="${x + (n % 2) * 3}" y="${y + (k % 2) * 3}" font-size="11" text-anchor="middle">${t.e}</text>`; } });
  return `<svg viewBox="0 0 100 100" class="pizza ${baked ? "baked" : ""}"><circle cx="50" cy="52" r="44" fill="${baked ? "#d9a05b" : "#f1d9a7"}"/><circle cx="50" cy="52" r="37" fill="${baked ? "#b8402a" : "#d9573c"}"/>${tops}</svg>`;
}
function pizzaStep() {
  const c = G.c;
  if (c.phase === "order") {
    return { body: `<p class="muted">Make the pizza. Tap toppings to add or remove them.</p>
      <div class="center">${pizzaSVG(c.on, false)}</div>
      <div class="ingr">${TOPPINGS.map(t => `<button class="ing ${c.on.includes(t.id) ? "on" : ""}" data-top="${t.id}"><span>${t.e}</span>${esc(t.d)}</button>`).join("")}</div>
      <button class="btn terra block" id="bake" style="margin-top:12px">🔥 Put it in the oven</button>`,
      wire: () => {
        document.querySelectorAll("[data-top]").forEach(b => b.onclick = () => { const id = b.dataset.top; c.on = c.on.includes(id) ? c.on.filter(x => x !== id) : [...c.on, id]; renderGame(false); });
        $("#bake").onclick = () => step("bake");
      } };
  }
  if (c.phase === "bake") {
    return { body: `<div class="center"><div class="oven">${pizzaSVG(c.on, c.baked)}</div>
      <div class="meter" style="margin:12px 0"><i id="bakeBar" style="width:${c.baked ? 100 : 0}%"></i></div>
      ${c.baked ? `<button class="btn block" id="serve">🍽️ Serve the pizza</button>` : `<p class="muted">Baking...</p>`}</div>`,
      wire: () => {
        if (!c.baked) { let p = 0; const iv = setInterval(() => { p += hasUp("pizza_patience") ? 10 : 5; const b = $("#bakeBar"); if (b) b.style.width = p + "%"; if (p >= 100) { clearInterval(iv); c.baked = true; if (G && G.c === c && c.phase === "bake") renderGame(false); } }, 120); }
        else $("#serve").onclick = () => {
          const want = c.want.map(t => t.id).sort().join(), got = [...c.on].sort().join();
          c.okMain = want === got; G.maxStars += 2;
          if (c.okMain) { c.stars += 2; G.stars += 2; }
          else c.wrongInfo = `They wanted: ${joinEn(c.want.map(t => t.e + " " + t.d + " (" + t.en + ")"))}${c.without ? `, and no ${c.without.e} ${c.without.d} (${c.without.en})` : ""}. You put: ${c.on.length ? c.on.map(id => { const t = TOPPINGS.find(x => x.id === id); return t.e + " " + t.d; }).join(", ") : "nothing"}.`;
          step("price");
        };
      } };
  }
}

// ---------- Corner shop ----------
function makeShopOrder() {
  const c = G.c, want = shuffle(ITEMS).slice(0, 2 + Math.floor(Math.random() * 2));
  c.want = want; c.basket = []; c.given = []; c.maxLocal = 6;
  c.price = want.reduce((a, i) => a + i.p, 0);
  c.orderLine = { d: "3tini " + joinD(want.map(i => i.d)) + " 3afak", ar: "عطيني " + joinAr(want.map(i => i.ar)) + " عافاك", en: "Give me " + joinEn(want.map(i => i.en)) + ", please" };
  const note = [10, 20, 50, 100, 200].find(v => v > c.price);
  c.paid = note; c.change = note - c.price;
  const pd = priceD(note);
  c.payLine = { d: "ha " + pd.d, ar: "ها " + pd.ar, en: "Here's " + pd.en };
  const po = priceOptions(c.price, 1 + Math.floor(Math.random() * 2)); c.priceOpts = po.opts; c.priceOk = po.ok; setByeOpts();
}
function shopStep() {
  const c = G.c;
  if (c.phase === "order") {
    return { body: `<p class="muted">Put what they asked for on the counter.</p>
      <div class="ingr">${ITEMS.map(i => `<button class="ing ${c.basket.includes(i.id) ? "on" : ""}" data-item="${i.id}"><span>${i.e}</span>${esc(i.d)}<small>${i.p} dh</small></button>`).join("")}</div>
      <div class="counter">🧺 ${c.basket.length ? c.basket.map(id => ITEMS.find(i => i.id === id).e).join(" ") : `<span class="muted">empty</span>`}</div>
      <button class="btn block" id="done" ${c.basket.length ? "" : "disabled"}>✅ That's everything</button>`,
      wire: () => {
        document.querySelectorAll("[data-item]").forEach(b => b.onclick = () => { const id = b.dataset.item; c.basket = c.basket.includes(id) ? c.basket.filter(x => x !== id) : [...c.basket, id]; renderGame(false); });
        $("#done").onclick = () => {
          c.okMain = c.want.map(i => i.id).sort().join() === [...c.basket].sort().join(); G.maxStars += 2;
          if (c.okMain) { c.stars += 2; G.stars += 2; }
          else c.wrongInfo = `They asked for: ${joinEn(c.want.map(i => i.e + " " + i.d + " (" + i.en + ")"))}.`;
          // the price you ask is for what's on the counter
          if (!c.okMain) { c.price = c.basket.reduce((a, id) => a + ITEMS.find(i => i.id === id).p, 0); const note = [10, 20, 50, 100, 200].find(v => v > c.price); c.paid = note; c.change = note - c.price; const pd = priceD(note); c.payLine = { d: "ha " + pd.d, ar: "ها " + pd.ar, en: "Here's " + pd.en }; const po = priceOptions(c.price, 1); c.priceOpts = po.opts; c.priceOk = po.ok; }
          step("price");
        };
      } };
  }
  if (c.phase === "change") {
    const sum = c.given.reduce((a, b) => a + b, 0);
    return { body: `<p class="muted">They paid. Give back the change. Total was ${c.price} dh.</p>
      <div class="counter">${c.given.length ? c.given.map((v, k) => `<button class="coin ${v >= 20 ? "note" : ""}" data-back="${k}">${v}</button>`).join("") : `<span class="muted">tap coins to give change</span>`}</div>
      <p class="center"><b>Change given: ${sum} dh</b></p>
      <div class="coins">${[1, 2, 5, 10, 20, 50].map(v => `<button class="coin ${v >= 20 ? "note" : ""}" data-coin="${v}">${v}</button>`).join("")}</div>
      <button class="btn block" id="give" style="margin-top:12px">${c.change === 0 ? "No change needed" : "Give the change"}</button>`,
      wire: () => {
        document.querySelectorAll("[data-coin]").forEach(b => b.onclick = () => { c.given.push(+b.dataset.coin); renderGame(false); });
        document.querySelectorAll("[data-back]").forEach(b => b.onclick = () => { c.given.splice(+b.dataset.back, 1); renderGame(false); });
        $("#give").onclick = () => {
          const ok = sum === c.change; G.maxStars++; if (ok) { c.stars++; G.stars++; }
          toast(ok ? "✅ Right change!" : `❌ The change was ${c.change} dh (${c.paid} − ${c.price})`);
          step("bye");
        };
      } };
  }
}

// ---------- Café ----------
const MENU = [
  { id: "atay", d: "atay", ar: "أتاي", en: "mint tea", e: "🍵", p: 8, hot: true },
  { id: "k7la", d: "9ahwa k7la", ar: "قهوة كحلة", en: "black coffee", e: "☕", p: 10, hot: true },
  { id: "nss", d: "nss nss", ar: "نص نص", en: "coffee with milk (half-half)", e: "🥛", p: 10, hot: true },
  { id: "3asir", d: "3asir limun", ar: "عصير الليمون", en: "orange juice", e: "🧃", p: 12 },
  { id: "msemmen", d: "msemmen", ar: "مسمن", en: "msemmen (square pancake)", e: "🫓", p: 5 },
  { id: "beghrir", d: "beghrir", ar: "بغرير", en: "beghrir (spongy pancake)", e: "🥞", p: 5 },
  { id: "7rira", d: "l-7rira", ar: "الحريرة", en: "harira soup", e: "🍲", p: 10 },
  { id: "lma", d: "9er3a d lma", ar: "قرعة د الما", en: "a bottle of water", e: "💧", p: 5 },
];
function makeCafeOrder() {
  const c = G.c, want = shuffle(MENU).slice(0, 1 + Math.floor(Math.random() * 3));
  const hot = want.some(i => i.hot);
  c.noSugar = hot && Math.random() < 0.5;
  c.want = want; c.tray = []; c.sugar = true; c.maxLocal = 5;
  c.price = want.reduce((a, i) => a + i.p, 0);
  c.orderLine = { d: "bghit " + joinD(want.map(i => i.d)) + (c.noSugar ? ", bla sukkar" : "") + " 3afak",
    ar: "بغيت " + joinAr(want.map(i => i.ar)) + (c.noSugar ? "، بلا سكر" : "") + " عافاك",
    en: "I'd like " + joinEn(want.map(i => i.en)) + (c.noSugar ? ", without sugar" : "") + ", please" };
  const po = priceOptions(c.price, 1 + Math.floor(Math.random() * 2)); c.priceOpts = po.opts; c.priceOk = po.ok; setByeOpts();
}
function cafeStep() {
  const c = G.c;
  return { body: `<p class="muted">Prepare the tray.</p>
    <div class="ingr">${MENU.map(i => `<button class="ing ${c.tray.includes(i.id) ? "on" : ""}" data-menu="${i.id}"><span>${i.e}</span>${esc(i.d)}<small>${i.p} dh</small></button>`).join("")}</div>
    <div class="row" style="justify-content:center;margin-top:10px"><span>🍬 sukkar in the hot drinks?</span>
      <div class="seg" style="margin:0;width:150px"><button data-sug="1" class="${c.sugar ? "on" : ""}">iyeh</button><button data-sug="0" class="${c.sugar ? "" : "on"}">la</button></div></div>
    <div class="counter">🫖 ${c.tray.length ? c.tray.map(id => MENU.find(i => i.id === id).e).join(" ") : `<span class="muted">empty tray</span>`}</div>
    <button class="btn block" id="serveT" ${c.tray.length ? "" : "disabled"}>🍽️ Serve</button>`,
    wire: () => {
      document.querySelectorAll("[data-menu]").forEach(b => b.onclick = () => { const id = b.dataset.menu; c.tray = c.tray.includes(id) ? c.tray.filter(x => x !== id) : [...c.tray, id]; renderGame(false); });
      document.querySelectorAll("[data-sug]").forEach(b => b.onclick = () => { c.sugar = b.dataset.sug === "1"; renderGame(false); });
      $("#serveT").onclick = () => {
        const itemsOk = c.want.map(i => i.id).sort().join() === [...c.tray].sort().join();
        const hot = c.want.some(i => i.hot), sugarOk = !hot || c.sugar === !c.noSugar;
        c.okMain = itemsOk && sugarOk; G.maxStars += 2;
        if (c.okMain) { c.stars += 2; G.stars += 2; }
        else c.wrongInfo = `They asked for: ${joinEn(c.want.map(i => i.e + " " + i.d + " (" + i.en + ")"))}${hot ? (c.noSugar ? ", without sugar (bla sukkar)" : ", with sugar") : ""}.`;
        step("price");
      };
    } };
}

// ---------- Taxi ----------
const PLACES = [
  { id: "matar", d: "l-matar", ar: "المطار", en: "airport", e: "✈️" }, { id: "ma7atta", d: "l-ma7atta", ar: "المحطة", en: "station", e: "🚉" },
  { id: "sbitar", d: "s-sbitar", ar: "السبيطار", en: "hospital", e: "🏥" }, { id: "mdina", d: "l-mdina l-9dima", ar: "المدينة القديمة", en: "old medina", e: "🕌" },
  { id: "b7er", d: "l-b7er", ar: "البحر", en: "beach / the sea", e: "🏖️" }, { id: "otel", d: "l-otel", ar: "الأوطيل", en: "hotel", e: "🏨" },
  { id: "souk", d: "s-souk", ar: "السوق", en: "market", e: "🛍️" }, { id: "medrasa", d: "l-medrasa", ar: "المدرسة", en: "school", e: "🏫" },
];
const DIRS = [
  { k: "up", e: "⬆️", line: P("sir nishan", "سير نيشان", "Go straight") },
  { k: "right", e: "➡️", line: P("dur 3la limen", "دور على ليمن", "Turn right") },
  { k: "left", e: "⬅️", line: P("dur 3la lisser", "دور على ليسر", "Turn left") },
  { k: "stop", e: "🛑", line: P("7bes hna 3afak", "حبس هنا عافاك", "Stop here, please") },
];
function makeTaxiOrder() {
  const c = G.c, dest = PLACES[Math.floor(Math.random() * PLACES.length)];
  c.dest = dest; c.picked = null; c.maxLocal = 6; c.ri = 0; c.driveOk = true; c.drivePick = null;
  const turns = [...Array(2 + Math.floor(Math.random() * 3))].map(() => DIRS[Math.floor(Math.random() * 3)]);
  c.routeDirs = [...turns, DIRS[3]]; c.route = c.routeDirs.map(x => x.line);
  c.price = 10 + 5 * Math.floor(Math.random() * 6);
  const arTo = dest.ar.startsWith("ال") ? "لل" + dest.ar.slice(2) : "ل" + dest.ar;
  c.orderLine = { d: "bghit nmshi l " + dest.d + " 3afak", ar: "بغيت نمشي " + arTo + " عافاك", en: "I want to go to the " + dest.en + ", please" };
  const po = priceOptions(c.price, 5); c.priceOpts = po.opts; c.priceOk = po.ok; setByeOpts();
}
function taxiStep() {
  const c = G.c;
  if (c.phase === "order") {
    return { body: `<p class="muted">Where does the passenger want to go? Tap it on the map.</p>
      <div class="ingr">${PLACES.map(p => `<button class="ing" data-place="${p.id}"><span>${p.e}</span>${esc(p.en)}</button>`).join("")}</div>`,
      wire: () => document.querySelectorAll("[data-place]").forEach(b => b.onclick = () => {
        c.okMain = b.dataset.place === c.dest.id; G.maxStars += 2;
        if (c.okMain) { c.stars += 2; G.stars += 2; toast("✅ Yallah, let's go!"); }
        else { c.wrongInfo = `They wanted to go to ${c.dest.e} ${c.dest.d} (${c.dest.en}).`; toast(`❌ They said ${c.dest.d} = ${c.dest.en}`); }
        step("drive");
      }) };
  }
  if (c.phase === "drive") {
    const answered = c.drivePick != null, want = c.routeDirs[c.ri];
    return { body: `<p class="muted">Follow the passenger's directions (${c.ri + 1}/${c.route.length}).</p>
      <div class="road">${"🌴 ".repeat(1)}<span class="car" style="left:${Math.round(c.ri / c.route.length * 80)}%">🚕</span><span class="flag">${c.dest.e}</span></div>
      <div class="dirs">${DIRS.map(d => `<button class="dir ${answered ? (d === want ? "right" : d.k === c.drivePick ? "wrong" : "") : ""}" data-dir="${d.k}">${d.e}</button>`).join("")}</div>
      ${answered ? `<p class="center">${c.drivePick === want.k ? "✅" : "❌"} <b>${esc(want.line.d)}</b> = ${esc(want.line.en)}</p><button class="btn block" id="go">Continue</button>` : ""}`,
      wire: () => {
        if (!answered) document.querySelectorAll("[data-dir]").forEach(b => b.onclick = () => { c.drivePick = b.dataset.dir; if (c.drivePick !== want.k) c.driveOk = false; renderGame(false); });
        else $("#go").onclick = () => {
          c.drivePick = null; c.ri++;
          if (c.ri >= c.route.length) { G.maxStars++; if (c.driveOk) { c.stars++; G.stars++; } step("price"); } else renderGame(true);
        };
      } };
  }
}
