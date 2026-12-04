/* Darija Village – walk around, run your shops, talk to villagers. Original design. */
"use strict";
const T = 40, MW = 24, MH = 20;
const BUILDINGS = [
  { id: "pizza", name: "Pizzeria Zwina", e: "🍕", x: 2, y: 2, w: 5, h: 4, wall: "#f6d7b0", roof: "#C0492B" },
  { id: "souk", name: "Souk stall", e: "🧺", x: 10, y: 2, w: 4, h: 3, wall: "#f3e2c0", roof: "#D9A441" },
  { id: "shop", name: "7anut Si Brahim", e: "🏪", x: 17, y: 2, w: 5, h: 4, wall: "#e8f0e0", roof: "#1F5E4B" },
  { id: "cafe", name: "Café Atay", e: "🍵", x: 2, y: 13, w: 5, h: 4, wall: "#e9e0f3", roof: "#6a4c93" },
  { id: "baladiya", name: "Baladiya", e: "🏛️", x: 10, y: 14, w: 4, h: 3, wall: "#f1ece4", roof: "#8a6d4b" },
  { id: "taxi", name: "Taxi rank", e: "🚕", x: 17, y: 13, w: 5, h: 4, wall: "#fff3c4", roof: "#333333" },
];
BUILDINGS.forEach(b => b.door = { x: b.x + Math.floor(b.w / 2), y: b.y + b.h });
const BUSINESS = { pizza: "Pizzeria Zwina", shop: "7anut Si Brahim", cafe: "Café Atay", taxi: "Taxi" };
const STOCK = {
  pizza: { what: "pizza kits", e: "🍕", n: 10, cost: 60 }, shop: { what: "shop goods", e: "📦", n: 10, cost: 50 },
  cafe: { what: "café supplies", e: "🫖", n: 10, cost: 40 }, taxi: { what: "fuel (10 rides)", e: "⛽", n: 10, cost: 50 },
};
const UPGRADES = [
  { id: "pizza_patience", kind: "pizza", name: "Wood-fired oven", desc: "Bakes twice as fast, customers wait longer", cost: 80 },
  { id: "pizza_tips", kind: "pizza", name: "Terrace tables", desc: "+50% tips", cost: 120 },
  { id: "shop_patience", kind: "shop", name: "Friendly sign", desc: "Customers wait longer", cost: 80 },
  { id: "shop_tips", kind: "shop", name: "Tip jar", desc: "+50% tips", cost: 120 },
  { id: "cafe_patience", kind: "cafe", name: "Comfy cushions", desc: "Customers wait longer", cost: 80 },
  { id: "cafe_tips", kind: "cafe", name: "Mint garden", desc: "+50% tips", cost: 120 },
  { id: "taxi_patience", kind: "taxi", name: "Air conditioning", desc: "Passengers wait longer", cost: 80 },
  { id: "taxi_tips", kind: "taxi", name: "Chaabi radio", desc: "+50% tips", cost: 120 },
];
const DECOS = [
  { id: "flowers", name: "Flower pots", e: "🌺", cost: 20, spots: [[8.5, 7], [15.5, 7], [8.5, 12.5], [15.5, 12.5], [1.2, 7], [22.8, 7]] },
  { id: "palms", name: "Palm trees", e: "🌴", cost: 40, spots: [[1, 1], [23, 1], [1, 19], [23, 19], [8, 9.5], [16, 9.5]] },
  { id: "lanterns", name: "Lanterns", e: "🏮", cost: 30, spots: [[4.5, 6.6], [19.5, 6.6], [4.5, 17.6], [19.5, 17.6]] },
  { id: "fountain", name: "Fountain", e: "⛲", cost: 80, spots: [[12, 10]], big: true },
  { id: "benches", name: "Benches", e: "🪑", cost: 25, spots: [[10, 11.5], [14, 11.5]] },
  { id: "cats", name: "Street cats", e: "🐈", cost: 15, spots: [[6, 11], [18.5, 8.5], [13.5, 5.6]] },
];
const VILLAGERS = [["👵", "Lalla Zahra"], ["👨‍🦳", "3ammi Driss"], ["🧕", "Fatima"], ["👦", "Ayoub"], ["🧔", "Si Mustapha"]];
const TALKS = [
  { c: P("salam! labas 3lik?", "سلام! لاباس عليك؟", "Hi! Are you well?"), ok: P("labas, l-7amdulillah", "لاباس، الحمد لله", "Fine, thank God") },
  { c: P("ana smiti Driss", "أنا سميتي إدريس", "My name is Driss"), ok: P("metsharfin", "متشرفين", "Nice to meet you") },
  { c: P("fin ghadi?", "فين غادي؟", "Where are you going?"), ok: P("ghadi l l-7anut", "غادي للحانوت", "I'm going to the shop") },
  { c: P("bghiti atay?", "بغيتي أتاي؟", "Do you want some tea?"), ok: P("iyeh, shukran", "إيه، شكرا", "Yes, thanks") },
  { c: P("kidayra l-khedma?", "كيدايرة الخدمة؟", "How's work going?"), ok: P("mzyana, l-7amdulillah", "مزيانة، الحمد لله", "Good, thank God") },
  { c: P("wash nta mn hna?", "واش نتا من هنا؟", "Are you from here?"), ok: P("la, ana mn l-burtughal", "لا، أنا من البرتغال", "No, I'm from Portugal") },
  { c: P("llah y3awnek!", "الله يعاونك", "May God help you (good luck with the work)!"), ok: P("amin, shukran", "آمين، شكرا", "Amen, thanks") },
  { c: P("fin kayna l-pizzeria?", "فين كاينة البيتزيريا؟", "Where is the pizzeria?"), ok: P("temma, 9rib", "تما، قريب", "Over there, close by") },
  { c: P("tsba7 3la khir", "تصبح على خير", "Good night"), ok: P("w nta mn ahlu", "وانتا من أهلو", "You too (reply)") },
  { c: P("sme7 liya, fin kayn t-taxi?", "سمح ليا، فين كاين الطاكسي؟", "Excuse me, where is the taxi?"), ok: P("hna, 3la limen", "هنا، على ليمن", "Here, on the right") },
];

