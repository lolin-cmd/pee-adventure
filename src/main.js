// PEE ADVENTURE — 2D cartoon physics puzzle (Canvas 2D, no 3D anywhere).
import { LEVELS, WORLDS, dailyLevel } from './levels.js';
import { simulate, findSolution } from './physics.js';
import { loadSave, storeSave, SKINS, ACHIEVEMENTS } from './storage.js';
import { sfx, startMusic, stopMusic, audioSettings } from './audio.js';

const $ = id => document.getElementById(id);
let save = loadSave();
audioSettings.sound = save.settings.sound;
audioSettings.music = save.settings.music;

let toastTimer = null;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}
const SCREENS = ['splash', 'menu', 'worlds', 'levels', 'shop', 'achievements', 'settings', 'pause', 'victory', 'gameover', 'leaderboard'];
function show(name) {
  for (const s of SCREENS) $('screen-' + s).classList.toggle('hidden', s !== name);
  $('hud').classList.toggle('hidden', name !== null);
  if (name === 'menu') refreshMenu();
}
function totalStars() { return Object.values(save.stars).reduce((a, b) => a + b, 0); }
function refreshMenu() {
  $('menu-coins').textContent = save.coins;
  $('menu-stars').textContent = totalStars();
  $('menu-xp').textContent = 1 + Math.floor(save.xp / 200);
  $('menu-avatar-level').textContent = 'LEVEL ' + Math.min(100, save.unlocked);
  const today = new Date().toDateString();
  $('gift-timer').textContent = save.dailyGift === today ? '✅ Claimed' : '🎁 FREE!';
}
function persist() { storeSave(save); }
function checkAchievements() {
  for (const a of ACHIEVEMENTS) {
    if (!save.achievements.includes(a.id) && a.test(save)) {
      save.achievements.push(a.id);
      save.coins += 50;
      toast(`🏅 Achievement: ${a.name} (+50 🪙)`);
      sfx.unlock();
    }
  }
  persist();
}
const css = n => '#' + n.toString(16).padStart(6, '0');
function currentSkin() { return SKINS.find(s => s.id === save.skin) || SKINS[0]; }

// ---------- Canvas ----------
const canvas = $('game-canvas');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() {
  const q = save.settings.quality;
  DPR = Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const rot = document.getElementById('rotate-overlay');
  if (rot) rot.classList.toggle('hidden', W >= H);
}
window.addEventListener('resize', resize);

// world units -> screen px. Ground at y=0, hero near x=0, target at level.target.x
let view = { scale: 40, ox: 60, groundY: 500 };
// Levels are compressed horizontally so the hero stays BIG (35-42% of
// screen height) in landscape while hero + target share one screen.
function scaleLevel(lv) {
  const tx = lv.target.x * 0.74;
  return { ...lv, target: { ...lv.target, x: tx },
           obstacles: lv.obstacles.map((o, i) => ({
             ...o, x: Math.min(tx - 1.3, Math.max(3.7 + i * 1.5, o.x * 0.74 + 0.9)),
           })) };
}
function computeView() {
  const needW = level.target.x + 5.4;
  view.scale = Math.min(W / needW, H / 9.0);
  view.ox = Math.max(W * 0.03, (W - needW * view.scale) / 2 + view.scale * 0.6);
  view.groundY = H * 0.875;
}
const SX = x => view.ox + x * view.scale;
const SY = y => view.groundY - y * view.scale;
const S = v => v * view.scale;

// deterministic decoration rng per level
function levelRand() {
  let seed = level.id * 131 + 7;
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

function rr(x, y, w, h, r) { // rounded rect path
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circle(x, y, r, color) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
}
function ellipse(x, y, rx, ry, color) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
}

