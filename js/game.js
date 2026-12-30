bestEl.textContentimport { THEMES, ACHIEVEMENTS, applyTheme, createSeededRng } from "./config.js";
import { beep, toggleMute } from "./audio.js";
import { getBest, setBest, getThemeIndex, setThemeIndex, getBadges, unlockBadge } from "./storage.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const bestEl = document.getElementById("best");
const feverBar = document.getElementById("feverBar");
const statusText = document.getElementById("statusText");
const startScreen = document.getElementById("startScreen");
const overScreen = document.getElementById("overScreen");
const finalScoreEl = document.getElementById("finalScore");
const finalBestEl = document.getElementById("finalBest");
const badgeListEl = document.getElementById("badgeList");
const newBadgesEl = document.getElementById("newBadges");

let themeIdx = getThemeIndex() % THEMES.length;
let theme = THEMES[themeIdx];
applyTheme(theme);

let best = getBest();
bestEl.textContent = best;

const player = { x: 180, y: 482, w: 42, h: 18, speed: 6.2, shield: false };
const keys = {};
let blocks = [];
let orbs = [];
let particles = [];
let floaters = [];
let trail = [];
let score = 0, level = 1, frame = 0, gridOffset = 0;
let fever = 0, feverTimer = 0, slowTimer = 0, shake = 0, hitStop = 0;
let dailyMode = false;
let rand = Math.random;
let runNewBadges = [];
let state = "start";

function renderBadges() {
  const unlocked = getBadges();
  badgeListEl.innerHTML = ACHIEVEMENTS.map(
    (a) => <span class="badge ${unlocked.includes(a.id) ? "unlocked" : ""}">${a.label}</span>
  ).join("");
}
renderBadges();

function tryBadge(id) {
  if (unlockBadge(id)) {
    const found = ACHIEVEMENTS.find((a) => a.id === id);
    if (found) runNewBadges.push(found.label);
    beep(920, 0.14, "triangle");
  }
}

document.getElementById("themeBtn").onclick = () => {
  themeIdx = (themeIdx + 1) % THEMES.length;
  theme = THEMES[themeIdx];
  applyTheme(theme);
  setThemeIndex(themeIdx);
  if (state !== "playing") drawBackground();
};

document.getElementById("muteBtn").onclick = (e) => {
  e.target.textContent = toggleMute() ? "🔇" : "🔊";
};

document.getElementById("startBtn").onclick = () => startGame(false);
document.getElementById("dailyBtn").onclick = () => startGame(true);
document.getElementById("restartBtn").onclick = () => startGame(dailyMode);
document.getElementById("shareBtn").onclick = async () => {
  const tag = dailyMode ? "Daily Challenge" : "Arcade";
  const text = I scored ${score} (Lvl ${level}) on Neon Dodger [${tag}]! Try to beat me: ${location.href};
  try {
    await navigator.clipboard.writeText(text);
    statusText.textContent = "COPIED!";
  } catch {
    prompt("Copy your score:", text);
  }
};

addEventListener("keydown", (e) => {
  keys[e.key] = true;
  if (e.key === "Enter" && state !== "playing") startGame(false);
});
addEventListener("keyup", (e) => (keys[e.key] = false));

let dragging = false;
function moveToClientX(clientX) {
  const rect = canvas.getBoundingClientRect();
  const x = (clientX - rect.left) * (canvas.width / rect.width);
  player.x = Math.max(0, Math.min(canvas.width - player.w, x - player.w / 2));
}
canvas.addEventListener("pointerdown", (e) => { dragging = true; if (state === "playing") moveToClientX(e.clientX); });
addEventListener("pointermove", (e) => { if (dragging && state === "playing") moveToClientX(e.clientX); });
addEventListener("pointerup", () => (dragging = false));