let V = null, vRAF = null;
function stopVillage() { if (vRAF) cancelAnimationFrame(vRAF); vRAF = null; if (V) { window.removeEventListener("keydown", V.kd); window.removeEventListener("keyup", V.ku); } V = null; }

// walkable grid
function blocked(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return true;
  return BUILDINGS.some(b => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h);
}
function bfs(sx, sy, gx, gy) {
  const key = (x, y) => y * MW + x, prev = new Map([[key(sx, sy), -1]]), q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift(); if (x === gx && y === gy) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (!blocked(nx, ny) && !prev.has(k)) { prev.set(k, key(x, y)); q.push([nx, ny]); }
    }
  }
  if (!prev.has(key(gx, gy))) return [];
  const path = []; let k = key(gx, gy);
  while (k !== -1 && k !== key(sx, sy)) { path.unshift([k % MW + 0.5, Math.floor(k / MW) + 0.5]); k = prev.get(k); }
  return path;
}
function randomFree() { for (;;) { const x = Math.floor(Math.random() * (MW - 2)) + 1, y = Math.floor(Math.random() * (MH - 2)) + 1; if (!blocked(x, y)) return [x, y]; } }

function vTown(fromKind) {
  stopGameTimers(); stopVillage(); G = null;
  const g = gameState();
  const start = fromKind ? BUILDINGS.find(b => b.id === fromKind).door : { x: 12, y: 8 };
  V = { p: { x: start.x + 0.5, y: start.y + 0.5, path: [] }, pending: null, keys: {}, last: performance.now(),
    npcs: VILLAGERS.map(([e, name], i) => { const [x, y] = randomFree(); return { e, name, x: x + 0.5, y: y + 0.5, path: [], wait: Math.random() * 3, i }; }) };
  $("#view").innerHTML = `
  <div class="vhud"><span>💰 <b id="vCoins">${g.coins}</b> dh</span><span>📦 ${Object.keys(STOCK).map(k => STOCK[k].e + g.stock[k]).join(" ")}</span></div>
  <div class="vwrap"><canvas id="vc"></canvas><button class="btn vact" id="vAct" hidden></button></div>
  <p class="note center">Tap where you want to walk (arrow keys on PC). Tap a building to go in, tap a villager to chat.</p>
  <div id="modal"></div>`;
  const cv = $("#vc"), dpr = window.devicePixelRatio || 1;
  const W = cv.parentElement.clientWidth, H = Math.max(340, Math.min(window.innerHeight - 230, 640));
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + "px";
  V.cv = cv; V.ctx = cv.getContext("2d"); V.dpr = dpr;
  V.Z = Math.max(0.62, Math.min(1, W / (13 * T)));            // zoom out on phones so you see more of the village
  V.W = W / V.Z; V.H = H / V.Z;                                  // view size in world pixels
  cv.addEventListener("click", e => { const r = cv.getBoundingClientRect(); onTap(e.clientX - r.left, e.clientY - r.top); });
  V.kd = e => { if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"].includes(e.key) && !document.querySelector(".modal-bg")) { V.keys[e.key] = true; V.p.path = []; e.preventDefault(); } };
  V.ku = e => { if (V) delete V.keys[e.key]; };
  window.addEventListener("keydown", V.kd); window.addEventListener("keyup", V.ku);
  $("#vAct").onclick = () => V.near && interact(V.near);
  // idle income & welcome
  const hours = Math.min(8, (Date.now() - g.last) / 3.6e6), shops = Object.keys(STOCK).filter(k => g.stock[k] > 0).length;
  const idle = Math.floor(hours * 3 * shops);
  g.last = Date.now();
  if (g.welcome) { g.welcome = false; save(); showModal(`<div class="big center">🏘️</div><h3 class="center">Welcome to your village!</h3>
    <p>You own 4 businesses: a pizzeria, a corner shop (7anut), a café and a taxi. Walk into one to work. Customers only speak Darija.</p>
    <p>Earn dirhams, buy stock at the <b>Souk stall</b> 🧺, and upgrade or decorate at the <b>Baladiya</b> 🏛️ (town hall). Villagers in the street want to chat too.</p>
    <p>Here's <b>100 dh</b> and some stock to start. bslama! 👋</p><button class="btn block" data-close>Yallah!</button>`); }
  else if (idle > 0) { g.coins += idle; save(); showModal(`<div class="big center">💤</div><p class="center">While you were away, your shops earned <b>${idle} dh</b>.</p><button class="btn block" data-close>Nice!</button>`); }
  else save();
  vRAF = requestAnimationFrame(loop);
}

function onTap(sx, sy) {
  if (document.querySelector(".modal-bg")) return;
  const cam = camera(), wx = (sx / V.Z + cam.x) / T, wy = (sy / V.Z + cam.y) / T;
  const npc = V.npcs.find(n => Math.hypot(n.x - wx, n.y - wy) < 0.8);
  if (npc) { V.pending = { type: "npc", npc }; goTo(Math.floor(npc.x), Math.floor(npc.y)); return; }
  const b = BUILDINGS.find(b => wx >= b.x && wx < b.x + b.w && wy >= b.y - 0.6 && wy < b.y + b.h);
  if (b) { V.pending = { type: "b", b }; goTo(b.door.x, b.door.y); return; }
  V.pending = null; goTo(Math.floor(wx), Math.floor(wy));
}
function goTo(tx, ty) {
  if (blocked(tx, ty)) return;
  V.p.path = bfs(Math.floor(V.p.x), Math.floor(V.p.y), tx, ty);
  if (!V.p.path.length && Math.floor(V.p.x) === tx && Math.floor(V.p.y) === ty) arrive();
}
function arrive() { if (V.pending) { const t = V.pending; V.pending = null; interact(t); } }

function moveAlong(o, dt, speed) {
  if (!o.path.length) return false;
  const [tx, ty] = o.path[0], dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy), step = speed * dt;
  if (d <= step) { o.x = tx; o.y = ty; o.path.shift(); return !o.path.length; }
  o.x += dx / d * step; o.y += dy / d * step; return false;
}
function loop(now) {
  if (!V) return;
  const dt = Math.min(0.05, (now - V.last) / 1000); V.last = now;
  // keyboard
  const k = V.keys; let kx = (k.ArrowRight || k.d ? 1 : 0) - (k.ArrowLeft || k.a ? 1 : 0), ky = (k.ArrowDown || k.s ? 1 : 0) - (k.ArrowUp || k.w ? 1 : 0);
  if (kx || ky) {
    const sp = 4 * dt / Math.hypot(kx, ky), nx = V.p.x + kx * sp, ny = V.p.y + ky * sp;
    if (!blocked(Math.floor(nx), Math.floor(V.p.y))) V.p.x = nx;
    if (!blocked(Math.floor(V.p.x), Math.floor(ny))) V.p.y = ny;
  } else if (moveAlong(V.p, dt, 4.5)) { arrive(); if (!V) return; }
  // villagers wander
  for (const n of V.npcs) {
    if (n.path.length) moveAlong(n, dt, 1.2);
    else if ((n.wait -= dt) <= 0) { const [x, y] = randomFree(); n.path = bfs(Math.floor(n.x), Math.floor(n.y), x, y).slice(0, 6); n.wait = 2 + Math.random() * 4; }
  }
  if (V.pending && V.pending.type === "npc" && Math.hypot(V.pending.npc.x - V.p.x, V.pending.npc.y - V.p.y) < 1.2) { V.p.path = []; arrive(); if (!V) return; }
  // nearby thing for the action button
  const nearB = BUILDINGS.find(b => Math.hypot(b.door.x + 0.5 - V.p.x, b.door.y + 0.5 - V.p.y) < 0.9);
  const nearN = V.npcs.find(n => Math.hypot(n.x - V.p.x, n.y - V.p.y) < 1.2);
  V.near = nearN ? { type: "npc", npc: nearN } : nearB ? { type: "b", b: nearB } : null;
  const act = $("#vAct");
  if (act) { if (V.near && !document.querySelector(".modal-bg")) { act.hidden = false; act.textContent = V.near.type === "npc" ? `💬 Talk to ${V.near.npc.name}` : `🚪 Enter ${V.near.b.name}`; } else act.hidden = true; }
  draw();
  vRAF = requestAnimationFrame(loop);
}
function camera() {
  return { x: Math.max(0, Math.min(MW * T - V.W, V.p.x * T - V.W / 2)), y: Math.max(0, Math.min(MH * T - V.H, V.p.y * T - V.H / 2)) };
}
function emoji(ctx, e, x, y, size) { ctx.fillStyle = "#000"; ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(e, x, y); }
function draw() {
  const ctx = V.ctx, cam = camera(), g = gameState();
  ctx.setTransform(V.dpr * V.Z, 0, 0, V.dpr * V.Z, 0, 0);
  ctx.fillStyle = "#ecd9b0"; ctx.fillRect(0, 0, V.W, V.H);
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  // grass corners & paths
  ctx.fillStyle = "#a9cf86";
  [[0, 7, 8, 5], [16, 7, 8, 5]].forEach(([x, y, w, h]) => ctx.fillRect(x * T, y * T, w * T, h * T));
  ctx.fillStyle = "#d8bf8f";
  ctx.fillRect(0, 6 * T, MW * T, 1 * T); ctx.fillRect(0, 12 * T, MW * T, 1 * T); ctx.fillRect(11 * T, 0, 2 * T, MH * T);
  // plaza tiles
  ctx.fillStyle = "#e2c89a"; ctx.fillRect(8 * T, 7 * T, 8 * T, 5 * T);
  ctx.strokeStyle = "rgba(0,0,0,.05)";
  for (let x = 8; x <= 16; x++) { ctx.beginPath(); ctx.moveTo(x * T, 7 * T); ctx.lineTo(x * T, 12 * T); ctx.stroke(); }
  for (let y = 7; y <= 12; y++) { ctx.beginPath(); ctx.moveTo(8 * T, y * T); ctx.lineTo(16 * T, y * T); ctx.stroke(); }
  // outer wall
  ctx.strokeStyle = "#c27a4a"; ctx.lineWidth = 8; ctx.strokeRect(4, 4, MW * T - 8, MH * T - 8); ctx.lineWidth = 1;
  // decorations
  DECOS.forEach(d => { if (g.deco[d.id]) d.spots.forEach(([x, y]) => emoji(ctx, d.e, x * T, y * T, d.big ? 64 : 28)); });
  // buildings
  for (const b of BUILDINGS) {
    const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T;
    ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(x + 6, y + 8, w, h);
    ctx.fillStyle = b.wall; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = b.roof; ctx.fillRect(x - 4, y - 10, w + 8, 22);
    ctx.fillStyle = "rgba(255,255,255,.35)"; for (let sx = x - 4; sx < x + w + 4; sx += 24) ctx.fillRect(sx, y - 10, 12, 22);
    emoji(ctx, b.e, x + w / 2, y + h / 2 - 2, 46);
    ctx.fillStyle = "#5a3d2b"; ctx.fillRect(b.door.x * T + 8, y + h - 18, T - 16, 18);
    ctx.font = "bold 13px -apple-system,Segoe UI,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const tw = ctx.measureText(b.name).width + 12; ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fillRect(x + w / 2 - tw / 2, y + 16, tw, 18);
    ctx.fillStyle = "#1f2421"; ctx.fillText(b.name, x + w / 2, y + 25);
    if (STOCK[b.id] && g.stock[b.id] <= 0) emoji(ctx, "⚠️", x + w - 10, y + 22, 18);
  }
  // people, sorted by y
  const people = [...V.npcs.map(n => ({ e: n.e, x: n.x, y: n.y, label: n.name, talked: g.talked[n.name] === dayStr() })), { e: "🧍", x: V.p.x, y: V.p.y, label: "ana (me)", me: true }].sort((a, b) => a.y - b.y);
  for (const p of people) {
    ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(p.x * T, p.y * T + 14, 12, 5, 0, 0, 7); ctx.fill();
    emoji(ctx, p.e, p.x * T, p.y * T - 4, p.me ? 34 : 30);
    ctx.font = "11px -apple-system,Segoe UI,sans-serif"; ctx.fillStyle = p.me ? "#C0492B" : "#1f2421"; ctx.fillText(p.label, p.x * T, p.y * T - 26);
    if (!p.me && !p.talked) emoji(ctx, "💬", p.x * T + 16, p.y * T - 18, 14);
  }
  if (V.p.path.length) { const [tx, ty] = V.p.path[V.p.path.length - 1]; ctx.strokeStyle = "#C0492B"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tx * T, ty * T, 8, 0, 7); ctx.stroke(); ctx.lineWidth = 1; }
  ctx.restore();
}

