// Gilded Current — a river-duel card game.
// Hook: every card bends the river. Match the Current's suit to FLOW
// (streak multiplier), break it with another suit to steal momentum + draw.
// Out-duel five river captains; draft a card after each victory.
import { SUITS, SUIT_KEYS, CARDS, CARD_BY_ID, STARTER_DECK, CAPTAINS } from "./cards.js";
import { sfx, setMuted, startPad, setFlowLevel } from "./audio.js";
import { Shake, Particles, stagger } from "./juice.js";
import { cardArt, captainPortrait, ferrymanPortrait } from "./art.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("reduced");
if (reducedMotion) document.body.classList.add("reduced");

// Seeded RNG so screenshot staging and tests are deterministic.
let seed = (parseInt(params.get("seed") || "20261218", 10) >>> 0) || 1;
function rand() { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
const pick = (a) => a[(rand() * a.length) | 0];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wait = (ms) => new Promise((r) => setTimeout(r, reducedMotion ? Math.min(ms, 60) : ms));

const S = {
  screen: "title", captainIdx: 0, turn: 1, busy: false,
  tutorialDone: !!localStorage.getItem("gilded-tutorial-done") || +(localStorage.getItem("gilded-best") || 0) > 0, tutStep: 0,
  player: null, rival: null, current: null, streak: 0, momentum: 0,
  lane: [], score: 0, deckList: [...STARTER_DECK], wins: 0, best: +(localStorage.getItem("gilded-best") || 0),
  sound: true, stats: { damage: 0, bestFlow: 0, cardsPlayed: 0 },
  edict: null, turnSuits: [], confluenceDone: false, log: [],
};
// River Edicts: one blessing per duel, rolled at the lock-gate. They change
// how you build FLOW/BREAK lines, so no two duels play quite alike.
export const EDICTS = [
  { id: "ember-dawn", icon: "♨", name: "Ember Dawn", text: "Your EMBER attacks deal +2." },
  { id: "high-tide", icon: "≋", name: "High Tide", text: "Your BREAKs steal +1 extra momentum." },
  { id: "leafshade", icon: "❦", name: "Leafshade", text: "Your shield & healing gain +3." },
  { id: "starfall", icon: "★", name: "Starfall", text: "FLOW grows +75% per streak (not +50%)." },
  { id: "swift-current", icon: "↯", name: "Swift Current", text: "Start this duel with +1 energy and a 6th card." },
  { id: "gilded-bank", icon: "✦", name: "Gilded Bank", text: "Momentum starts +2 toward you." },
];
function edictBonus(card, isPlayer) {
  if (!isPlayer || !S.edict) return 0;
  if (S.edict.id === "ember-dawn" && card.suit === "ember" && ["strike","nova","drain","hex"].includes(card.kind)) return 2;
  if (S.edict.id === "leafshade" && ["guard","mend"].includes(card.kind)) return 3;
  return 0;
}
function addLog(text) { S.log = [text, ...S.log].slice(0, 3); }
function newDuelist(hp, deckIds) {
  return { hp, maxHp: hp, shield: 0, energy: 3, maxEnergy: 3, weak: 0,
           deck: shuffle([...deckIds]), hand: [], discard: [] };
}
function drawCards(who, n) {
  for (let i = 0; i < n; i++) {
    if (!who.deck.length) { who.deck = shuffle(who.discard.splice(0)); if (!who.deck.length) break; }
    if (who.hand.length < 8) who.hand.push(who.deck.pop());
  }
}

/* ---------------- rendering ---------------- */
const shake = new Shake({ maxOffset: 13 });
const particles = new Particles(420);
const fxCtx = $("fx").getContext("2d");
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
  fxCtx.clearRect(0, 0, 1280, 720);
  particles.update(dt); particles.draw(fxCtx);
  if (!reducedMotion) { const o = shake.update(dt); $("table").style.transform = `translate(${o.x}px,${o.y}px) rotate(${o.rot}rad)`; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function burst(x, y, count, colors) { if (!reducedMotion) particles.burst(x, y, { count, colors }); }
const SUIT_COLORS = { ember: ["#ff7a3c", "#ffb37a", "#ffd166"], tide: ["#2fd4c4", "#8fe8dc", "#fff"], leaf: ["#7ee081", "#c6f5c6", "#ffd166"], star: ["#ffd166", "#fff3c4", "#e8b64c"] };

const KIND_ICON = { strike: "⚔", nova: "☄", drain: "⚔♥", guard: "⛨", mend: "♥", draw: "🂡", surge: "⚡", hex: "☾" };
// What this card would actually do if played right now (FLOW + Edict included).
function previewValue(card) {
  const streakAfter = !S.current ? 1 : card.suit === S.current ? Math.min(5, S.streak + 1) : 1;
  const per = S.edict && S.edict.id === "starfall" ? 0.75 : 0.5;
  const mult = 1 + Math.max(0, streakAfter - 1) * per;
  const value = Math.round(card.power * mult) + edictBonus(card, true);
  const through = card.kind === "nova" ? value : Math.max(0, value - (S.rival ? S.rival.shield : 0));
  const lethal = ["strike","nova","drain","hex"].includes(card.kind) && S.rival && through >= S.rival.hp && S.rival.hp > 0;
  return { value, streakAfter, lethal };
}
/* Best-play advisor (v4): one gold ribbon on the strongest playable card,
   so a first-time player always sees a good move at a glance. Scoring is
   honest and explainable: lethal first, then real damage through shield,
   Confluence completion, survival when hurt, FLOW growth, BREAK value. */
function bestPlay() {
  if (!S.player || !S.rival || S.screen !== "duel") return null;
  let best = null;
  S.player.hand.forEach((id, i) => {
    const c = CARD_BY_ID[id];
    if (c.cost > S.player.energy) return;
    const pv = previewValue(c);
    const isFlow = S.current && c.suit === S.current;
    const isBreak = S.current && c.suit !== S.current;
    const through = c.kind === "nova" ? pv.value : Math.max(0, pv.value - S.rival.shield);
    let score = -c.cost * 0.4, reason = "solid play";
    if (["strike", "nova", "drain", "hex"].includes(c.kind)) { score += through * 2; reason = `${through} damage through shield`; }
    if (c.kind === "guard") { const need = S.player.hp <= 14 ? 1.6 : 0.7; score += pv.value * need; reason = `+${pv.value} shield before their turn`; }
    if (c.kind === "mend" || c.kind === "drain") { const missing = S.player.maxHp - S.player.hp; score += Math.min(pv.value, missing) * (S.player.hp <= 14 ? 1.8 : 0.6); if (S.player.hp <= 14) reason = "heal while you are hurt"; }
    if (c.kind === "draw" || c.kind === "surge") { score += 9; reason = "more cards, more options"; }
    if (isFlow) { score += pv.streakAfter * 3; if (reason === "solid play") reason = `FLOW \u00d7${pv.streakAfter} grows your power`; }
    if (isBreak) { score += 5; if (reason === "solid play") reason = "BREAK: steal momentum + draw"; }
    if (!S.confluenceDone && !S.turnSuits.includes(c.suit) && S.turnSuits.length === 2) { score += 14; reason = "completes Confluence: +1 energy, draw, heal 3"; }
    if (pv.lethal) { score += 1000; reason = "lethal \u2014 ends the duel now"; }
    if (!best || score > best.score) best = { i, score, reason };
  });
  return best;
}
function cardHTML(card, extra = "", preview = false) {
  const suit = SUITS[card.suit];
  const pv = preview ? previewValue(card) : null;
  const badge = pv ? `<span class="pv ${pv.lethal ? "lethal" : ""}">${pv.lethal ? "☠ LETHAL " : ""}${KIND_ICON[card.kind]} ${pv.value}</span>` : "";
  return `<span class="cost">${card.cost}</span><span class="suit-ic">${suit.icon}</span>
    <div class="art">${cardArt(card)}</div><div class="cname">${card.name}</div>
    <div class="ctype">${suit.name} · ${card.kind}${card.rare ? " · rare" : ""}</div>
    <div class="ctext">${card.text}</div>${badge}${extra}`;
}
function renderLadder() {
  $("ladder").innerHTML = CAPTAINS.map((c, i) =>
    `<span class="rung ${i === S.captainIdx && S.screen !== "title" ? "now" : i < S.wins ? "done" : ""}">${c.face} ${c.name.split(" ").pop()}</span>`).join("");
}
function renderPanels() {
  const cap = CAPTAINS[S.captainIdx], p = S.player, r = S.rival;
  $("rival-name").textContent = cap.name; $("rival-title").textContent = cap.title;
  $("rival-face").innerHTML = captainPortrait(cap, S.captainIdx);
  if (!$("player-face").dataset.done) { $("player-face").innerHTML = ferrymanPortrait(); $("player-face").dataset.done = "1"; }
  const ed = $("edict-chip");
  if (S.edict) { ed.hidden = false; ed.innerHTML = `${S.edict.icon} <b>${S.edict.name}</b> — ${S.edict.text}`; } else ed.hidden = true;
  $("confluence").innerHTML = SUIT_KEYS.map((k) =>
    `<span class="conf-pip ${k} ${S.turnSuits.includes(k) ? "lit" : ""}" title="${SUITS[k].name} played this turn">${SUITS[k].icon}</span>`).join("")
    + `<span class="conf-label">${S.confluenceDone ? "CONFLUENCE ✓" : "3 suits = Confluence"}</span>`;
  $("log").innerHTML = S.log.map((l) => `<div>${l}</div>`).join("");
  $("rival-portrait").style.background = `radial-gradient(circle at 32% 28%, ${cap.hue}, #1c1030 78%)`;
  $("rival-hp").textContent = Math.max(0, r.hp); $("player-hp").textContent = Math.max(0, p.hp);
  for (const [fillId, ghostId, who] of [["rival-hp-fill", "rival-hp-ghost", r], ["player-hp-fill", "player-hp-ghost", p]]) {
    const pctHp = clamp((who.hp / who.maxHp) * 100, 0, 100), ghost = $(ghostId);
    $(fillId).style.width = `${pctHp}%`;
    // Ghost bar: damage leaves a pale trail that drains after a beat;
    // healing snaps the ghost up with the fill so it never lies low.
    if (pctHp >= parseFloat(ghost.dataset.pct || "100")) { ghost.style.transitionDelay = "0s"; }
    else ghost.style.transitionDelay = ".38s";
    ghost.style.width = `${pctHp}%`; ghost.dataset.pct = pctHp;
  }
  setFlowLevel(S.screen === "duel" ? S.streak : 0);
  for (const [id, who] of [["rival-shield", r], ["player-shield", p]]) {
    $(id).hidden = who.shield <= 0; $(id).textContent = `⛨ ${who.shield}`;
  }
  $("energy-row").innerHTML = Array.from({ length: p.maxEnergy }, (_, i) =>
    `<span class="orb ${i < p.energy ? "full" : ""}"></span>`).join("") + `<span>ENERGY ${p.energy}/${p.maxEnergy}</span>`;
  $("deck-count").textContent = p.deck.length; $("rival-deck-count").textContent = r.deck.length;
  $("score-chip").textContent = `★ ${S.score}`;
  const orb = $("current-icon");
  orb.className = S.current || ""; orb.id = "current-icon";
  orb.textContent = S.current ? SUITS[S.current].icon : "≋";
  $("current-label").innerHTML = `THE CURRENT<br><b>${S.current ? SUITS[S.current].name : "STILL WATER"}</b>`;
  const pct = 50 + S.momentum * 10;
  $("momentum-needle").style.left = `${pct}%`;
  const fill = $("momentum-fill");
  fill.style.left = `${Math.min(50, pct)}%`; fill.style.width = `${Math.abs(pct - 50)}%`;
  const badge = $("combo-badge");
  badge.hidden = S.streak < 2;
  if (S.streak >= 2) badge.textContent = `FLOW ×${S.streak} · power +${Math.round((S.streak - 1) * (S.edict && S.edict.id === "starfall" ? 75 : 50))}%`;
  renderLadder();
}
function renderHand(dealt = false) {
  const hand = $("hand"), n = S.player.hand.length;
  const advisor = S.screen === "duel" && !S.busy ? bestPlay() : null;
  const firstMatch = S.player.hand.findIndex((id) => { const c = CARD_BY_ID[id]; return c.cost <= S.player.energy && (!S.current || c.suit === S.current); });
  hand.innerHTML = S.player.hand.map((id, i) => {
    const c = CARD_BY_ID[id], playable = !S.busy && c.cost <= S.player.energy && S.screen === "duel";
    const tilt = (i - (n - 1) / 2) * 3.2, lift = Math.abs(i - (n - 1) / 2) * 5;
    const isFlow = S.current && c.suit === S.current;
    const tag = S.current ? (isFlow ? `<span class="flow-tag flow">FLOW ×${Math.min(5, S.streak + 1)}!</span>` : `<span class="flow-tag break">BREAK +draw</span>`) : "";
    const ribbon = advisor && advisor.i === i ? `<span class="best-tag" title="Best play: ${advisor.reason}">★ BEST PLAY</span>` : "";
    return `<button class="card ${c.suit} ${c.rare ? "rare" : ""} ${isFlow ? "is-flow" : S.current ? "is-break" : ""} ${playable ? "" : "unplayable"} ${advisor && advisor.i === i ? "best-play" : ""} ${!S.tutorialDone && i === firstMatch && S.screen === "duel" ? "tutorial" : ""} ${dealt ? "dealt" : ""}"
      data-i="${i}" style="--tilt:${tilt}deg;--lift:${lift}px;--d:${stagger(i)}ms" aria-label="${c.name}, cost ${c.cost}${advisor && advisor.i === i ? ", best play: " + advisor.reason : ""}">${cardHTML(c, tag + ribbon, true)}</button>`;
  }).join("");
  hand.querySelectorAll(".card").forEach((el) => {
    el.addEventListener("click", () => playFromHand(+el.dataset.i, el));
    el.addEventListener("mouseenter", () => sfx("hover"));
    bindTilt(el);
  });
  $("rival-hand").innerHTML = S.rival.hand.map((_, i) => {
    const m = S.rival.hand.length, tilt = (i - (m - 1) / 2) * -4;
    return `<div class="back-card ${dealt ? "dealt" : ""}" style="--tilt:${tilt}deg;--lift:${Math.abs(i - (m - 1) / 2) * 4}px;--d:${stagger(i)}ms"></div>`;
  }).join("");
  $("played-lane").innerHTML = S.lane.slice(-5).map((id, i, a) => {
    const c = CARD_BY_ID[id];
    return `<div class="card mini ${c.suit} ${c.rare ? "rare" : ""}" style="--tilt:${(i - (a.length - 1) / 2) * 5}deg">${cardHTML(c)}</div>`;
  }).join("");
  $("btn-end").disabled = S.busy || S.screen !== "duel";
}
function renderAll(dealt = false) { renderPanels(); renderHand(dealt); if (S.tutStep) positionTutorial(); }

/* Layered card tilt (technique after Atropos, MIT; written from scratch):
   art/name/cost sit at different translateZ depths, a glare spot follows the
   pointer, rare/FLOW foil sheen shifts with it, shadow projects opposite. */
function bindTilt(el) {
  if (reducedMotion || el.dataset.tiltBound) return;
  el.dataset.tiltBound = "1";
  let raf = 0;
  el.addEventListener("pointermove", (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const px = clamp((e.clientX - r.left) / r.width, 0, 1), py = clamp((e.clientY - r.top) / r.height, 0, 1);
      el.style.setProperty("--ry", `${((px - 0.5) * 17).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - py) * 13).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      el.style.setProperty("--glare", "1");
      el.style.setProperty("--shx", `${((0.5 - px) * 26).toFixed(1)}px`);
    });
  });
  el.addEventListener("pointerleave", () => {
    el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--glare", "0"); el.style.setProperty("--shx", "0px");
  });
}

/* Spotlight tutorial (technique after Driver.js, MIT; written from scratch):
   three action-driven steps in the first duel only. The dim ring never
   blocks the table, Skip is always there, and finishing or skipping is
   remembered so returning players are never bothered again. */
const TUT_STEPS = [
  { target: () => $("current-orb"), text: "This orb is <b>the Current</b>. The last card played sets its suit — match that suit to <b>FLOW</b> for +50% power per streak." },
  { target: () => $("hand").querySelector(".card.tutorial") || $("hand").querySelector(".card:not(.unplayable)"),
    text: "Play the glowing card. Its suit becomes the Current — next turn, matching it starts your <b>FLOW</b> streak." },
  { target: () => $("momentum-wrap"),
    text: "Watch <b>Intent</b> (top-left) to know what is coming, and <b>Momentum</b> here: BREAK with another suit to steal it and draw. Fill it for a River Surge!" },
];
function stageRect(el) {
  const stage = $("stage").getBoundingClientRect(), r = el.getBoundingClientRect(), k = 1280 / stage.width;
  return { left: (r.left - stage.left) * k, top: (r.top - stage.top) * k, width: r.width * k, height: r.height * k };
}
function positionTutorial() {
  if (!S.tutStep || S.screen !== "duel") return;
  const step = TUT_STEPS[S.tutStep - 1], el = step.target();
  if (!el) return;
  const r = stageRect(el), ring = $("tut-ring"), tip = $("tut-tip"), pad = 9;
  ring.style.left = `${r.left - pad}px`; ring.style.top = `${r.top - pad}px`;
  ring.style.width = `${r.width + pad * 2}px`; ring.style.height = `${r.height + pad * 2}px`;
  $("tut-step").textContent = `Step ${S.tutStep} of 3`;
  $("tut-text").innerHTML = step.text;
  $("tut-next").textContent = S.tutStep === 2 ? "Play it ↑" : S.tutStep === 3 ? "Got it ✓" : "Next →";
  const tipW = 318, below = r.top + r.height + 18;
  tip.style.left = `${clamp(r.left + r.width / 2 - tipW / 2, 14, 1280 - tipW - 14)}px`;
  tip.style.top = `${below + 150 < 720 ? below : Math.max(14, r.top - 168)}px`;
  $("rival-intent").classList.toggle("tut-glow", S.tutStep === 3);
}
function showTutorialStep(n) {
  S.tutStep = n;
  $("tutorial").hidden = n === 0;
  if (n) requestAnimationFrame(positionTutorial);
}
function endTutorial() {
  S.tutorialDone = true; S.tutStep = 0;
  localStorage.setItem("gilded-tutorial-done", "1");
  $("tutorial").hidden = true;
  $("rival-intent").classList.remove("tut-glow");
  if (S.screen === "duel") renderAll();
}
function hint(text) { $("hint").textContent = text; }
function banner(text, ms = 1150) {
  const b = $("banner"); b.textContent = text; b.hidden = false;
  b.style.animation = "none"; void b.offsetWidth; b.style.animation = "";
  setTimeout(() => { b.hidden = true; }, reducedMotion ? 500 : ms);
}
function floater(text, x, y, cls = "") {
  const el = document.createElement("div");
  el.className = `floater ${cls}`; el.textContent = text;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  $("floaters").appendChild(el); setTimeout(() => el.remove(), 1200);
}
let speechTimer = 0;
function speak(text) {
  const el = $("speech"); el.textContent = `“${text}”`; el.hidden = false;
  clearTimeout(speechTimer); speechTimer = setTimeout(() => { el.hidden = true; }, 3400);
}
function intentText() {
  const plan = planRival();
  const dmg = plan.reduce((s, id) => { const c = CARD_BY_ID[id]; return s + (["strike", "nova", "drain", "hex"].includes(c.kind) ? Math.round(c.power * CAPTAINS[S.captainIdx].dmg) : 0); }, 0);
  const guard = plan.some((id) => ["guard", "mend"].includes(CARD_BY_ID[id].kind));
  $("rival-intent").innerHTML = plan.length
    ? `Intent: <b>${dmg > 0 ? `⚔ ${Math.max(0, dmg - S.rival.weak)} damage` : "✦ gathering"}</b>${guard ? " · ⛨ will guard" : ""}${S.rival.weak ? ` · Weak −${S.rival.weak}` : ""}`
    : "Intent: watching the water…";
}

/* ---------------- core rules ---------------- */
function flowMultiplier() { const per = S.edict && S.edict.id === "starfall" ? 0.75 : 0.5; return 1 + Math.max(0, S.streak - 1) * per; }
function dealDamage(target, amount, ignoreShield = false) {
  let left = Math.round(amount);
  if (!ignoreShield && target.shield > 0) { const absorbed = Math.min(target.shield, left); target.shield -= absorbed; left -= absorbed; }
  target.hp -= left; return left;
}
function applyCard(card, actor, foe, isPlayer) {
  const mult = flowMultiplier() * (!isPlayer && ["strike", "nova", "drain", "hex"].includes(card.kind) ? CAPTAINS[S.captainIdx].dmg : 1);
  const pow = Math.round(card.power * mult) + edictBonus(card, isPlayer);
  const at = isPlayer ? [210, 92] : [210, 468];
  let dealt = 0;
  switch (card.kind) {
    case "strike": dealt = dealDamage(foe, pow); break;
    case "nova": dealt = dealDamage(foe, pow, true); if (card.bonus) drawCards(actor, card.bonus); break;
    case "drain": dealt = dealDamage(foe, pow); actor.hp = Math.min(actor.maxHp, actor.hp + pow); floater(`+${pow} ♥`, isPlayer ? 210 : 210, isPlayer ? 468 : 92, "heal"); break;
    case "guard": actor.shield = Math.min(24, actor.shield + pow); if (card.bonus) { dealt = dealDamage(foe, Math.round(card.bonus * mult)); if (card.id === "old-growth") actor.hp = Math.min(actor.maxHp, actor.hp + card.bonus); } floater(`⛨ +${pow}`, isPlayer ? 250 : 250, isPlayer ? 462 : 86, "shield"); sfx("shield"); break;
    case "mend": actor.hp = Math.min(actor.maxHp, actor.hp + pow); if (card.bonus) actor.shield = Math.min(24, actor.shield + Math.round(card.bonus * mult)); floater(`+${pow} ♥`, 210, isPlayer ? 468 : 92, "heal"); sfx("heal"); break;
    case "draw": drawCards(actor, card.power); if (card.bonus) actor.energy += card.bonus; sfx("draw"); break;
    case "surge": actor.energy += card.power; if (card.bonus) drawCards(actor, card.bonus); floater(`+${card.power} ⚡`, 250, isPlayer ? 462 : 86, "gold"); break;
    case "hex": dealt = dealDamage(foe, pow); foe.weak = Math.max(foe.weak, card.bonus || 3); break;
  }
  if (card.id === "ripple-jab") drawCards(actor, 1);
  if (card.id === "undertow") S.momentum = clamp(S.momentum + (isPlayer ? 1 : -1), -5, 5);
  if (dealt > 0 || ["strike", "nova", "drain", "hex"].includes(card.kind)) {
    floater(dealt > 0 ? `−${dealt}` : "⛨ blocked", at[0], at[1], "dmg");
    const panel = $(isPlayer ? "rival-panel" : "player-panel");
    panel.classList.remove("shake", "flash-hit"); void panel.offsetWidth;
    panel.classList.add("shake", "flash-hit");
    sfx(dealt >= 10 ? "bigHit" : "hit");
    burst(isPlayer ? 240 : 240, isPlayer ? 110 : 540, dealt >= 10 ? 34 : 16, SUIT_COLORS[card.suit]);
    if (dealt >= 10) shake.add(0.45); else if (dealt >= 6) shake.add(0.22);
    if (isPlayer) { S.score += dealt * 10; S.stats.damage += dealt; }
  }
  return dealt;
}
function bendRiver(card, isPlayer) {
  // Returns "flow" | "break" | "set" and moves momentum/streak.
  if (!S.current) { S.current = card.suit; S.streak = 1; return "set"; }
  if (card.suit === S.current) {
    S.streak = Math.min(5, S.streak + 1);
    S.momentum = clamp(S.momentum + (isPlayer ? 1 : -1), -5, 5);
    return "flow";
  }
  S.current = card.suit; S.streak = 1;
  const steal = 2 + (isPlayer && S.edict && S.edict.id === "high-tide" ? 1 : 0);
  S.momentum = clamp(S.momentum + (isPlayer ? steal : -2), -5, 5);
  return "break";
}
function checkSurge(isPlayer) {
  if (S.momentum >= 5) {
    S.momentum = 2; S.player.energy += 2; banner("RIVER SURGE! +2 ⚡"); sfx("flow");
    burst(640, 300, 42, SUIT_COLORS.star); floater("+2 ⚡ SURGE", 560, 250, "gold");
  } else if (S.momentum <= -5) {
    S.momentum = -2; S.rival.shield = Math.min(24, S.rival.shield + 8);
    banner("THE RIVER TURNS…"); sfx("break"); burst(640, 300, 30, SUIT_COLORS.tide);
  }
}
async function flyToLane(el, card) {
  if (!el || reducedMotion) return;
  const from = el.getBoundingClientRect(), stage = $("stage").getBoundingClientRect();
  const lane = $("played-lane").getBoundingClientRect();
  const clone = el.cloneNode(true);
  clone.classList.add("flying"); clone.classList.remove("tutorial", "dealt");
  clone.style.left = `${from.left - stage.left}px`; clone.style.top = `${from.top - stage.top}px`;
  clone.style.width = `${from.width}px`; clone.style.height = `${from.height}px`;
  $("stage").appendChild(clone);
  const dx = lane.left + lane.width / 2 - (from.left + from.width / 2);
  const dy = lane.top + lane.height / 2 - (from.top + from.height / 2);
  await clone.animate([
    { transform: "translate(0,0) rotate(0deg) scale(1)" },
    { transform: `translate(${dx * 0.55}px,${dy - 70}px) rotate(${(rand() * 14 - 7).toFixed(1)}deg) scale(0.86)`, offset: 0.55 },
    { transform: `translate(${dx}px,${dy}px) rotate(0deg) scale(0.7)`, opacity: 0.92 },
  ], { duration: 380, easing: "cubic-bezier(.2,.85,.3,1)" }).finished.catch(() => {});
  clone.remove();
}
async function playFromHand(i, el) {
  if (S.busy || S.screen !== "duel") return;
  const id = S.player.hand[i]; if (!id) return;
  const card = CARD_BY_ID[id];
  if (card.cost > S.player.energy) { sfx("error"); hint(`Not enough energy — ${card.name} costs ${card.cost}. End the turn or play a cheaper card.`); return; }
  S.busy = true; startPad();
  S.player.hand.splice(i, 1); S.player.energy -= card.cost; S.stats.cardsPlayed++;
  const move = bendRiver(card, true);
  sfx(move === "flow" ? "flow" : move === "break" ? "break" : "play", S.streak);
  const orb = $("current-icon"); orb.classList.remove("pop"); void orb.offsetWidth; orb.classList.add("pop");
  await flyToLane(el, card);
  S.lane.push(id);
  if (move === "break") { drawCards(S.player, 1); floater("BREAK! +1 card", 560, 250, "gold"); }
  if (move === "flow") { S.stats.bestFlow = Math.max(S.stats.bestFlow, S.streak); S.score += S.streak * 25; }
  const dealt = applyCard(card, S.player, S.rival, true);
  addLog(`You: <b>${card.name}</b>${move === "flow" ? ` FLOW ×${S.streak}` : move === "break" ? " BREAK" : ""}${dealt ? ` −${dealt}♥` : ""}`);
  if (!S.turnSuits.includes(card.suit)) S.turnSuits.push(card.suit);
  if (!S.confluenceDone && S.turnSuits.length >= 3 && S.rival.hp > 0) {
    S.confluenceDone = true; S.player.energy += 1; drawCards(S.player, 1);
    S.player.hp = Math.min(S.player.maxHp, S.player.hp + 3); S.score += 150;
    banner("CONFLUENCE! +1 ⚡ · draw · +3 ♥", 1350); sfx("confluence");
    burst(640, 300, 52, ["#ff7a3c", "#2fd4c4", "#7ee081", "#ffd166"]);
    floater("CONFLUENCE", 520, 210, "gold"); addLog("<b>Confluence!</b> 3 suits in one turn");
  }
  checkSurge(true);
  if (S.tutStep && S.tutStep < 3) showTutorialStep(3);
  renderAll();
  hint(S.rival.hp <= 0 ? "" : move === "flow" ? `FLOW ×${S.streak}! Another ${SUITS[S.current].name} card hits even harder — or BREAK for momentum + a card.`
    : `The current runs ${SUITS[S.current].name}. Match it to FLOW, break it to steal momentum.`);
  S.busy = false; renderAll();
  if (S.rival.hp <= 0) await duelWon();
}
function planRival() {
  // Greedy plan from the rival's real hand (also drives the telegraphed intent).
  const cap = CAPTAINS[S.captainIdx];
  let energy = S.rival.energy, current = S.current, streak = S.streak;
  const pool = [...S.rival.hand], plan = [];
  while (pool.length) {
    let best = -1, bestScore = -1;
    pool.forEach((id, i) => {
      const c = CARD_BY_ID[id]; if (c.cost > energy) return;
      let score = c.power * (c.suit === current ? 1 + streak * 0.5 : 1) - c.cost * 1.6;
      if (["guard", "mend"].includes(c.kind)) score *= S.rival.hp < S.rival.maxHp * 0.55 ? 1.15 : 0.45;
      if (c.kind === "surge" || c.kind === "draw") score = 4.5;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best < 0) break;
    if (rand() < cap.blunder * 0.35) best = (rand() * pool.length) | 0; // occasional misplay in the plan
    const id = pool.splice(best, 1)[0], c = CARD_BY_ID[id];
    if (c.cost > energy) continue;
    energy -= c.cost; plan.push(id);
    if (c.suit === current) streak = Math.min(5, streak + 1); else { current = c.suit; streak = 1; }
    if (plan.length >= 4) break;
  }
  return plan;
}
async function endTurn() {
  if (S.busy || S.screen !== "duel") return;
  S.busy = true; sfx("turn"); S.streak = Math.min(S.streak, 1); renderAll();
  hint(`${CAPTAINS[S.captainIdx].name} rows into the current…`);
  await wait(650);
  const cap = CAPTAINS[S.captainIdx];
  let guard = 0;
  while (guard++ < 3 + Math.floor(S.captainIdx / 2)) {
    const plan = planRival();
    if (!plan.length) break;
    const id = plan[0], card = CARD_BY_ID[id];
    const idx = S.rival.hand.indexOf(id);
    if (idx < 0 || card.cost > S.rival.energy) break;
    S.rival.hand.splice(idx, 1); S.rival.energy -= card.cost;
    const move = bendRiver(card, false);
    sfx(move === "flow" ? "flow" : move === "break" ? "break" : "play");
    if (move === "flow" && S.streak >= 3) speak(cap.lines.flow);
    S.lane.push(id);
    if (move === "break") drawCards(S.rival, 1);
    // Weak shaves the rival's damage this turn.
    const savedPower = card.power;
    if (S.rival.weak && ["strike", "nova", "drain", "hex"].includes(card.kind)) card.power = Math.max(0, card.power - S.rival.weak);
    const rDealt = applyCard(card, S.rival, S.player, false);
    addLog(`${cap.name.split(" ").pop()}: <b>${card.name}</b>${rDealt ? ` −${rDealt}♥` : ""}`);
    card.power = savedPower;
    checkSurge(false);
    renderAll();
    banner(`${cap.name.split(" ").pop()}: ${card.name}`, 620);
    await wait(780);
    if (S.player.hp <= 0) break;
  }
  S.rival.weak = 0; S.player.weak = 0;
  if (S.player.hp <= 0) { S.busy = false; return duelLost(); }
  // New player turn: energy grows every third turn, draw two.
  S.turn++;
  S.player.maxEnergy = Math.min(5, 3 + Math.floor((S.turn - 1) / 3));
  S.player.energy = S.player.maxEnergy;
  S.rival.maxEnergy = cap.energy; S.rival.energy = cap.energy;
  drawCards(S.player, 2); drawCards(S.rival, 2);
  S.lane = []; S.streak = Math.min(S.streak, 1); S.turnSuits = []; S.confluenceDone = false;
  S.busy = false;
  intentText(); renderAll(true); sfx("deal");
  hint(`Turn ${S.turn}. Current runs ${S.current ? SUITS[S.current].name : "still"} — FLOW with ${S.current ? SUITS[S.current].name : "any suit"}, or BREAK to steal momentum.`);
}

/* ---------------- duel flow ---------------- */
function startDuel(keepHp = null) {
  const cap = CAPTAINS[S.captainIdx];
  const hpBefore = keepHp ?? 30;
  S.player = newDuelist(30, S.deckList); S.player.hp = hpBefore; S.player.shield = 4;
  S.rival = newDuelist(cap.hp, cap.deck.concat(cap.deck));
  S.rival.energy = S.rival.maxEnergy = cap.energy;
  S.current = null; S.streak = 0; S.momentum = 0; S.lane = []; S.turn = 1; S.busy = false;
  S.turnSuits = []; S.confluenceDone = false; S.log = [];
  S.edict = pick(EDICTS);
  if (S.edict.id === "gilded-bank") S.momentum = 2;
  S.screen = "duel";
  drawCards(S.player, S.edict.id === "swift-current" ? 6 : 5); drawCards(S.rival, 4);
  if (S.edict.id === "swift-current") S.player.energy += 1;
  addLog(`Edict: <b>${S.edict.name}</b> — ${S.edict.text}`);
  hideOverlay(); intentText(); renderAll(true);
  if (!S.tutorialDone && S.captainIdx === 0 && !params.has("shot") && !params.has("test")) setTimeout(() => { if (!S.tutorialDone && S.screen === "duel" && !S.tutStep && S.stats.cardsPlayed === 0) showTutorialStep(1); }, 7000);
  banner(`DUEL ${S.captainIdx + 1} — ${cap.name.toUpperCase()}`, 1400);
  speak(cap.lines.start); sfx("deal");
  hint("Play a card: its suit becomes the Current. Then match it to FLOW — or break it to steal momentum.");
}
async function duelWon() {
  const cap = CAPTAINS[S.captainIdx];
  S.wins = Math.max(S.wins, S.captainIdx + 1);
  S.score += 500 + Math.max(0, S.player.hp) * 10 + S.captainIdx * 250;
  sfx("win"); shake.add(0.3);
  for (let i = 0; i < 5; i++) burst(240 + i * 200, 180 + (i % 2) * 120, 40, SUIT_COLORS[SUIT_KEYS[i % 4]]);
  banner("CAPTAIN DOWN!"); speak(cap.lines.hurt);
  renderAll(); await wait(1500);
  if (S.captainIdx >= CAPTAINS.length - 1) return campaignWon();
  showDraft();
}
function showDraft() {
  S.screen = "draft";
  const pool = shuffle(CARDS.filter((c) => !S.deckList.includes(c.id) || c.rare).slice());
  const offers = pool.slice(0, 3);
  showOverlay(`
    <div class="kicker">Victory — the river offers tribute</div>
    <h1 class="title small">Draft a Card</h1>
    <p class="hook">Heal <b class="flow">8 ♥</b> and add one card to your deck before
    <b>${CAPTAINS[S.captainIdx + 1].name}</b> — ${CAPTAINS[S.captainIdx + 1].title}.</p>
    <div class="draft-row">${offers.map((c) => {
      const inDeck = S.deckList.filter((id) => CARD_BY_ID[id].suit === c.suit).length;
      const syn = c.rare ? `<span class="flow-tag flow">RARE</span>` : inDeck >= 5 ? `<span class="flow-tag flow">FLOW synergy ×${inDeck}</span>` : `<span class="flow-tag break">new angle</span>`;
      return `<button class="card draft ${c.suit} ${c.rare ? "rare" : ""}" data-id="${c.id}">${cardHTML(c, syn)}</button>`;
    }).join("")}</div>
    <div class="best-line">Your deck: ${S.deckList.length} cards · ${SUIT_KEYS.map((k) => `${SUITS[k].icon} ${S.deckList.filter((id) => CARD_BY_ID[id].suit === k).length}`).join(" · ")}</div>
    <button class="ghost-btn" id="draft-skip">Skip — heal 14 ♥ instead</button>`);
  document.querySelectorAll(".card.draft").forEach((el) => { bindTilt(el); el.addEventListener("click", () => {
    S.deckList.push(el.dataset.id); sfx("draft");
    S.captainIdx++; startDuel(Math.min(30, S.player.hp + 8));
  }); });
  $("draft-skip").addEventListener("click", () => { S.captainIdx++; startDuel(Math.min(30, S.player.hp + 14)); });
}
function endStatsHTML() {
  return `<div class="end-stats">
    <div class="stat"><b>${S.score}</b><span>Score</span></div>
    <div class="stat"><b>${S.wins}/5</b><span>Captains beaten</span></div>
    <div class="stat"><b>×${Math.max(1, S.stats.bestFlow)}</b><span>Best flow</span></div>
    <div class="stat"><b>${S.stats.damage}</b><span>Damage dealt</span></div></div>`;
}
function saveBest() { if (S.score > S.best) { S.best = S.score; localStorage.setItem("gilded-best", String(S.best)); } }
function campaignWon() {
  S.screen = "won"; saveBest();
  const stars = S.player.hp >= 18 ? "★★★" : S.player.hp >= 9 ? "★★☆" : "★☆☆";
  showOverlay(`
    <div class="kicker">The river bows to its ferryman</div>
    <h1 class="title small">YOU OWN<br>THE CURRENT</h1>
    <div class="stars">${stars}</div>
    <p class="hook">All five captains beaten. Old Man Current tips his coat:
    <i>“Flow well, child.”</i></p>${endStatsHTML()}
    <button class="big-btn" id="again">▶ ROW AGAIN</button>
    <div class="best-line">Best score: ★ ${S.best}</div>`);
  $("again").addEventListener("click", newRun);
  for (let i = 0; i < 6; i++) burst(160 + i * 190, 150 + (i % 3) * 90, 44, SUIT_COLORS[SUIT_KEYS[i % 4]]);
}
function duelLost() {
  S.screen = "lost"; saveBest(); sfx("lose"); shake.add(0.55);
  const cap = CAPTAINS[S.captainIdx];
  showOverlay(`
    <div class="kicker">The river collects its toll</div>
    <h1 class="title small">SWEPT AWAY</h1>
    <p class="hook"><b>${cap.name}</b> wins this duel. <i>“${cap.lines.win}”</i><br>
    Tip: BREAK the current to draw cards and steal momentum — a FLOW ×3 hits double.</p>
    ${endStatsHTML()}
    <button class="big-btn" id="retry-duel">↻ RETRY THIS DUEL</button>
    <button class="ghost-btn" id="retry-run">New run from Pippa</button>
    <div class="best-line">Best score: ★ ${S.best}</div>`);
  $("retry-duel").addEventListener("click", () => startDuel(30));
  $("retry-run").addEventListener("click", newRun);
}
function newRun() {
  S.captainIdx = 0; S.wins = 0; S.score = 0; S.deckList = [...STARTER_DECK];
  S.tutStep = 0; $("tutorial").hidden = true; S.stats = { damage: 0, bestFlow: 0, cardsPlayed: 0 };
  startDuel(30);
}

/* ---------------- overlays ---------------- */
function showOverlay(html) { $("overlay-card").innerHTML = html; $("overlay").hidden = false; }
function hideOverlay() { $("overlay").hidden = true; }
function showTitle() {
  S.screen = "title";
  if (!S.player) { S.player = newDuelist(30, S.deckList); S.rival = newDuelist(CAPTAINS[2].hp, CAPTAINS[2].deck); drawCards(S.player, 5); drawCards(S.rival, 4); }
  renderAll();
  showOverlay(`
    <div class="kicker">A river-duel card game</div>
    <h1 class="title">GILDED<br>CURRENT</h1>
    <p class="hook">Every card bends the river. Match the Current's suit to <b class="flow">FLOW</b> —
    each match hits <b>+50% harder</b>. Break it with another suit to <b class="break">steal momentum</b> and draw.
    Out-duel <b>five river captains</b> and draft your deck stronger after every win.</p>
    <div class="suit-row">${SUIT_KEYS.map((k) => `<span class="suit-chip ${k}">${SUITS[k].icon} ${SUITS[k].name}</span>`).join("")}</div>
    <div class="feature-row"><span>★ best-play advisor on every turn</span><span>28 illustrated cards</span><span>5 captains · draft &amp; climb</span><span>FLOW ×5 combos</span><span>adaptive synth soundtrack</span></div>
    <button class="big-btn" id="play">▶ &nbsp;SET SAIL</button>
    <button class="ghost-btn" id="how">How to play</button>
    <div class="captains">${CAPTAINS.map((c, i) => `<div class="captain"><div class="face">${captainPortrait(c, i)}</div><b>${c.name}</b><small>${c.title}<br>♥ ${c.hp}</small></div>`).join("")}</div>
    ${S.best ? `<div class="best-line">Best score: ★ ${S.best} · Keys: 1–8 play card · B best play · Enter end turn · M sound · H help</div>` : `<div class="best-line">Keys: 1–8 play card · Enter end turn · M sound · H help</div>`}`);
  $("play").addEventListener("click", () => { startPad(); sfx("flow"); newRun(); });
  $("how").addEventListener("click", showHelp);
}
function showHelp() {
  const back = S.screen;
  showOverlay(`
    <div class="kicker">How to play</div>
    <h1 class="title small">Read the River</h1>
    <div class="rules">
      <div class="rule"><h3>≋ The Current</h3><p>The last card played sets the Current's suit — shown in the glowing orb. Your cards are tagged <b>FLOW!</b> or <b>BREAK</b> so you always know.</p></div>
      <div class="rule"><h3>✦ FLOW to hit harder</h3><p>Play the Current's suit again: streak ×2, ×3… and every effect grows <b>+50% per streak</b>. A FLOW ×3 Falling Star deals 30.</p></div>
      <div class="rule"><h3>↯ BREAK to steal</h3><p>Play a different suit: momentum swings <b>2 toward you</b> and you <b>draw a card</b>. Fill momentum for a <b>River Surge: +2 energy</b>.</p></div>
      <div class="rule"><h3>✦ Edicts &amp; Confluence</h3><p>Each duel rolls a <b>River Edict</b> blessing. Play <b>3 different suits in one turn</b> for a <b>Confluence</b>: +1 energy, draw, heal 3. Card badges preview real FLOW damage — watch for <b>☠ LETHAL</b>.</p></div>
      <div class="rule"><h3>★ Best-play advisor</h3><p>One card always wears the gold <b>★ BEST PLAY</b> ribbon — lethal first, then damage through shield, Confluence, survival. Hover it for the reason, or press <b>B</b> to play it. It advises; you decide.</p></div>
      <div class="rule"><h3>♚ Five captains</h3><p>Watch each rival's <b>telegraphed intent</b>, guard before big turns, and draft a new card after every victory. Beat Old Man Current to own the river.</p></div>
    </div>
    <button class="big-btn" id="help-back">← BACK</button>`);
  $("help-back").addEventListener("click", () => { if (back === "duel") { S.screen = "duel"; hideOverlay(); renderAll(); } else showTitle(); });
}

/* ---------------- input ---------------- */
$("btn-end").addEventListener("click", endTurn);
$("tut-skip").addEventListener("click", endTutorial);
$("tut-next").addEventListener("click", () => {
  if (S.tutStep === 1) showTutorialStep(2);
  else if (S.tutStep === 3) endTutorial();
  else if (S.tutStep === 2) { const el = TUT_STEPS[1].target(); if (el) playFromHand(+el.dataset.i, el); }
});
$("btn-restart").addEventListener("click", () => { sfx("turn"); newRun(); });
$("btn-help").addEventListener("click", showHelp);
$("btn-sound").addEventListener("click", (e) => { S.sound = !S.sound; setMuted(!S.sound); e.currentTarget.classList.toggle("off", !S.sound); if (S.sound) sfx("flow"); });
$("btn-motion").addEventListener("click", (e) => { document.body.classList.toggle("reduced"); e.currentTarget.classList.toggle("off"); });
document.addEventListener("keydown", (e) => {
  if (e.key >= "1" && e.key <= "8" && S.screen === "duel") {
    const i = +e.key - 1, el = $("hand").querySelectorAll(".card")[i];
    if (el) playFromHand(i, el);
  } else if (e.key === "Enter" || e.key === " ") { if (S.screen === "duel") { e.preventDefault(); endTurn(); } }
  else if (e.key.toLowerCase() === "b" && S.screen === "duel") { const bp = bestPlay(); const el = bp && $("hand").querySelectorAll(".card")[bp.i]; if (el) playFromHand(bp.i, el); }
  else if (e.key.toLowerCase() === "m") $("btn-sound").click();
  else if (e.key.toLowerCase() === "h") showHelp();
  else if (e.key.toLowerCase() === "r" && S.screen !== "title") newRun();
});
function fitStage() {
  const scale = Math.min(1, innerWidth / 1280, innerHeight / 720);
  $("stage").style.transform = scale < 1 ? `scale(${scale})` : "";
  $("stage").style.marginLeft = scale < 1 ? `${(innerWidth - 1280 * scale) / 2}px` : "auto";
}
addEventListener("resize", () => { fitStage(); positionTutorial(); }); fitStage();

/* ---------------- screenshot staging & self-test ---------------- */
function stageShot(n) {
  S.captainIdx = 2; S.wins = 2; S.score = 1840; S.tutorialDone = true;
  S.player = newDuelist(30, S.deckList); S.rival = newDuelist(38, CAPTAINS[2].deck.concat(CAPTAINS[2].deck));
  S.player.hp = 23; S.player.shield = 6; S.player.energy = 3; S.player.maxEnergy = 4;
  S.rival.hp = 17; S.rival.shield = 4; S.rival.energy = 4; S.rival.maxEnergy = 4;
  S.player.hand = ["falling-star", "lantern-lash", "mist-wall", "root-and-river", "comet-knife"];
  S.rival.hand = ["furnace-oar", "undertow", "eclipse", "seed-bomb"];
  S.lane = ["cinder-spark", "ash-veil", "furnace-oar"];
  S.current = "ember"; S.streak = 3; S.momentum = 3; S.turn = 6; S.screen = "duel";
  S.edict = EDICTS[3]; S.turnSuits = ["ember", "tide"]; S.confluenceDone = false;
  S.log = ["You: <b>Furnace Oar</b> FLOW ×3 −20♥", "Vesper: <b>Eclipse</b> −5♥", "Edict: <b>Starfall</b> — FLOW +75%/streak"];
  S.stats = { damage: 96, bestFlow: 3, cardsPlayed: 14 };
  hideOverlay(); intentText(); renderAll();
  const rg = $("rival-hp-ghost"); rg.style.transition = "none"; rg.style.width = "72%"; rg.dataset.pct = 72;
  speak(CAPTAINS[2].lines.flow);
  hint("FLOW ×3! Another EMBER card hits double — or BREAK with TIDE to steal momentum + draw.");
  burst(640, 290, 46, SUIT_COLORS.ember); burst(300, 140, 30, SUIT_COLORS.star);
  if (n === 2) { S.captainIdx = 0; S.wins = 0; S.score = 0; S.best = 0; S.current = null; S.streak = 0; S.momentum = 0; S.lane = [];
    S.edict = null; S.log = []; S.turnSuits = []; S.confluenceDone = false;
    S.player = newDuelist(30, S.deckList); S.rival = newDuelist(CAPTAINS[0].hp, CAPTAINS[0].deck);
    drawCards(S.player, 5); drawCards(S.rival, 4); $("speech").hidden = true; hint(""); $("rival-intent").textContent = "Intent: —"; renderAll(); showTitle(); }
  if (n === 3) { S.wins = 5; S.captainIdx = 4; S.score = 4920; S.best = 4920; S.player.hp = 19; S.rival.hp = 0; $("speech").hidden = true; renderAll(); campaignWon(); }
  if (n === 4) { S.captainIdx = 2; S.wins = 3; S.score = 2610; S.best = 2610; S.rival.hp = 0; $("speech").hidden = true; renderAll(); showDraft(); }
}
function selfTest() {
  const log = [];
  const ok = (name, cond) => log.push(`${cond ? "PASS" : "FAIL"} ${name}`);
  ok("28 cards, 4 suits", CARDS.length === 28 && SUIT_KEYS.length === 4);
  ok("every starter card exists", STARTER_DECK.every((id) => CARD_BY_ID[id]));
  ok("5 captains, rising hp", CAPTAINS.length === 5 && CAPTAINS.every((c, i) => i === 0 || c.hp > CAPTAINS[i - 1].hp));
  S.player = newDuelist(30, STARTER_DECK); S.rival = newDuelist(38, CAPTAINS[2].deck);
  S.current = null; S.streak = 0; S.momentum = 0;
  ok("first card sets current", bendRiver(CARD_BY_ID["lantern-lash"], true) === "set" && S.current === "ember");
  ok("matching suit flows", bendRiver(CARD_BY_ID["furnace-oar"], true) === "flow" && S.streak === 2 && flowMultiplier() === 1.5);
  ok("other suit breaks + momentum", bendRiver(CARD_BY_ID["mist-wall"], true) === "break" && S.momentum === 3 && S.current === "tide");
  const hpBefore = S.rival.hp;
  applyCard(CARD_BY_ID["comet-knife"], S.player, S.rival, true);
  ok("strike deals damage", S.rival.hp === hpBefore - 7);
  S.rival.shield = 5; const hp2 = S.rival.hp;
  applyCard(CARD_BY_ID["falling-star"], S.player, S.rival, true);
  ok("nova ignores shield", S.rival.hp === hp2 - 15 && S.rival.shield === 5);
  drawCards(S.player, 5); ok("draw fills hand", S.player.hand.length === 5);
  S.rival.hand = ["furnace-oar", "mist-wall"]; S.rival.energy = 4;
  ok("rival plans a move", planRival().length >= 1);
  S.edict = EDICTS[0];
  ok("ember-dawn edict +2", edictBonus(CARD_BY_ID["lantern-lash"], true) === 2 && edictBonus(CARD_BY_ID["lantern-lash"], false) === 0);
  S.edict = EDICTS[3]; S.current = "star"; S.streak = 2;
  ok("starfall flow +75%", flowMultiplier() === 1.75);
  S.rival.hp = 10; S.rival.shield = 0;
  ok("preview flags lethal", previewValue(CARD_BY_ID["falling-star"]).lethal === true);
  S.edict = null;
  ok("6 edicts defined", EDICTS.length === 6);
  ok("tutorial has 3 steps", TUT_STEPS.length === 3 && TUT_STEPS.every((t) => typeof t.target === "function"));
  ok("ghost hp bars present", !!$("rival-hp-ghost") && !!$("player-hp-ghost"));
  ok("flow level setter safe", (setFlowLevel(9), setFlowLevel(0), true));
  S.screen = "duel"; S.edict = null; S.current = "star"; S.streak = 2; S.turnSuits = []; S.confluenceDone = false;
  S.player.energy = 3; S.player.hp = 30; S.rival.hp = 10; S.rival.shield = 0;
  S.player.hand = ["mist-wall", "falling-star"];
  ok("advisor picks lethal", bestPlay().i === 1 && /lethal/.test(bestPlay().reason));
  S.rival.hp = 40; S.current = "ember"; S.streak = 1; S.turnSuits = ["ember", "tide"];
  S.player.hand = ["lantern-lash", "seed-bomb"];
  ok("advisor completes confluence", bestPlay().i === 1 && /Confluence/.test(bestPlay().reason));
  S.player.energy = 0;
  ok("advisor skips unplayable", bestPlay() === null);
  const passed = log.every((l) => l.startsWith("PASS"));
  document.title = passed ? "TEST PASS" : "TEST FAIL";
  showOverlay(`<div class="kicker">Self-test</div><h1 class="title small">${passed ? "TEST PASS" : "TEST FAIL"}</h1>
    <p class="hook" style="text-align:left;font-family:monospace;font-size:16px">${log.join("<br>")}</p>`);
  return passed;
}

const shot = parseInt(params.get("shot") || "0", 10);
if (params.has("test")) selfTest();
else if (shot >= 1 && shot <= 4) stageShot(shot);
else showTitle();
window.__gilded = { S, playFromHand, endTurn, newRun, startDuel, CARD_BY_ID, endTutorial, showTutorialStep, bestPlay };