function startGame(isDaily) {
  dailyMode = isDaily;
  rand = isDaily ? createSeededRng(new Date().toISOString().slice(0, 10)) : Math.random;
  blocks = []; orbs = []; particles = []; floaters = []; trail = [];
  score = 0; level = 1; frame = 0; fever = 0; feverTimer = 0; slowTimer = 0;
[30-Dec-26 11:28] Crish 🫐: shake = 0; hitStop = 0; runNewBadges = [];
  player.x = (canvas.width - player.w) / 2;
  player.shield = false;
  scoreEl.textContent = 0;
  levelEl.textContent = 1;
  feverBar.style.width = "0%";
  statusText.textContent = isDaily ? "DAILY RUN" : "";
  state = "playing";
  startScreen.classList.add("hidden");
  overScreen.classList.add("hidden");
  beep(520, 0.1, "triangle");
  requestAnimationFrame(loop);
}

function addScore(pts, labelX, labelY, text) {
  const mult = feverTimer > 0 ? 2 : 1;
  score += pts * mult;
  scoreEl.textContent = score;
  if (text) floaters.push({ x: labelX, y: labelY, text: ${text}${mult > 1 ? " x2" : ""}, life: 36 });
  const newLvl = 1 + Math.floor(score / 20);
  if (newLvl !== level) {
    level = newLvl;
    levelEl.textContent = level;
    if (level >= 3) tryBadge("lvl3");
    if (level >= 5) tryBadge("lvl5");
    beep(740, 0.12, "triangle");
  }
  if (score > best) {
    best = score;
    setBest(best);
    bestEl.textContent = best;
  }
}

function spawnBlock() {
  const w = 34 + rand() * 56;
  const x = rand() * (canvas.width - w);
  const type = rand() < 0.22 ? "drifter" : rand() < 0.15 ? "splitter" : "normal";
  blocks.push({
    x, y: -22, w, h: 16,
    vy: 2.8 + Math.min(6.5, score * 0.055),
    vx: type === "drifter" ? (rand() < 0.5 ? -1.4 : 1.4) : 0,
    type, split: false, grazed: false,
  });
}

function spawnOrb() {
  const r = rand();
  const kind = r < 0.45 ? "shield" : r < 0.78 ? "slow" : "pulse";
  orbs.push({ x: 24 + rand() * (canvas.width - 48), y: -16, r: 9, vy: 2.5, kind });
}

function burst(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 1.5 + Math.random() * 4;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 24 + Math.random() * 14, color });
  }
}

function hits(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function endGame() {
  state = "over";
  shake = 14;
  burst(player.x + player.w / 2, player.y + player.h / 2, theme.primary, 28);
  beep(140, 0.35, "sawtooth", 0.1);
  finalScoreEl.textContent = score;
  finalBestEl.textContent = best;
  newBadgesEl.textContent = runNewBadges.length ? Unlocked: ${runNewBadges.join(", ")} : "";
  renderBadges();
  overScreen.classList.remove("hidden");
}

function drawBackground() {
  ctx.fillStyle = "#070b14";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = theme.primary + "16";
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
  }
  const speedScale = slowTimer > 0 ? 0.45 : 1;
  gridOffset = (gridOffset + (1.5 + level * 0.2) * speedScale) % 40;
  for (let y = gridOffset; y <= canvas.height; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
  }
}