// ---------- Background per world (layered, detailed) ----------
const SKIES = [
  ['#4fb3ff', '#d8f4ff'], ['#ff9fd6', '#ffe9f7'], ['#5fd68f', '#e2ffe c'.replace(' ', '')],
  ['#0d0d2b', '#2e2e66'], ['#43186e', '#a86ae0'],
];
function outline(color = 'rgba(30,58,95,0.35)', w = 0.045) {
  ctx.strokeStyle = color; ctx.lineWidth = S(w); ctx.lineJoin = 'round'; ctx.stroke();
}
function detailedTree(x, gy, s, leaf = '#2fbf5a', dark = '#1e9e57', fruit = '#ff4757') {
  // trunk with branches + shading
  ctx.fillStyle = '#8b5a2b';
  ctx.beginPath();
  ctx.moveTo(x - S(0.22 * s), gy);
  ctx.quadraticCurveTo(x - S(0.13 * s), gy - S(1.1 * s), x - S(0.3 * s), gy - S(1.7 * s));
  ctx.lineTo(x - S(0.05 * s), gy - S(1.75 * s));
  ctx.quadraticCurveTo(x, gy - S(1.2 * s), x + S(0.08 * s), gy - S(1.8 * s));
  ctx.lineTo(x + S(0.34 * s), gy - S(1.65 * s));
  ctx.quadraticCurveTo(x + S(0.16 * s), gy - S(1.05 * s), x + S(0.24 * s), gy);
  ctx.closePath(); ctx.fill(); outline('rgba(90,50,20,0.4)');
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  rr(x + S(0.02 * s), gy - S(1.15 * s), S(0.14 * s), S(1.1 * s), S(0.06 * s)); ctx.fill();
  // layered foliage: dark base, mid, highlights
  const blobs = [[0, -2.35, 1.05], [-0.78, -1.95, 0.72], [0.78, -1.95, 0.72], [-0.4, -2.75, 0.66], [0.45, -2.8, 0.62], [0, -3.05, 0.58]];
  for (const [bx, by, br] of blobs) circle(x + S(bx * s), gy + S(by * s), S(br * s), dark);
  for (const [bx, by, br] of blobs) circle(x + S(bx * s) - S(0.08 * s), gy + S(by * s) - S(0.1 * s), S(br * 0.82 * s), leaf);
  for (const [bx, by, br] of blobs) circle(x + S(bx * s) - S(0.22 * s), gy + S(by * s) - S(0.28 * s), S(br * 0.42 * s), 'rgba(255,255,255,0.28)');
  if (fruit) {
    const fr = [[-0.55, -2.2], [0.35, -2.55], [0.72, -1.95], [-0.15, -2.95], [0.05, -2.1]];
    for (const [fx, fy] of fr) {
      circle(x + S(fx * s), gy + S(fy * s), S(0.11 * s), fruit);
      circle(x + S(fx * s) - S(0.035 * s), gy + S(fy * s) - S(0.04 * s), S(0.035 * s), 'rgba(255,255,255,0.8)');
    }
  }
}
function detailedFlower(x, gy, s, petal) {
  ctx.strokeStyle = '#1e9e57'; ctx.lineWidth = S(0.05 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, gy); ctx.quadraticCurveTo(x + S(0.08 * s), gy - S(0.3 * s), x, gy - S(0.55 * s)); ctx.stroke();
  ellipse(x - S(0.14 * s), gy - S(0.28 * s), S(0.16 * s), S(0.07 * s), '#2fbf5a');
  const cy = gy - S(0.68 * s);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    ellipse(x + Math.cos(a) * S(0.17 * s), cy + Math.sin(a) * S(0.17 * s), S(0.15 * s), S(0.11 * s), petal);
  }
  circle(x, cy, S(0.13 * s), '#ffd93d');
  circle(x - S(0.04 * s), cy - S(0.04 * s), S(0.04 * s), '#fff3a6');
}
function bush(x, gy, s, color = '#27ae60') {
  circle(x - S(0.42 * s), gy - S(0.3 * s), S(0.42 * s), color);
  circle(x, gy - S(0.48 * s), S(0.52 * s), color);
  circle(x + S(0.45 * s), gy - S(0.3 * s), S(0.4 * s), color);
  circle(x - S(0.15 * s), gy - S(0.62 * s), S(0.26 * s), 'rgba(255,255,255,0.25)');
  circle(x + S(0.2 * s), gy - S(0.42 * s), S(0.07 * s), '#ff9fb0');
  circle(x - S(0.45 * s), gy - S(0.35 * s), S(0.06 * s), '#ffd93d');
}
function butterfly(x, y, t, color) {
  const flap = Math.abs(Math.sin(t * 14)) * 0.7 + 0.25;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = color;
  ellipse(-S(0.16) * flap, -S(0.08), S(0.17) * flap, S(0.12), color);
  ellipse(S(0.16) * flap, -S(0.08), S(0.17) * flap, S(0.12), color);
  ellipse(-S(0.13) * flap, S(0.09), S(0.13) * flap, S(0.09), color);
  ellipse(S(0.13) * flap, S(0.09), S(0.13) * flap, S(0.09), color);
  ellipse(0, 0, S(0.045), S(0.16), '#4a2c6d');
  ctx.restore();
}
function drawBackground(t) {
  const w = level.world - 1;
  const [top, bottom] = SKIES[w];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rand = levelRand();
  const gy = view.groundY;

  if (w === 3 || w === 4) {
    for (let i = 0; i < 110; i++) {
      const x = rand() * W, y = rand() * H * 0.72;
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + i));
      circle(x, y, 1.7, '#ffffff');
    }
    ctx.globalAlpha = 1;
  }
  if (w !== 3) {
    const sx = W * 0.76, sy = H * 0.21;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 0.12);
    ctx.fillStyle = 'rgba(255,217,61,0.45)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(0, -S(0.4)); ctx.lineTo(S(0.2), -S(1.3)); ctx.lineTo(-S(0.2), -S(1.3)); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    circle(sx, sy, S(0.7), '#ffd93d'); outline('rgba(243,156,18,0.5)', 0.05);
    circle(sx - S(0.22), sy - S(0.08), S(0.08), '#8b5a2b');
    circle(sx + S(0.22), sy - S(0.08), S(0.08), '#8b5a2b');
    ctx.beginPath(); ctx.arc(sx, sy + S(0.1), S(0.32), 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = S(0.07); ctx.stroke();
    circle(sx - S(0.42), sy + S(0.18), S(0.13), 'rgba(255,159,176,0.8)');
    circle(sx + S(0.42), sy + S(0.18), S(0.13), 'rgba(255,159,176,0.8)');
  } else {
    circle(W * 0.86, H * 0.2, S(1.0), '#ff8c42');
    circle(W * 0.86 - S(0.3), H * 0.2 - S(0.25), S(0.22), 'rgba(255,255,255,0.35)');
    ctx.beginPath(); ctx.ellipse(W * 0.86, H * 0.2, S(1.65), S(0.38), -0.35, 0, Math.PI * 2);
    ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = S(0.15); ctx.stroke();
    circle(W * 0.12, H * 0.14, S(0.55), '#f5f6fa');
    circle(W * 0.12 + S(0.2), H * 0.14 - S(0.1), S(0.46), SKIES[3][0]);
  }
  // rainbow (backyard/candy)
  if (w === 0 || w === 1) {
    const cols = ['#ff6b6b', '#ffa502', '#ffd93d', '#2ed573', '#4fc3f7', '#a55eea'];
    ctx.globalAlpha = 0.34; ctx.lineCap = 'round';
    cols.forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(W * 0.52, gy, S(7.6 - i * 0.34), Math.PI * 1.08, Math.PI * 1.92);
      ctx.strokeStyle = c; ctx.lineWidth = S(0.32); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
  // clouds (two layers)
  if (w !== 3) {
    for (let i = 0; i < 7; i++) {
      const cx = ((rand() * (W + 360) + t * (7 + i * 2.5)) % (W + 360)) - 180;
      const cy = H * (0.07 + rand() * 0.2);
      const cs = 0.8 + rand() * 0.7;
      ctx.globalAlpha = 0.95;
      ellipse(cx, cy + S(0.12 * cs), S(0.95 * cs), S(0.4 * cs), '#e8f6ff');
      ellipse(cx, cy, S(0.9 * cs), S(0.45 * cs), '#ffffff');
      ellipse(cx + S(0.65 * cs), cy + S(0.08 * cs), S(0.62 * cs), S(0.36 * cs), '#ffffff');
      ellipse(cx - S(0.65 * cs), cy + S(0.1 * cs), S(0.58 * cs), S(0.32 * cs), '#ffffff');
      ctx.globalAlpha = 1;
    }
  }
  // distant hills (layer 1)
  const hillFar = ['#a8e063', '#ffc7e8', '#3fae6a', '#23234d', '#7d4ba8'][w];
  const hillNear = ['#7ed957', '#ff9fd6', '#1e7a4c', '#2e2e66', '#6c3483'][w];
  for (const [color, amp, base] of [[hillFar, 1.9, 0.4], [hillNear, 1.15, 0.12]]) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, gy + S(base));
    for (let x = 0; x <= W; x += 30) {
      ctx.lineTo(x, gy + S(base) - S(amp) - Math.sin(x * 0.006 + level.id * 2 + amp) * S(0.55));
    }
    ctx.lineTo(W, gy + S(base)); ctx.closePath(); ctx.fill();
  }
  // world landmarks
  if (w === 0) { // backyard house
    const hx = W * 0.5, hy = gy;
    ctx.fillStyle = '#fff4e0';
    rr(hx, hy - S(2.5), S(3.1), S(2.5), S(0.12)); ctx.fill(); outline();
    ctx.fillStyle = '#e8490f';
    ctx.beginPath();
    ctx.moveTo(hx - S(0.35), hy - S(2.45)); ctx.lineTo(hx + S(1.55), hy - S(3.85));
    ctx.lineTo(hx + S(3.45), hy - S(2.45)); ctx.closePath(); ctx.fill(); outline('rgba(120,40,10,0.4)');
    ctx.fillStyle = '#c0392b';
    for (let i = 0; i < 4; i++) ctx.fillRect(hx + S(0.25 + i * 0.72), hy - S(2.72 - Math.abs(i - 1.5) * 0.28), S(0.55), S(0.09));
    ctx.fillStyle = '#8b5a2b';
    rr(hx + S(1.25), hy - S(1.45), S(0.72), S(1.45), S(0.3)); ctx.fill(); outline();
    circle(hx + S(1.82), hy - S(0.75), S(0.07), '#ffd93d');
    for (const wx of [hx + S(0.35), hx + S(2.25)]) {
      ctx.fillStyle = '#aee6ff';
      rr(wx, hy - S(2.05), S(0.62), S(0.62), S(0.08)); ctx.fill(); outline();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = S(0.06);
      ctx.beginPath();
      ctx.moveTo(wx + S(0.31), hy - S(2.05)); ctx.lineTo(wx + S(0.31), hy - S(1.43));
      ctx.moveTo(wx, hy - S(1.74)); ctx.lineTo(wx + S(0.62), hy - S(1.74)); ctx.stroke();
      ctx.fillStyle = '#ff6bce';
      rr(wx - S(0.05), hy - S(1.4), S(0.72), S(0.16), S(0.05)); ctx.fill();
    }
    ctx.fillStyle = '#95a5a6';
    rr(hx + S(2.45), hy - S(3.6), S(0.42), S(0.95), S(0.06)); ctx.fill(); outline();
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.55 - i * 0.15;
      circle(hx + S(2.66) + Math.sin(t * 2 + i) * S(0.12), hy - S(3.85 + i * 0.42), S(0.2 + i * 0.09), '#ffffff');
    }
    ctx.globalAlpha = 1;
  } else if (w === 1) { // candy castle
    const cx = W * 0.68;
    for (const [tx, th] of [[0, 3.4], [1.5, 4.3], [3.0, 3.4]]) {
      ctx.fillStyle = '#ffe6f6';
      rr(cx + S(tx), gy - S(th), S(1.25), S(th), S(0.14)); ctx.fill(); outline('rgba(180,60,140,0.35)');
      ctx.fillStyle = '#ff6bce';
      ctx.beginPath();
      ctx.moveTo(cx + S(tx - 0.18), gy - S(th)); ctx.lineTo(cx + S(tx + 0.62), gy - S(th + 1.15));
      ctx.lineTo(cx + S(tx + 1.43), gy - S(th)); ctx.closePath(); ctx.fill();
      circle(cx + S(tx + 0.62), gy - S(th + 1.2), S(0.15), '#ffd93d');
      ctx.fillStyle = '#aee6ff';
      rr(cx + S(tx + 0.36), gy - S(th - 0.55), S(0.52), S(0.72), S(0.24)); ctx.fill(); outline();
    }
    ctx.fillStyle = '#8e44ad';
    rr(cx + S(1.72), gy - S(1.5), S(0.85), S(1.5), S(0.4)); ctx.fill();
  } else if (w === 2) { // jungle waterfall + vines
    const wx = W * 0.74;
    ctx.fillStyle = '#6d8f71';
    ctx.beginPath();
    ctx.moveTo(wx - S(1.3), gy); ctx.lineTo(wx - S(0.9), gy - S(3.6));
    ctx.lineTo(wx + S(1.5), gy - S(3.6)); ctx.lineTo(wx + S(1.9), gy); ctx.closePath(); ctx.fill();
    const wg = ctx.createLinearGradient(0, gy - S(3.6), 0, gy);
    wg.addColorStop(0, '#aee6ff'); wg.addColorStop(1, '#2e86ff');
    ctx.fillStyle = wg;
    rr(wx - S(0.42), gy - S(3.6), S(0.95), S(3.6), S(0.2)); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = S(0.09); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const off = (t * 1.6 + i * 0.33) % 1;
      ctx.moveTo(wx - S(0.2) + i * S(0.28), gy - S(3.6) + off * S(3.2));
      ctx.lineTo(wx - S(0.2) + i * S(0.28), gy - S(3.15) + off * S(3.2));
      ctx.stroke();
    }
    ellipse(wx + S(0.05), gy + S(0.08), S(1.05), S(0.2), 'rgba(174,230,255,0.9)');
    ctx.strokeStyle = '#1e7a4c'; ctx.lineWidth = S(0.09);
    for (let i = 0; i < 5; i++) {
      const vx = W * (0.08 + i * 0.2);
      ctx.beginPath(); ctx.moveTo(vx, 0);
      ctx.quadraticCurveTo(vx + Math.sin(t * 1.4 + i) * S(0.3), S(1.3), vx + Math.sin(t * 1.4 + i) * S(0.5), S(2.3));
      ctx.stroke();
      ellipse(vx + Math.sin(t * 1.4 + i) * S(0.5), S(2.35), S(0.22), S(0.12), '#2fbf5a');
    }
  } else if (w === 3) { // space station
    const sx = W * 0.7, sy = H * 0.3;
    ctx.fillStyle = '#dfe6ee';
    rr(sx - S(1.5), sy - S(0.42), S(3.0), S(0.84), S(0.4)); ctx.fill(); outline('rgba(20,30,60,0.4)');
    circle(sx, sy, S(0.62), '#aee6ff'); outline();
    circle(sx - S(0.18), sy - S(0.18), S(0.18), 'rgba(255,255,255,0.8)');
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#2e5aa8';
      rr(sx + dir * S(1.7) - S(0.75), sy - S(0.55), S(1.5), S(1.1), S(0.1)); ctx.fill(); outline();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = S(0.05);
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(sx + dir * S(1.7) - S(0.75) + i * S(0.375), sy - S(0.55));
        ctx.lineTo(sx + dir * S(1.7) - S(0.75) + i * S(0.375), sy + S(0.55)); ctx.stroke();
      }
    }
    if (Math.sin(t * 4) > 0) circle(sx + S(1.35), sy - S(0.5), S(0.1), '#ff4757');
  } else { // dimension portal
    const px = W * 0.72, py = gy - S(2.2);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(px, py, S(1.25 - i * 0.22), S(1.7 - i * 0.3), Math.sin(t * 1.5 + i) * 0.16, 0, Math.PI * 2);
      ctx.strokeStyle = ['#ffe74c', '#ff6bce', '#7df9ff', '#ffffff'][i];
      ctx.lineWidth = S(0.17); ctx.globalAlpha = 0.85; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // mid-ground decorations
  for (let i = 0; i < 10; i++) {
    const x = SX(-1.5 + rand() * (level.target.x + 5));
    if (w === 0) {
      const nearHouse = x > W * 0.46 && x < W * 0.72;
      if (i % 3 === 0 && !nearHouse) detailedTree(x, gy + S(0.05), 0.85 + rand() * 0.5);
      else bush(x, gy + S(0.08), 0.8 + rand() * 0.6);
    } else if (w === 1) {
      ctx.fillStyle = '#ffffff'; rr(x - S(0.06), gy - S(1.6), S(0.12), S(1.6), S(0.05)); ctx.fill();
      const cols = ['#ff6bce', '#7df9ff', '#ffd93d'];
      circle(x, gy - S(2.0), S(0.55), cols[i % 3]); outline('rgba(180,60,140,0.3)');
      circle(x, gy - S(2.0), S(0.36), '#ffffff');
      circle(x, gy - S(2.0), S(0.18), cols[i % 3]);
    } else if (w === 2) {
      detailedTree(x, gy + S(0.05), 1.0 + rand() * 0.6, '#1e9e57', '#14663c', i % 2 ? '#ffd93d' : null);
    } else if (w === 3) {
      ctx.fillStyle = '#4a4a7a';
      ctx.beginPath();
      ctx.moveTo(x - S(0.55), gy); ctx.lineTo(x - S(0.15), gy - S(0.9));
      ctx.lineTo(x + S(0.4), gy - S(0.6)); ctx.lineTo(x + S(0.6), gy); ctx.closePath(); ctx.fill();
      circle(x + S(0.1), gy - S(0.38), S(0.1), '#7df9ff');
    } else {
      const cols = ['#ffe74c', '#7df9ff', '#ff6bce'];
      const bob = Math.sin(t * 2 + i * 1.7) * S(0.14);
      ctx.fillStyle = cols[i % 3];
      ctx.beginPath();
      ctx.moveTo(x, gy - S(1.7) + bob); ctx.lineTo(x + S(0.38), gy - S(0.85) + bob);
      ctx.lineTo(x, gy - S(0.1) + bob); ctx.lineTo(x - S(0.38), gy - S(0.85) + bob);
      ctx.closePath(); ctx.fill(); outline('rgba(60,20,90,0.35)');
      circle(x - S(0.1), gy - S(1.15) + bob, S(0.09), 'rgba(255,255,255,0.75)');
    }
  }
  // fence (backyard) / platform edge
  if (w === 0) {
    ctx.fillStyle = '#d99a5b';
    for (let x = SX(2.7); x < W; x += S(0.92)) {
      rr(x, gy - S(0.52), S(0.34), S(0.74), S(0.09)); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, gy - S(0.52)); ctx.lineTo(x + S(0.17), gy - S(0.72));
      ctx.lineTo(x + S(0.34), gy - S(0.52)); ctx.closePath(); ctx.fill();
      circle(x + S(0.17), gy - S(0.28), S(0.035), '#8b5a2b');
    }
    ctx.fillStyle = '#c98d54';
    ctx.fillRect(SX(2.7), gy - S(0.42), W, S(0.13));
    ctx.fillRect(SX(2.7), gy - S(0.14), W, S(0.13));
  }
  // ground with layered grass
  const ground = WORLDS[w].ground;
  const gg = ctx.createLinearGradient(0, gy, 0, H);
  gg.addColorStop(0, css(ground)); gg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = css(ground); ctx.fillRect(0, gy, W, H - gy);
  ctx.fillStyle = gg; ctx.fillRect(0, gy, W, H - gy);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(0, gy, W, S(0.1));
  // dirt path
  ctx.fillStyle = w === 3 ? 'rgba(125,249,255,0.18)' : 'rgba(214,178,120,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.quadraticCurveTo(W * 0.35, gy + S(0.55), W * 0.62, gy + S(0.28));
  ctx.lineTo(W, gy + S(0.5)); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  // grass blades + flowers + stones (foreground)
  for (let i = 0; i < 90; i++) {
    const x = rand() * W;
    const y = gy + S(0.18) + rand() * (H - gy - S(0.3));
    const gs = 0.6 + (y - gy) / Math.max(1, H - gy);
    ctx.strokeStyle = w === 3 ? '#7df9ff' : (i % 2 ? '#1e9e57' : '#2fbf5a');
    ctx.lineWidth = S(0.045 * gs); ctx.lineCap = 'round';
    const sway = Math.sin(t * 2.2 + i) * S(0.05);
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sway, y - S(0.22 * gs), x + sway * 1.8, y - S(0.38 * gs));
    ctx.stroke();
  }
  const petalCols = ['#ff6bce', '#ffffff', '#ffd93d', '#ff8c42', '#a55eea'];
  for (let i = 0; i < 10; i++) {
    const x = rand() * W;
    const y = gy + S(0.35) + rand() * (H - gy - S(0.45));
    detailedFlower(x, y, 0.34 + rand() * 0.3, petalCols[i % petalCols.length]);
  }
  for (let i = 0; i < 10; i++) {
    const x = rand() * W, y = gy + S(0.4) + rand() * (H - gy - S(0.5));
    ellipse(x, y, S(0.22 + rand() * 0.2), S(0.11 + rand() * 0.08), w === 3 ? '#5a5a8a' : '#b8c4cc');
    ellipse(x - S(0.06), y - S(0.05), S(0.1), S(0.05), 'rgba(255,255,255,0.55)');
  }
  // butterflies (backyard/jungle/candy)
  if (w <= 2) {
    for (let i = 0; i < 4; i++) {
      const bx = W * (0.18 + i * 0.2) + Math.sin(t * 0.7 + i * 2.1) * S(1.1);
      const by = gy - S(1.6 + (i % 2) * 0.9) + Math.sin(t * 2.6 + i * 1.7) * S(0.35);
      butterfly(bx, by, t + i, ['#ff6bce', '#4fc3f7', '#ffd93d', '#a55eea'][i]);
    }
  }
}