// ---------- interactions ----------
function showModal(html) {
  $("#modal").innerHTML = `<div class="modal-bg"><div class="modal">${html}</div></div>`;
  document.querySelectorAll("[data-close]").forEach(b => b.onclick = closeModal);
}
function closeModal() { const m = $("#modal"); if (m) m.innerHTML = ""; const c = $("#vCoins"); if (c) c.textContent = gameState().coins; }
function interact(t) {
  if (t.type === "npc") return talkTo(t.npc);
  const b = t.b;
  if (b.id === "souk") return soukModal();
  if (b.id === "baladiya") return baladiyaModal("up");
  if (gameState().stock[b.id] <= 0) return showModal(`<div class="big center">📦</div><p class="center"><b>${esc(b.name)}</b> has no stock. Buy some at the Souk stall 🧺 first.</p><button class="btn block" data-close>OK</button>`);
  stopVillage(); startDay(b.id);
}
function talkTo(n) {
  const g = gameState(), t = TALKS[(n.i + new Date().getDate() + (n.round = (n.round || 0) + 1)) % TALKS.length];
  const others = shuffle([...WRONG_LINES, ...TALKS.filter(x => x !== t).map(x => x.ok)]).slice(0, 2);
  const opts = shuffle([t.ok, ...others]);
  let showEn = false;
  const render = picked => {
    const done = picked != null, ok = done && opts[picked] === t.ok;
    showModal(`<div class="customer"><div class="face">${n.e}</div><b>${esc(n.name)}</b></div>
      <div class="bubble"><div class="bd">${esc(t.c.d)}</div>${S.settings.showAr ? `<div class="ar" style="font-size:18px">${esc(t.c.ar)}</div>` : ""}${showEn || done ? `<div class="note">“${esc(t.c.en)}”</div>` : ""}
      <div class="row" style="gap:4px">${canSpeak() ? `<button class="icon-btn" id="nSay">🔊</button>` : ""}<button class="icon-btn" id="nHint">❓</button></div></div>
      ${done ? `<div class="verdict ${ok ? "good" : "bad"}">${ok ? "✅ Correct!" + (g.talked[n.name] === dayStr() ? "" : " +3 dh") : `❌ Better: <b>${esc(t.ok.d)}</b>`}</div>` : `<p class="muted">Answer:</p>`}
      <div class="opts">${opts.map((o, k) => `<div class="optrow"><button class="opt ${done ? (o === t.ok ? "right" : k === picked ? "wrong" : "") : ""}" data-k="${k}">${esc(o.d)}${done ? `<small class="muted"> · ${esc(o.en)}</small>` : ""}</button>${canSpeak() ? `<button class="icon-btn" data-say="${k}">🔊</button>` : ""}</div>`).join("")}</div>
      <button class="btn alt block" style="margin-top:12px" data-close>${done ? "bslama 👋" : "Walk away"}</button>`);
    const s = $("#nSay"); if (s) s.onclick = () => say(t.c);
    $("#nHint").onclick = () => { showEn = true; render(picked); };
    document.querySelectorAll("[data-say]").forEach(b => b.onclick = () => say(opts[+b.dataset.say]));
    if (!done) document.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
      const k = +b.dataset.k;
      if (opts[k] === t.ok && g.talked[n.name] !== dayStr()) { g.coins += 3; g.talked[n.name] = dayStr(); g.friends[n.name] = (g.friends[n.name] || 0) + 1; }
      addActivity(false); save(); say(t.ok); render(k);
    });
  };
  render(null); say(t.c);
}
function soukModal() {
  const g = gameState();
  showModal(`<div class="big center">🧺</div><h3 class="center">Souk stall</h3><p class="muted center">Buy stock for your businesses. You have 💰 ${g.coins} dh.</p>
    ${Object.entries(STOCK).map(([k, s]) => `<div class="buyrow"><span>${s.e} <b>${esc(BUSINESS[k])}</b><br><small class="muted">${s.n} ${esc(s.what)} · you have ${g.stock[k]}</small></span>
      <button class="btn small" data-buy="${k}" ${g.coins < s.cost ? "disabled" : ""}>${s.cost} dh</button></div>`).join("")}
    <button class="btn alt block" style="margin-top:12px" data-close>Close</button>`);
  document.querySelectorAll("[data-buy]").forEach(b => b.onclick = () => {
    const s = STOCK[b.dataset.buy]; if (g.coins < s.cost) return;
    g.coins -= s.cost; g.stock[b.dataset.buy] += s.n; save(); toast(`shukran! +${s.n} ${s.what}`); soukModal(); refreshHud();
  });
}
function refreshHud() { const h = document.querySelector(".vhud"); if (!h) return; const g = gameState(); h.innerHTML = `<span>💰 <b id="vCoins">${g.coins}</b> dh</span><span>📦 ${Object.keys(STOCK).map(k => STOCK[k].e + g.stock[k]).join(" ")}</span>`; }
function baladiyaModal(tabName) {
  const g = gameState();
  const list = tabName === "up"
    ? UPGRADES.map(u => `<div class="buyrow"><span><b>${esc(u.name)}</b> <small class="muted">· ${esc(BUSINESS[u.kind])}</small><br><small class="muted">${esc(u.desc)}</small></span>
        ${g.up[u.id] ? `<span class="muted">✅ owned</span>` : `<button class="btn small" data-up="${u.id}" ${g.coins < u.cost ? "disabled" : ""}>${u.cost} dh</button>`}</div>`).join("")
    : DECOS.map(d => `<div class="buyrow"><span>${d.e} <b>${esc(d.name)}</b></span>
        ${g.deco[d.id] ? `<span class="muted">✅ placed</span>` : `<button class="btn small" data-deco="${d.id}" ${g.coins < d.cost ? "disabled" : ""}>${d.cost} dh</button>`}</div>`).join("");
  showModal(`<div class="big center">🏛️</div><h3 class="center">Baladiya (town hall)</h3><p class="muted center">💰 ${g.coins} dh · served ${g.served} customers</p>
    <div class="seg"><button data-tabm="up" class="${tabName === "up" ? "on" : ""}">Upgrades</button><button data-tabm="deco" class="${tabName === "deco" ? "on" : ""}">Decorate</button></div>
    ${list}<button class="btn alt block" style="margin-top:12px" data-close>Close</button>`);
  document.querySelectorAll("[data-tabm]").forEach(b => b.onclick = () => baladiyaModal(b.dataset.tabm));
  document.querySelectorAll("[data-up]").forEach(b => b.onclick = () => { const u = UPGRADES.find(x => x.id === b.dataset.up); if (g.coins < u.cost) return; g.coins -= u.cost; g.up[u.id] = true; save(); toast("mabrouk! " + u.name); refreshHud(); baladiyaModal("up"); });
  document.querySelectorAll("[data-deco]").forEach(b => b.onclick = () => { const d = DECOS.find(x => x.id === b.dataset.deco); if (g.coins < d.cost) return; g.coins -= d.cost; g.deco[d.id] = true; save(); toast("zwin! " + d.name + " placed"); refreshHud(); baladiyaModal("deco"); });
}