function loop() {
  if (hitStop > 0) { hitStop--; requestAnimationFrame(loop); return; }

  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= 0.85;
  }
  drawBackground();

  if (state === "playing") {
    frame++;
    if (slowTimer > 0) slowTimer--;
    if (feverTimer > 0) {
      feverTimer--;
      feverBar.style.width = ${(feverTimer / 300) * 100}%;
      statusText.textContent = "OVERDRIVE!";
    } else {
      feverBar.style.width = ${fever}%;
      statusText.textContent = slowTimer > 0 ? "SLOW-MO" : dailyMode ? "DAILY RUN" : "";
    }

    const speedFactor = slowTimer > 0 ? 0.45 : 1;
    if (keys["ArrowLeft"]  keys["a"]  keys["A"]) player.x -= player.speed;
    if (keys["ArrowRight"]  keys["d"]  keys["D"]) player.x += player.speed;
    player.x = Math.max(0, Math.min(canvas.width - player.w, player.x));

    trail.push({ x: player.x, y: player.y, life: 10 });
    if (trail.length > 8) trail.shift();

    const spawnEvery = Math.max(12, 26 - Math.floor(score / 18));
    if (frame % spawnEvery === 0) spawnBlock();
    if (frame % 320 === 160) spawnOrb();
[30-Dec-26 11:28] Crish 🫐: // Blocks
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      b.y += b.vy * speedFactor;
      b.x += b.vx * speedFactor;
      if (b.x <= 0 || b.x + b.w >= canvas.width) b.vx *= -1;

      if (b.type === "splitter" && !b.split && b.y > 190 && b.w > 40) {
        b.split = true;
        const hw = b.w / 2 - 4;
        blocks.push({ ...b, x: b.x + hw + 8, w: hw, vx: 1.5 });
        b.w = hw; b.vx = -1.5;
      }

      ctx.fillStyle = b.type === "drifter" ? "#f97316" : b.type === "splitter" ? "#e879f9" : theme.danger;
      ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 4); ctx.fill();

      // Near miss bonus
      if (!b.grazed && b.y + b.h > player.y - 4 && b.y < player.y + player.h + 4) {
        const gap = Math.min(Math.abs(player.x - (b.x + b.w)), Math.abs(b.x - (player.x + player.w)));
        if (gap < 18 && !hits(player, b)) {
          b.grazed = true;
          addScore(2, player.x + 12, player.y - 10, "CLOSE +2");
          fever = Math.min(100, fever + 20);
          tryBadge("nearmiss");
          if (fever >= 100 && feverTimer <= 0) {
            fever = 0; feverTimer = 300; tryBadge("fever"); beep(980, 0.18, "triangle");
          }
        }
      }

      if (hits(player, b)) {
        if (feverTimer > 0) {
          burst(b.x + b.w / 2, b.y, "#facc15", 10);
          blocks.splice(i, 1);
          continue;
        }
        if (player.shield) {
          player.shield = false; shake = 8; hitStop = 3;
          burst(b.x + b.w / 2, b.y, "#4ade80", 16);
          blocks.splice(i, 1); tryBadge("shield"); beep(300, 0.14, "square");
          continue;
        }
        ctx.restore(); endGame(); return;
      }

      if (b.y > canvas.height) { blocks.splice(i, 1); addScore(1); }
    }

    // Orbs
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.y += o.vy * speedFactor;
      const color = o.kind === "shield" ? "#4ade80" : o.kind === "slow" ? "#38bdf8" : "#c084fc";
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill();

      if (o.x + o.r > player.x && o.x - o.r < player.x + player.w && o.y + o.r > player.y && o.y - o.r < player.y + player.h) {
        if (o.kind === "shield") player.shield = true;
        if (o.kind === "slow") slowTimer = 240;
        if (o.kind === "pulse") {
          blocks.forEach((b) => burst(b.x + b.w / 2, b.y, color, 6));
          blocks = []; shake = 10;
        }
        burst(o.x, o.y, color, 12); beep(860, 0.14, "sine"); orbs.splice(i, 1);
      } else if (o.y - o.r > canvas.height) orbs.splice(i, 1);
    }

    // Trail & player
    trail.forEach((t, idx) => {
      ctx.globalAlpha = (idx / trail.length) * 0.25;
      ctx.fillStyle = feverTimer > 0 ? "#facc15" : theme.primary;
      ctx.beginPath(); ctx.roundRect(t.x, t.y, player.w, player.h, 6); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = feverTimer > 0 ? "#facc15" : player.shield ? "#4ade80" : theme.primary;
    ctx.beginPath(); ctx.roundRect(player.x, player.y, player.w, player.h, 6); ctx.fill();
  }

  // Particles & floating text
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx; p.y += p.vy; p.life--;
    ctx.globalAlpha = Math.max(0, p.life / 38);
    ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 4, 4);
    ctx.globalAlpha = 1;
    if (p.life <= 0) particles.splice(i, 1);
  }
  ctx.font = "bold 12px system-ui"; ctx.fillStyle = "#facc15";
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= 1; f.life--;
    ctx.globalAlpha = Math.max(0, f.life / 36);
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
    if (f.life <= 0) floaters.splice(i, 1);
  }

  ctx.restore();
  if (state === "playing" || particles.length > 0) requestAnimationFrame(loop);
}

drawBackground();