// ---------- 2D cartoon hero (redesigned, large & expressive) ----------
// Fully clothed. Front hand holds a cartoon water-hose nozzle at waist
// height over his clothes; the stream comes from the nozzle.
const START = { x: 1.9, y: 1.75 };
function drawHero(t) {
  const skin = currentSkin();
  const bob = heroMood === 'idle' ? Math.sin(t * 2.4) * 0.045 : 0;
  const jump = heroMood === 'victory' ? Math.abs(Math.sin(moodTime * 6)) * 0.5 : 0;
  const recoil = shooting ? Math.sin(Math.min(1, moodTime * 6)) * 0.06 : 0;
  const feetX = SX(0.78), feetY = SY(bob + jump);
  const u = view.scale;
  const P = v => v * u;
  ellipse(feetX, SY(0) + S(0.09), S(1.15), S(0.2), 'rgba(160,120,70,0.55)');
  ellipse(feetX, SY(0) + S(0.07), S(0.95) * (1 - jump * 0.35), S(0.16), 'rgba(0,0,0,0.24)');
  ctx.save();
  ctx.translate(feetX, feetY);
  ctx.rotate((heroMood === 'fail' ? Math.sin(moodTime * 2) * 0.05 : 0) - recoil * 0.4);
  const ink = 'rgba(74,44,20,0.45)';
  // back arm
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#f7b98a'; ctx.lineWidth = P(0.3);
  ctx.beginPath(); ctx.moveTo(P(-0.46), P(-2.2));
  if (heroMood === 'victory') { ctx.quadraticCurveTo(P(-0.95), P(-2.6), P(-1.0), P(-3.15)); }
  else ctx.quadraticCurveTo(P(-0.78), P(-1.85), P(-0.7), P(-1.42));
  ctx.stroke();
  circle(heroMood === 'victory' ? P(-1.0) : P(-0.7), heroMood === 'victory' ? P(-3.18) : P(-1.4), P(0.17), '#ffcf9e');
  ctx.strokeStyle = css(skin.shirt); ctx.lineWidth = P(0.4);
  ctx.beginPath(); ctx.moveTo(P(-0.46), P(-2.2)); ctx.lineTo(P(-0.62), P(-1.86)); ctx.stroke();
  // legs: shorts + skin + socks + detailed shoes
  for (const lx of [-0.34, 0.3]) {
    ctx.fillStyle = '#ffcf9e';
    rr(P(lx - 0.17), P(-0.72), P(0.34), P(0.52), P(0.13)); ctx.fill(); outline(ink, 0.035);
    ctx.fillStyle = '#ffffff';
    rr(P(lx - 0.18), P(-0.34), P(0.36), P(0.2), P(0.07)); ctx.fill();
    // shoe
    ctx.fillStyle = css(skin.cap);
    ctx.beginPath();
    ctx.moveTo(P(lx - 0.24), P(-0.2));
    ctx.quadraticCurveTo(P(lx - 0.26), P(-0.02), P(lx - 0.05), P(-0.01));
    ctx.lineTo(P(lx + 0.42), P(-0.01));
    ctx.quadraticCurveTo(P(lx + 0.58), P(-0.04), P(lx + 0.52), P(-0.2));
    ctx.quadraticCurveTo(P(lx + 0.2), P(-0.3), P(lx - 0.05), P(-0.27));
    ctx.closePath(); ctx.fill(); outline(ink, 0.035);
    ctx.fillStyle = '#ffffff';
    rr(P(lx - 0.24), P(-0.09), P(0.78), P(0.09), P(0.04)); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = P(0.05);
    ctx.beginPath();
    ctx.moveTo(P(lx + 0.08), P(-0.24)); ctx.lineTo(P(lx + 0.24), P(-0.15));
    ctx.moveTo(P(lx + 0.2), P(-0.26)); ctx.lineTo(P(lx + 0.36), P(-0.17));
    ctx.stroke();
  }
  // shorts with pockets + shading
  ctx.fillStyle = css(skin.pants);
  rr(P(-0.62), P(-1.42), P(1.24), P(0.82), P(0.2)); ctx.fill(); outline(ink, 0.04);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  rr(P(0.18), P(-1.42), P(0.44), P(0.82), P(0.18)); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  rr(P(-0.62), P(-1.42), P(1.24), P(0.16), P(0.08)); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = P(0.045);
  ctx.beginPath(); ctx.arc(P(-0.42), P(-1.28), P(0.17), 0.1, Math.PI * 0.75); ctx.stroke();
  ctx.beginPath(); ctx.arc(P(0.42), P(-1.28), P(0.17), Math.PI * 0.25, Math.PI * 0.9); ctx.stroke();
  // torso T-shirt with shading, collar, droplet logo
  ctx.fillStyle = css(skin.shirt);
  ctx.beginPath();
  ctx.moveTo(P(-0.6), P(-1.3));
  ctx.quadraticCurveTo(P(-0.72), P(-2.15), P(-0.42), P(-2.48));
  ctx.quadraticCurveTo(0, P(-2.62), P(0.42), P(-2.48));
  ctx.quadraticCurveTo(P(0.72), P(-2.15), P(0.6), P(-1.3));
  ctx.closePath(); ctx.fill(); outline(ink, 0.04);
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  ctx.beginPath();
  ctx.moveTo(P(0.28), P(-2.55));
  ctx.quadraticCurveTo(P(0.72), P(-2.15), P(0.6), P(-1.3));
  ctx.lineTo(P(0.3), P(-1.3)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ellipse(P(-0.34), P(-2.2), P(0.16), P(0.42), 'rgba(255,255,255,0.28)');
  ctx.strokeStyle = '#1e5aa8'; ctx.lineWidth = P(0.11);
  ctx.beginPath(); ctx.arc(0, P(-2.56), P(0.3), Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
  circle(0, P(-1.92), P(0.27), 'rgba(255,255,255,0.92)');
  ctx.fillStyle = '#2e86ff';
  ctx.beginPath();
  ctx.moveTo(0, P(-2.13));
  ctx.quadraticCurveTo(P(0.19), P(-1.88), P(0.14), P(-1.79));
  ctx.arc(0, P(-1.79), P(0.14), 0, Math.PI);
  ctx.quadraticCurveTo(P(-0.19), P(-1.88), 0, P(-2.13));
  ctx.fill();
  circle(P(-0.05), P(-1.86), P(0.045), 'rgba(255,255,255,0.85)');
  // water tank on back
  ctx.fillStyle = '#7df9ff';
  rr(P(-1.02), P(-2.42), P(0.46), P(1.05), P(0.2)); ctx.fill(); outline('rgba(20,90,140,0.4)', 0.04);
  ctx.fillStyle = 'rgba(46,134,255,0.55)';
  rr(P(-1.02), P(-1.95), P(0.46), P(0.58), P(0.18)); ctx.fill();
  circle(P(-0.79), P(-2.56), P(0.14), '#ffd93d'); outline(ink, 0.03);
  // head
  const headY = P(-3.08) + (heroMood === 'fail' ? P(0.16) : 0);
  circle(P(-0.62), headY + P(0.02), P(0.16), '#ffcf9e'); outline(ink, 0.03);
  circle(P(0.62), headY + P(0.02), P(0.16), '#ffcf9e'); outline(ink, 0.03);
  circle(P(-0.62), headY + P(0.02), P(0.07), '#f7b98a');
  circle(P(0.62), headY + P(0.02), P(0.07), '#f7b98a');
  const faceG = ctx.createRadialGradient(P(-0.2), headY - P(0.25), P(0.15), 0, headY, P(0.72));
  faceG.addColorStop(0, '#ffe3c2'); faceG.addColorStop(1, '#ffc48f');
  ctx.fillStyle = faceG;
  ctx.beginPath(); ctx.arc(0, headY, P(0.64), 0, Math.PI * 2); ctx.fill(); outline(ink, 0.04);
  // layered spiky hair with highlights
  ctx.fillStyle = '#6b4423';
  ctx.beginPath();
  ctx.moveTo(P(-0.64), headY - P(0.12));
  ctx.quadraticCurveTo(P(-0.7), headY - P(0.72), P(-0.28), headY - P(0.8));
  ctx.lineTo(P(-0.34), headY - P(1.06)); ctx.lineTo(P(-0.02), headY - P(0.86));
  ctx.lineTo(P(0.08), headY - P(1.14)); ctx.lineTo(P(0.34), headY - P(0.88));
  ctx.lineTo(P(0.58), headY - P(1.02)); ctx.lineTo(P(0.56), headY - P(0.72));
  ctx.quadraticCurveTo(P(0.72), headY - P(0.4), P(0.62), headY - P(0.1));
  ctx.quadraticCurveTo(P(0.34), headY - P(0.42), 0, headY - P(0.4));
  ctx.quadraticCurveTo(P(-0.36), headY - P(0.44), P(-0.64), headY - P(0.12));
  ctx.closePath(); ctx.fill(); outline('rgba(60,35,15,0.5)', 0.04);
  ctx.strokeStyle = 'rgba(255,205,150,0.75)'; ctx.lineWidth = P(0.07); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(P(-0.4), headY - P(0.68)); ctx.quadraticCurveTo(P(-0.1), headY - P(0.86), P(0.22), headY - P(0.8)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(P(0.3), headY - P(0.62)); ctx.quadraticCurveTo(P(0.48), headY - P(0.72), P(0.54), headY - P(0.5)); ctx.stroke();
  // eyes: white, iris, pupil, sparkle; blink + menu wink; dizzy on fail
  const blink = (t % 3.4) > 3.28 && heroMood === 'idle';
  const menuOpen = !$('screen-menu').classList.contains('hidden');
  for (const ex of [-0.24, 0.26]) {
    if (heroMood === 'fail') {
      ctx.strokeStyle = '#333'; ctx.lineWidth = P(0.06);
      ctx.beginPath();
      ctx.moveTo(P(ex - 0.11), headY - P(0.1)); ctx.lineTo(P(ex + 0.11), headY + P(0.12));
      ctx.moveTo(P(ex + 0.11), headY - P(0.1)); ctx.lineTo(P(ex - 0.11), headY + P(0.12));
      ctx.stroke();
    } else if (blink || (menuOpen && ex > 0)) {
      ctx.strokeStyle = '#333'; ctx.lineWidth = P(0.06);
      ctx.beginPath(); ctx.arc(P(ex), headY - P(0.02), P(0.13), Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
    } else {
      ellipse(P(ex), headY, P(0.155), P(0.21), '#ffffff'); outline('rgba(60,35,15,0.35)', 0.03);
      circle(P(ex + 0.045), headY + P(0.03), P(0.105), '#5b3a1e');
      circle(P(ex + 0.045), headY + P(0.03), P(0.062), '#1c1c1c');
      circle(P(ex + 0.085), headY - P(0.03), P(0.036), '#ffffff');
      circle(P(ex + 0.005), headY + P(0.09), P(0.02), 'rgba(255,255,255,0.9)');
    }
  }
  // brows / nose / cheeks / mouth (teeth smile, puff when shooting)
  ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = P(0.065); ctx.lineCap = 'round';
  const browLift = aiming ? -0.05 : 0;
  ctx.beginPath(); ctx.moveTo(P(-0.4), headY - P(0.3 + browLift)); ctx.quadraticCurveTo(P(-0.24), headY - P(0.38 + browLift), P(-0.08), headY - P(0.32 + browLift)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(P(0.1), headY - P(0.32 + browLift)); ctx.quadraticCurveTo(P(0.27), headY - P(0.38 + browLift), P(0.43), headY - P(0.3 + browLift)); ctx.stroke();
  ctx.strokeStyle = '#e89b6a'; ctx.lineWidth = P(0.055);
  ctx.beginPath(); ctx.arc(P(0.03), headY + P(0.17), P(0.09), Math.PI * 0.15, Math.PI * 0.75); ctx.stroke();
  ctx.globalAlpha = 0.8;
  ellipse(P(-0.44), headY + P(0.24), P(0.15), P(0.1), '#ff9fb0');
  ellipse(P(0.48), headY + P(0.24), P(0.15), P(0.1), '#ff9fb0');
  ctx.globalAlpha = 1;
  if (shooting) {
    circle(P(0.03), headY + P(0.38), P(0.11), '#8b4513');
    circle(P(0.03), headY + P(0.38), P(0.06), '#5e2f0e');
  } else if (heroMood === 'victory' || menuOpen) {
    ctx.fillStyle = '#7a3b12';
    ctx.beginPath(); ctx.arc(P(0.03), headY + P(0.3), P(0.26), Math.PI * 0.05, Math.PI * 0.95); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    rr(P(-0.19), headY + P(0.3), P(0.44), P(0.13), P(0.05)); ctx.fill();
    ctx.fillStyle = '#ff8fa3';
    ellipse(P(0.03), headY + P(0.5), P(0.14), P(0.07), '#ff8fa3');
  } else if (heroMood === 'fail') {
    ctx.strokeStyle = '#8b4513'; ctx.lineWidth = P(0.06);
    ctx.beginPath(); ctx.arc(P(0.03), headY + P(0.56), P(0.19), Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    // dizzy stars
    for (let i = 0; i < 3; i++) {
      const a = t * 3.2 + i * 2.1;
      const sx2 = Math.cos(a) * P(0.55), sy2 = headY - P(0.95) + Math.sin(a) * P(0.14);
      ctx.fillStyle = '#ffd93d';
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? P(0.13) : P(0.055);
        const aa = k / 10 * Math.PI * 2 - Math.PI / 2;
        const px = sx2 + Math.cos(aa) * r, py = sy2 + Math.sin(aa) * r;
        k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#8b4513'; ctx.lineWidth = P(0.065);
    ctx.beginPath(); ctx.arc(P(0.03), headY + P(0.27), P(0.21), Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
  }
  ctx.restore();

  // front arm + hose nozzle at waist front over clothes (world space)
  const ang = angle() * Math.PI / 180;
  const lift = bob + jump;
  const shoulder = { x: SX(1.12), y: SY(2.32 + lift) };
  const hand = { x: SX(START.x - 0.44), y: SY(START.y + lift) };
  ctx.strokeStyle = '#1e6fd9'; ctx.lineWidth = S(0.11); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SX(0.02), SY(2.3 + lift));
  ctx.quadraticCurveTo(SX(0.5), SY(1.2 + lift), hand.x, hand.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = S(0.04);
  ctx.beginPath();
  ctx.moveTo(SX(0.06), SY(2.34 + lift));
  ctx.quadraticCurveTo(SX(0.54), SY(1.26 + lift), hand.x, hand.y - S(0.03));
  ctx.stroke();
  const elbow = { x: SX(1.24), y: SY(1.66 + lift) };
  ctx.strokeStyle = css(skin.shirt); ctx.lineWidth = S(0.36);
  ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.stroke();
  ctx.strokeStyle = '#f7b98a'; ctx.lineWidth = S(0.28);
  ctx.beginPath(); ctx.moveTo(elbow.x, elbow.y); ctx.lineTo(hand.x, hand.y); ctx.stroke();
  circle(hand.x, hand.y, S(0.19), '#ffcf9e'); outline(ink, 0.035);
  ctx.strokeStyle = '#e89b6a'; ctx.lineWidth = S(0.045);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(hand.x + S(0.05), hand.y + S(i * 0.09));
    ctx.lineTo(hand.x + S(0.17), hand.y + S(i * 0.09));
    ctx.stroke();
  }
  // nozzle with shading, rotates with aim; tip = physics start
  ctx.save(); ctx.translate(hand.x, hand.y); ctx.rotate(-ang);
  ctx.fillStyle = '#ff8c42';
  rr(S(-0.08), S(-0.2), S(0.48), S(0.4), S(0.12)); ctx.fill(); outline('rgba(140,60,10,0.45)', 0.04);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  rr(S(-0.02), S(-0.17), S(0.36), S(0.13), S(0.06)); ctx.fill();
  ctx.fillStyle = '#ffd93d';
  ctx.beginPath();
  ctx.moveTo(S(0.4), S(-0.16)); ctx.lineTo(S(0.68), S(-0.07));
  ctx.lineTo(S(0.68), S(0.07)); ctx.lineTo(S(0.4), S(0.16)); ctx.closePath(); ctx.fill();
  outline('rgba(140,100,10,0.45)', 0.035);
  circle(S(0.68), 0, S(0.055), '#2e86ff');
  ctx.restore();
}

// ---------- Targets & obstacles ----------
function drawTarget(t) {
  const lt = liveTarget(t);
  const x = SX(lt.x), y = SY(lt.y);
  const type = level.target.type;
  // pedestal
  if (lt.y > 1.6) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ellipse(x, SY(0) + S(0.05), S(0.55), S(0.12), 'rgba(0,0,0,0.18)');
    ctx.fillStyle = '#95a5a6';
    rr(x - S(0.14), y + S(0.5), S(0.28), SY(0) - y - S(0.5), S(0.08)); ctx.fill();
  }
  const wob = targetWobble > 0 ? Math.sin(targetWobble * 28) * 0.06 * targetWobble : 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(wob);
  const P = v => v * view.scale;
  if (type === 'toilet') {
    ctx.fillStyle = '#ffffff';
    rr(P(-0.85), P(-0.95), P(0.55), P(1.15), P(0.12)); ctx.fill();      // tank
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = P(0.05); ctx.stroke();
    circle(P(-0.58), P(-1.05), P(0.1), '#4fc3f7');                        // flush button
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(P(0.22), P(0.02), P(0.68), P(0.34), 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#cfd8dc'; ctx.stroke();
    ellipse(P(0.22), P(0.0), P(0.5), P(0.22), '#4fc3f7');                 // water
    ctx.fillStyle = '#eef3f7';
    ctx.beginPath();
    ctx.moveTo(P(-0.3), P(0.18)); ctx.lineTo(P(0.72), P(0.18));
    ctx.lineTo(P(0.5), P(0.95)); ctx.lineTo(P(-0.08), P(0.95)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#cfd8dc'; ctx.stroke();
  } else if (type === 'bucket') {
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.moveTo(P(-0.68), P(-0.35)); ctx.lineTo(P(0.68), P(-0.35));
    ctx.lineTo(P(0.5), P(0.75)); ctx.lineTo(P(-0.5), P(0.75)); ctx.closePath(); ctx.fill();
    ellipse(0, P(-0.35), P(0.68), P(0.2), '#ff8787');
    ellipse(0, P(-0.37), P(0.56), P(0.15), '#4fc3f7');
    ctx.strokeStyle = '#95a5a6'; ctx.lineWidth = P(0.07);
    ctx.beginPath(); ctx.arc(0, P(-0.35), P(0.62), Math.PI, Math.PI * 2); ctx.stroke();
    circle(P(-0.25), P(0.2), P(0.1), 'rgba(255,255,255,0.7)');
  } else if (type === 'flower') {
    ctx.strokeStyle = '#27ae60'; ctx.lineWidth = P(0.13); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, P(0.4)); ctx.quadraticCurveTo(P(0.15), P(1.0), 0, SY(0) - y); ctx.stroke();
    ellipse(P(-0.3), P(1.0), P(0.3), P(0.14), '#2ecc71');
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.sin(t * 2) * 0.08;
      circle(Math.cos(a) * P(0.52), Math.sin(a) * P(0.52), P(0.36), '#ff6bce');
    }
    circle(0, 0, P(0.38), '#ffd93d');
    circle(P(-0.13), P(-0.06), P(0.06), '#8b5a2b');
    circle(P(0.13), P(-0.06), P(0.06), '#8b5a2b');
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = P(0.05);
    ctx.beginPath(); ctx.arc(0, P(0.06), P(0.16), 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else if (type === 'balloon') {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = P(0.04);
    ctx.beginPath(); ctx.moveTo(0, P(0.85));
    ctx.quadraticCurveTo(P(0.25), P(1.4), 0, P(1.95)); ctx.stroke();
    ellipse(0, 0, P(0.66), P(0.8), '#ff4757');
    ellipse(P(-0.24), P(-0.3), P(0.18), P(0.3), 'rgba(255,255,255,0.55)');
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.moveTo(P(-0.12), P(0.78)); ctx.lineTo(P(0.12), P(0.78)); ctx.lineTo(0, P(0.98)); ctx.closePath(); ctx.fill();
  } else { // star
    ctx.fillStyle = '#ffd93d';
    ctx.strokeStyle = '#f39c12'; ctx.lineWidth = P(0.07); ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? P(0.88) : P(0.4);
      const a = i / 10 * Math.PI * 2 - Math.PI / 2 + Math.sin(t * 2.2) * 0.07;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    circle(P(-0.16), P(-0.08), P(0.07), '#8b5a2b');
    circle(P(0.16), P(-0.08), P(0.07), '#8b5a2b');
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = P(0.05);
    ctx.beginPath(); ctx.arc(0, P(0.08), P(0.18), 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
  ctx.restore();
  // pulsing target ring
  ctx.beginPath();
  ctx.arc(x, y, S(lt.r) * (1 + Math.sin(t * 4) * 0.045), 0, Math.PI * 2);
  ctx.strokeStyle = css(WORLDS[level.world - 1].accent);
  ctx.globalAlpha = 0.75; ctx.lineWidth = S(0.07);
  ctx.setLineDash([S(0.22), S(0.16)]);
  ctx.lineDashOffset = -t * S(0.7);
  ctx.stroke();
  ctx.setLineDash([]); ctx.globalAlpha = 1;
}

function drawObstacles(t) {
  const colors = ['#b5651d', '#ff6bce', '#8b5a2b', '#95a5a6', '#5b2a86'];
  for (const o of liveObstacles(t)) {
    const x = SX(o.x - o.w / 2), y = SY(o.y + o.h / 2);
    ctx.fillStyle = colors[level.world - 1];
    rr(x, y, S(o.w), S(o.h), S(0.1)); ctx.fill();
    ctx.fillStyle = css(WORLDS[level.world - 1].accent);
    rr(x, y, S(o.w), S(0.24), S(0.1)); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let yy = y + S(0.55); yy < y + S(o.h) - S(0.2); yy += S(0.55)) {
      ctx.fillRect(x + S(0.08), yy, S(o.w) - S(0.16), S(0.06));
    }
    if (o.moving) { // motion arrows
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${S(0.42)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('↕', SX(o.x), y + S(o.h) / 2 + S(0.15));
    }
  }
}

// ---------- Game state ----------
let level = scaleLevel(LEVELS[0]);
let isDaily = false;
let shotsLeft = 3;
let fill = 0;
let shooting = false;
let paused = false;
let heroMood = 'idle';
let moodTime = 0;
let targetWobble = 0;
let aimAngle = 45, aimPower = 55, aiming = false;
function angle() { return aimAngle; }
function power() { return aimPower; }

function liveObstacles(t) {
  return level.obstacles.map((o, i) => ({
    ...o, y: o.moving ? o.y + Math.sin(t * 1.6 + i) * 0.55 : o.y,
  }));
}
function liveTarget(t) {
  return { ...level.target, y: level.movingTarget ? level.target.y + Math.sin(t * 1.4) * 0.6 : level.target.y };
}

// ---------- Particles (stream, splash, bubbles, confetti) ----------
const MAX_P = 900;
const parts = Array.from({ length: MAX_P }, () => ({ x: 0, y: -99, vx: 0, vy: 0, life: 0, r: 0.09, color: '#4fc3f7', grav: 14 }));
let pCursor = 0;
function spawn(x, y, vx, vy, life = 0.8, color = '#4fc3f7', r = 0.09, grav = 14) {
  const p = parts[pCursor]; pCursor = (pCursor + 1) % MAX_P;
  Object.assign(p, { x, y, vx, vy, life, color, r, grav });
}
function splash(x, y, count = 80, color = '#4fc3f7') {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1.5 + Math.random() * 4.5;
    spawn(x, y, Math.cos(a) * sp, Math.abs(Math.sin(a)) * sp + 2.2,
      0.6 + Math.random() * 0.6, color, 0.06 + Math.random() * 0.09);
  }
  for (let i = 0; i < 10; i++) { // bubbles float up
    spawn(x + (Math.random() - 0.5), y, (Math.random() - 0.5) * 0.6, 1 + Math.random(),
      1 + Math.random(), 'rgba(190,235,255,0.85)', 0.07 + Math.random() * 0.08, -1.5);
  }
}
function confetti(x, y) {
  const cols = ['#ffd93d', '#ff6bce', '#2ed573', '#4fc3f7', '#ff8c42'];
  for (let i = 0; i < 130; i++) {
    spawn(x + (Math.random() - 0.5) * 2, y + Math.random(),
      (Math.random() - 0.5) * 6, 3 + Math.random() * 5,
      1.2 + Math.random(), cols[i % cols.length], 0.09, 9);
  }
}
function updateParticles(dt) {
  for (const p of parts) {
    if (p.life <= 0) continue;
    p.life -= dt;
    p.vy -= p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y < 0.06 && p.grav > 0) { p.y = 0.06; p.vy *= -0.35; p.vx *= 0.7; }
  }
}
function drawParticles() {
  for (const p of parts) {
    if (p.life <= 0) continue;
    ctx.globalAlpha = Math.min(1, p.life * 2);
    circle(SX(p.x), SY(p.y), S(p.r), p.color);
  }
  ctx.globalAlpha = 1;
}

// trajectory preview (same physics as the real shot)
function drawTrajectory(t) {
  const r = simulate({
    x0: START.x, y0: START.y, angleDeg: angle(), power: power(),
    wind: level.wind, obstacles: liveObstacles(t), target: liveTarget(t),
  });
  const step = Math.max(1, Math.floor(r.points.length / 42));
  for (let i = 0; i < r.points.length; i += step) {
    const p = r.points[i];
    const fade = 1 - i / r.points.length * 0.55;
    ctx.globalAlpha = fade;
    circle(SX(p.x), SY(p.y), S(0.145), 'rgba(30,58,95,0.75)');
    circle(SX(p.x), SY(p.y), S(0.105), r.hit === 'target' ? '#2ed573' : r.hit === 'obstacle' ? '#ff4757' : '#ffffff');
  }
  ctx.globalAlpha = 1;
}

// ---------- Level flow ----------
function startLevel(lv, daily = false) {
  level = scaleLevel(lv); isDaily = daily;
  shotsLeft = lv.shots; fill = 0; shooting = false; paused = false;
  heroMood = 'idle'; targetWobble = 0;
  computeView();
  $('hud-level').textContent = daily ? `📅 Daily — ${lv.name}` : `Level ${lv.id} • ${lv.worldName}`;
  $('hud-wind').classList.toggle('hidden', !lv.wind);
  if (lv.wind) $('wind-val').textContent = `${lv.wind > 0 ? '➡' : '⬅'} ${Math.abs(lv.wind).toFixed(1)}`;
  const tut = $('tutorial');
  tut.classList.toggle('hidden', !lv.tutorial);
  if (lv.tutorial) tut.textContent = '💡 ' + lv.tutorial;
  updateHud();
  show(null);
}
function updateHud() {
  $('hud-shots').textContent = '💧'.repeat(Math.max(0, shotsLeft)) || '—';
  const hs = $('hud-stars'); if (hs) hs.textContent = '⭐ ' + totalStars();
  const pm = $('power-fill'); if (pm) pm.style.width = Math.round(aimPower) + '%';
  $('fill-bar').style.height = Math.min(100, fill) + '%';
  $('fill-text').textContent = Math.round(Math.min(100, fill)) + '%';
}

let streamAnim = null;
function shoot(t) {
  if (shooting || paused || shotsLeft <= 0) return;
  shooting = true;
  shotsLeft--;
  updateHud();
  sfx.shoot();
  const target = liveTarget(t);
  const result = simulate({
    x0: START.x, y0: START.y, angleDeg: angle(), power: power(),
    wind: level.wind, obstacles: liveObstacles(t), target,
  });
  streamAnim = { points: result.points, i: 0, result, target };
}
function finishShot(result, target) {
  shooting = false;
  if (result.hit === 'target') {
    const d = Math.hypot(result.end.x - target.x, result.end.y - target.y);
    const gained = d < target.r * 0.55 ? 100 : 60;
    fill = Math.min(100, fill + gained);
    targetWobble = 1;
    splash(result.end.x, result.end.y, 120);
    sfx.splash();
    toast(gained >= 100 ? '🎯 Direct hit!' : '💦 Splash! Almost full…');
  } else {
    splash(result.end.x, Math.max(0.3, result.end.y), 65);
    sfx.miss();
    toast(result.hit === 'obstacle' ? '🧱 Blocked! Aim over it.' : '💨 Missed! Adjust angle/power.');
  }
  updateHud();
  if (fill >= level.fillGoal) return victory();
  if (shotsLeft <= 0) return gameOver();
}
function victory() {
  heroMood = 'victory'; moodTime = 0;
  sfx.victory();
  confetti(level.target.x, level.target.y + 1);
  splash(level.target.x, level.target.y + 0.6, 90, '#ffd93d');
  const shotsUsed = level.shots - shotsLeft;
  const stars = shotsUsed <= 1 ? 3 : shotsUsed === 2 ? 2 : 1;
  const coins = 20 + stars * 10;
  const xp = 30 + stars * 15;
  save.coins += coins; save.xp += xp;
  if (!isDaily) {
    save.stars[level.id] = Math.max(save.stars[level.id] || 0, stars);
    save.unlocked = Math.max(save.unlocked, Math.min(100, level.id + 1));
  } else {
    const today = new Date();
    save.dailyDone = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
    save.coins += 50;
  }
  persist(); checkAchievements();
  $('victory-stars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  $('victory-rewards').innerHTML = `+${coins + (isDaily ? 50 : 0)} 🪙 &nbsp; +${xp} XP`;
  $('btn-next').textContent = isDaily ? '🏠 Back to Menu' : (level.id >= 100 ? '🏆 You Beat the Game!' : 'Next Level ➡');
  setTimeout(() => show('victory'), 950);
}
function gameOver() {
  heroMood = 'fail'; moodTime = 0;
  sfx.fail();
  $('gameover-text').textContent = `You filled ${Math.round(fill)}% — the target needs 100%!`;
  setTimeout(() => show('gameover'), 850);
}

// ---------- Menus ----------
const WORLD_EMOJI = ['🏡', '🍭', '🌴', '🚀', '🌀'];
function buildWorlds() {
  const list = $('world-list');
  list.innerHTML = '';
  WORLDS.forEach((w, i) => {
    const first = i * 20 + 1;
    const locked = save.unlocked < first;
    const stars = LEVELS.slice(i * 20, i * 20 + 20).reduce((a, l) => a + (save.stars[l.id] || 0), 0);
    const b = document.createElement('button');
    b.className = 'card' + (locked ? ' locked' : '');
    b.innerHTML = `<span class="emoji">${locked ? '🔒' : WORLD_EMOJI[i]}</span>
      <span class="grow"><div class="title">World ${w.id}: ${w.name}</div>
      <div class="sub">Levels ${first}–${first + 19}</div></span>
      <span class="badge">⭐ ${stars}/60</span>`;
    b.onclick = () => {
      sfx.click();
      if (locked) return toast(`🔒 Finish level ${first - 1} to unlock this world!`);
      buildLevels(i);
      show('levels');
    };
    list.appendChild(b);
  });
}
function buildLevels(worldIdx) {
  $('levels-title').textContent = `${WORLD_EMOJI[worldIdx]} ${WORLDS[worldIdx].name}`;
  const grid = $('level-grid');
  grid.innerHTML = '';
  for (const lv of LEVELS.slice(worldIdx * 20, worldIdx * 20 + 20)) {
    const locked = lv.id > save.unlocked;
    const b = document.createElement('button');
    b.className = 'level-btn' + (locked ? ' locked' : '') + (save.stars[lv.id] ? ' done' : '');
    b.innerHTML = locked ? '🔒' : `${lv.id}<small>${'⭐'.repeat(save.stars[lv.id] || 0)}</small>`;
    b.onclick = () => {
      sfx.click();
      if (locked) return toast('🔒 Complete the previous level first!');
      startLevel(lv);
    };
    grid.appendChild(b);
  }
}
function buildShop() {
  $('shop-coins').textContent = save.coins;
  const list = $('skin-list');
  list.innerHTML = '';
  for (const skin of SKINS) {
    const owned = save.ownedSkins.includes(skin.id);
    const active = save.skin === skin.id;
    const b = document.createElement('button');
    b.className = 'card';
    b.innerHTML = `<span class="emoji" style="background:${css(skin.shirt)};border-radius:50%;width:48px;height:48px;display:flex;align-items:center;justify-content:center">🦸</span>
      <span class="grow"><div class="title">${skin.name}</div>
      <div class="sub">${active ? 'Equipped ✅' : owned ? 'Tap to equip' : 'Cosmetic skin'}</div></span>
      <span class="badge">${owned ? '' : '🪙 ' + skin.price}</span>`;
    b.onclick = () => {
      if (owned) {
        save.skin = skin.id; persist(); sfx.click(); buildShop();
        toast(`🦸 ${skin.name} equipped!`);
      } else if (save.coins >= skin.price) {
        save.coins -= skin.price;
        save.ownedSkins.push(skin.id);
        save.skin = skin.id;
        persist(); sfx.coin(); checkAchievements(); buildShop();
        toast(`🎉 Unlocked ${skin.name}!`);
      } else {
        sfx.miss();
        toast(`🪙 Need ${skin.price - save.coins} more coins — complete levels!`);
      }
    };
    list.appendChild(b);
  }
}
function buildAchievements() {
  const list = $('achievement-list');
  list.innerHTML = '';
  for (const a of ACHIEVEMENTS) {
    const got = save.achievements.includes(a.id);
    const d = document.createElement('div');
    d.className = 'card' + (got ? '' : ' locked');
    d.innerHTML = `<span class="emoji">${got ? '🏅' : '🔒'}</span>
      <span class="grow"><div class="title">${a.name}</div><div class="sub">${a.desc}</div></span>
      <span class="badge">${got ? '✅' : '+50 🪙'}</span>`;
    list.appendChild(d);
  }
}

// ---------- Wiring ----------
let musicStarted = false;
document.addEventListener('pointerdown', () => {
  if (!musicStarted) { musicStarted = true; startMusic(); }
});
$('btn-play').onclick = () => { sfx.click(); buildWorlds(); show('worlds'); };
$('btn-worlds').onclick = () => { sfx.click(); buildWorlds(); show('worlds'); };
$('btn-menu-settings').onclick = () => openSettings();
$('btn-menu-sound').onclick = e => {
  save.settings.sound = !save.settings.sound;
  audioSettings.sound = save.settings.sound;
  e.currentTarget.textContent = save.settings.sound ? '🔊' : '🔇';
  persist(); sfx.click();
  toast(save.settings.sound ? '🔊 Sound ON' : '🔇 Sound OFF');
};
$('btn-gift').onclick = () => {
  const today = new Date().toDateString();
  if (save.dailyGift === today) { sfx.miss(); return toast('🎁 Daily gift already claimed — come back tomorrow!'); }
  save.dailyGift = today;
  save.coins += 50;
  persist(); sfx.coin(); checkAchievements(); refreshMenu();
  toast('🎁 Daily Gift: +50 🪙');
};
$('btn-leaderboard').onclick = () => {
  sfx.click();
  const rows = [
    ['😄', 'You (Level ' + Math.min(100, save.unlocked) + ')', totalStars() + ' ⭐'],
    ['🪙', 'Coins collected', save.coins],
    ['🏆', 'Player level (XP)', 1 + Math.floor(save.xp / 200)],
    ['🎯', 'Levels completed', Object.keys(save.stars).length + ' / 100'],
    ['🏅', 'Achievements', save.achievements.length + ' / ' + ACHIEVEMENTS.length],
  ];
  $('leaderboard-list').innerHTML = rows.map(r =>
    `<div class="card"><span class="emoji">${r[0]}</span><span class="grow"><div class="title">${r[1]}</div></span><span class="badge">${r[2]}</span></div>`).join('')
    + '<div class="card"><span class="emoji">🌍</span><span class="grow"><div class="sub">Online leaderboard coming in a future update — your progress above is saved on this device.</div></span></div>';
  show('leaderboard');
};
$('btn-daily').onclick = () => { sfx.click(); startLevel(dailyLevel(), true); toast('📅 Daily Challenge: bonus +50 🪙'); };
$('btn-shop').onclick = () => { sfx.click(); buildShop(); show('shop'); };
$('btn-achievements').onclick = () => { sfx.click(); buildAchievements(); show('achievements'); };
function openSettings() {
  sfx.click();
  $('set-sound').checked = save.settings.sound;
  $('set-music').checked = save.settings.music;
  $('set-quality').value = save.settings.quality;
  show('settings');
}
$('btn-fullscreen').onclick = () => {
  sfx.click();
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => toast('Fullscreen not available here'));
};
document.querySelectorAll('[data-back]').forEach(b => {
  b.onclick = () => { sfx.click(); if (b.dataset.back === 'worlds') buildWorlds(); show(b.dataset.back); };
});
$('set-sound').onchange = e => { save.settings.sound = e.target.checked; audioSettings.sound = e.target.checked; persist(); sfx.click(); };
$('set-music').onchange = e => {
  save.settings.music = e.target.checked; audioSettings.music = e.target.checked; persist();
  e.target.checked ? startMusic() : stopMusic();
};
$('set-quality').onchange = e => { save.settings.quality = e.target.value; persist(); resize(); toast('🎨 Graphics: ' + e.target.value); };
$('btn-reset').onclick = () => {
  if (confirm('Reset ALL progress, coins and skins?')) {
    localStorage.removeItem('pee-adventure-save-v1');
    save = loadSave(); persist(); refreshMenu();
    toast('🗑 Progress reset');
    show('menu');
  }
};
$('btn-pause').onclick = () => { paused = true; sfx.click(); show('pause'); };
$('btn-resume').onclick = () => { paused = false; sfx.click(); show(null); };
$('btn-pause-restart').onclick = () => { sfx.click(); startLevel(level, isDaily); };
$('btn-pause-menu').onclick = () => { paused = false; sfx.click(); show('menu'); };
$('btn-next').onclick = () => {
  sfx.click();
  if (isDaily || level.id >= 100) show('menu');
  else startLevel(LEVELS[level.id]);
};
$('btn-victory-replay').onclick = () => { sfx.click(); startLevel(level, isDaily); };
$('btn-victory-menu').onclick = () => { sfx.click(); show('menu'); };
$('btn-retry').onclick = () => { sfx.click(); startLevel(level, isDaily); };
$('btn-gameover-menu').onclick = () => { sfx.click(); show('menu'); };

// Drag anywhere to aim (mouse + touch), release to shoot. No buttons.
let dragStart = null, dragMoved = 0;
canvas.addEventListener('pointerdown', e => {
  if ($('hud').classList.contains('hidden') || shooting || paused) return;
  aiming = true; dragMoved = 0;
  dragStart = { x: e.clientX, y: e.clientY };
  dragAim(e);
});
window.addEventListener('pointermove', e => { if (aiming) dragAim(e); });
window.addEventListener('pointerup', e => {
  if (!aiming) return;
  aiming = false;
  if (dragMoved > 28 && !$('hud').classList.contains('hidden') && !shooting && !paused) {
    shoot(performance.now() / 1000);
  }
  dragStart = null;
});
function dragAim(e) {
  if ($('hud').classList.contains('hidden') || shooting || paused) return;
  const hx = SX(START.x), hy = SY(START.y);
  const dx = e.clientX - hx, dy = hy - e.clientY;
  if (dragStart) dragMoved = Math.max(dragMoved, Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y));
  if (dx < 10) return;
  aimAngle = Math.max(10, Math.min(85, Math.atan2(dy, dx) * 180 / Math.PI));
  aimPower = Math.max(10, Math.min(100, Math.hypot(dx, dy) / 4.5));
  updateHud();
}
// floating angle/power label while aiming
function drawAimLabel() {
  if (!aiming) return;
  const x = SX(START.x) + S(0.4), y = SY(START.y) - S(1.15);
  const label = `${Math.round(aimAngle)}°  💪 ${Math.round(aimPower)}`;
  ctx.font = `900 ${Math.max(15, S(0.42))}px system-ui`;
  const w = ctx.measureText(label).width + S(0.5);
  ctx.fillStyle = 'rgba(30,58,95,0.88)';
  rr(x, y - S(0.42), w, S(0.62), S(0.3)); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + S(0.03));
  // power arc around the nozzle
  ctx.beginPath();
  ctx.arc(SX(START.x), SY(START.y), S(0.55), -Math.PI / 2, -Math.PI / 2 + (aimPower / 100) * Math.PI * 2);
  ctx.strokeStyle = aimPower > 80 ? '#ff4757' : aimPower > 50 ? '#ffd93d' : '#2ed573';
  ctx.lineWidth = S(0.13); ctx.lineCap = 'round'; ctx.stroke();
}

// ---------- Main loop ----------
let lastTs = performance.now();
function animate(ts) {
  requestAnimationFrame(animate);
  const dt = Math.min((ts - lastTs) / 1000, 0.05);
  lastTs = ts;
  const t = ts / 1000;
  computeView();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!paused) {
    moodTime += dt;
    if (targetWobble > 0) targetWobble = Math.max(0, targetWobble - dt * 1.4);
    if (streamAnim) {
      const pts = streamAnim.points;
      const advance = Math.max(2, Math.floor(pts.length / 55));
      for (let k = 0; k < advance && streamAnim.i < pts.length; k++, streamAnim.i++) {
        const p = pts[streamAnim.i];
        const q = pts[Math.min(pts.length - 1, streamAnim.i + 1)];
        spawn(p.x, p.y, (q.x - p.x) * 60, (q.y - p.y) * 60, 0.55, '#4fc3f7', 0.1);
        spawn(p.x + (Math.random() - 0.5) * 0.16, p.y + (Math.random() - 0.5) * 0.16,
          (q.x - p.x) * 55, (q.y - p.y) * 55, 0.5, '#aee6ff', 0.07);
      }
      if (streamAnim.i >= pts.length) {
        const { result, target } = streamAnim;
        streamAnim = null;
        finishShot(result, target);
      }
    }
    updateParticles(dt);
  }
  drawBackground(t);
  drawObstacles(t);
  drawTarget(t);
  if (!$('hud').classList.contains('hidden') && !shooting && !paused) drawTrajectory(t);
  drawHero(t);
  drawParticles();
  drawAimLabel();
}

// ---------- Init ----------
resize();
computeView();
requestAnimationFrame(animate);
let loadPct = 0;
const loadInt = setInterval(() => {
  loadPct = Math.min(100, loadPct + 20 + Math.random() * 15);
  $('loading-fill').style.width = loadPct + '%';
  if (loadPct >= 100) {
    clearInterval(loadInt);
    $('loading-text').textContent = 'Ready!';
    const lvParam = parseInt(new URLSearchParams(location.search).get('level'), 10);
    if (lvParam >= 1 && lvParam <= 100) startLevel(LEVELS[lvParam - 1]);
    else setTimeout(() => show('menu'), 350);
  }
}, 160);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* PWA is optional */ });
}
