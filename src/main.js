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
}
window.addEventListener('resize', resize);

// world units -> screen px. Ground at y=0, hero near x=0, target at level.target.x
let view = { scale: 40, ox: 60, groundY: 500 };
function computeView() {
  const needW = level.target.x + 5.5;
  const scaleX = W / needW;
  const scaleY = H / 11;
  view.scale = Math.min(scaleX, scaleY);
  view.ox = W * 0.06;
  view.groundY = H * 0.84;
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

// ---------- Background per world ----------
const SKIES = [
  ['#6ec6ff', '#cdeffd'], ['#ffb7e3', '#ffe6f6'], ['#7fe0b2', '#dcffe9'],
  ['#10102e', '#2b2b5e'], ['#4a1e7a', '#9b59d0'],
];
function drawBackground(t) {
  const w = level.world - 1;
  const [top, bottom] = SKIES[w];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rand = levelRand();

  if (w === 3 || w === 4) { // stars
    for (let i = 0; i < 90; i++) {
      const x = rand() * W, y = rand() * H * 0.7;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
      circle(x, y, 1.6, '#ffffff');
    }
    ctx.globalAlpha = 1;
  }
  if (w !== 3) { // sun with rays
    const sx = W * 0.86, sy = H * 0.16;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 0.15);
    ctx.fillStyle = 'rgba(255,217,61,0.5)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(0, -S(0.35)); ctx.lineTo(S(0.18), -S(1.15)); ctx.lineTo(-S(0.18), -S(1.15)); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    circle(sx, sy, S(0.62), '#ffd93d');
    circle(sx - S(0.2), sy - S(0.08), S(0.07), '#8b5a2b');
    circle(sx + S(0.2), sy - S(0.08), S(0.07), '#8b5a2b');
    ctx.beginPath(); ctx.arc(sx, sy + S(0.08), S(0.28), 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = S(0.06); ctx.stroke();
  } else { // planet + moon
    circle(W * 0.84, H * 0.2, S(0.9), '#ff8c42');
    ctx.beginPath(); ctx.ellipse(W * 0.84, H * 0.2, S(1.5), S(0.35), -0.35, 0, Math.PI * 2);
    ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = S(0.14); ctx.stroke();
    circle(W * 0.14, H * 0.14, S(0.5), '#f5f6fa');
    circle(W * 0.14 + S(0.18), H * 0.14 - S(0.1), S(0.42), SKIES[3][0]);
  }
  // clouds
  if (w !== 3) {
    for (let i = 0; i < 6; i++) {
      const cx = ((rand() * (W + 300) + t * (6 + i * 2)) % (W + 300)) - 150;
      const cy = H * (0.08 + rand() * 0.22);
      ctx.globalAlpha = 0.92;
      ellipse(cx, cy, S(0.85), S(0.42), '#ffffff');
      ellipse(cx + S(0.6), cy + S(0.1), S(0.6), S(0.34), '#ffffff');
      ellipse(cx - S(0.6), cy + S(0.12), S(0.55), S(0.3), '#ffffff');
      ctx.globalAlpha = 1;
    }
  }
  // far hills / silhouettes
  const hillColors = ['#8fd694', '#ff9fd6', '#1e7a4c', '#23234d', '#6c3483'];
  ctx.fillStyle = hillColors[w];
  ctx.beginPath(); ctx.moveTo(0, view.groundY);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, view.groundY - S(1.1) - Math.sin(x * 0.008 + level.id) * S(0.7));
  }
  ctx.lineTo(W, view.groundY); ctx.closePath(); ctx.fill();

  // decorations row
  for (let i = 0; i < 12; i++) {
    const x = SX(-2 + rand() * (level.target.x + 6));
    const gy = view.groundY;
    if (w === 0) { // tree
      ctx.fillStyle = '#8b5a2b'; rr(x - S(0.09), gy - S(1.0), S(0.18), S(1.0), S(0.06)); ctx.fill();
      circle(x, gy - S(1.55), S(0.62), '#2ecc71');
      circle(x - S(0.45), gy - S(1.15), S(0.42), '#27ae60');
      circle(x + S(0.45), gy - S(1.15), S(0.42), '#27ae60');
      circle(x + S(0.2), gy - S(1.5), S(0.09), '#ff4757');
      circle(x - S(0.3), gy - S(1.8), S(0.09), '#ff4757');
    } else if (w === 1) { // candy lollipop
      ctx.fillStyle = '#ffffff'; rr(x - S(0.05), gy - S(1.5), S(0.1), S(1.5), S(0.04)); ctx.fill();
      const cols = ['#ff6bce', '#7df9ff', '#ffd93d'];
      circle(x, gy - S(1.85), S(0.5), cols[i % 3]);
      circle(x, gy - S(1.85), S(0.32), '#ffffff');
      circle(x, gy - S(1.85), S(0.16), cols[i % 3]);
    } else if (w === 2) { // jungle palm
      ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = S(0.16); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.quadraticCurveTo(x + S(0.25), gy - S(1.2), x + S(0.55), gy - S(2.0)); ctx.stroke();
      ctx.strokeStyle = '#1e9e57'; ctx.lineWidth = S(0.13);
      for (let k = 0; k < 5; k++) {
        const a = Math.PI * (0.05 + k * 0.22);
        ctx.beginPath(); ctx.moveTo(x + S(0.55), gy - S(2.0));
        ctx.quadraticCurveTo(x + S(0.55) + Math.cos(a) * S(0.9), gy - S(2.0) - Math.sin(a) * S(0.8),
          x + S(0.55) + Math.cos(a) * S(1.35), gy - S(2.0) - Math.sin(a) * S(0.55) + S(0.35));
        ctx.stroke();
      }
    } else if (w === 3) { // space rocks / antenna
      ctx.fillStyle = '#4a4a7a';
      ctx.beginPath(); ctx.moveTo(x - S(0.5), gy); ctx.lineTo(x - S(0.15), gy - S(0.8));
      ctx.lineTo(x + S(0.35), gy - S(0.55)); ctx.lineTo(x + S(0.55), gy); ctx.closePath(); ctx.fill();
      circle(x + S(0.1), gy - S(0.35), S(0.09), '#7df9ff');
    } else { // dimension crystal
      const cols = ['#ffe74c', '#7df9ff', '#ff6bce'];
      const bob = Math.sin(t * 2 + i * 1.7) * S(0.12);
      ctx.fillStyle = cols[i % 3];
      ctx.beginPath();
      ctx.moveTo(x, gy - S(1.5) + bob); ctx.lineTo(x + S(0.34), gy - S(0.75) + bob);
      ctx.lineTo(x, gy - S(0.15) + bob); ctx.lineTo(x - S(0.34), gy - S(0.75) + bob);
      ctx.closePath(); ctx.fill();
    }
  }
  if (w === 0) { // floating islands + fence (reference menu look)
    for (const [fx, fy, fs] of [[0.1, 0.42, 1], [0.88, 0.36, 1.25]]) {
      const ix = W * fx, iy = H * fy + Math.sin(t * 1.3 + fx * 9) * S(0.12);
      ctx.fillStyle = '#a67c52';
      ctx.beginPath();
      ctx.moveTo(ix - S(0.95 * fs), iy); ctx.lineTo(ix + S(0.95 * fs), iy);
      ctx.lineTo(ix + S(0.25 * fs), iy + S(0.95 * fs)); ctx.lineTo(ix - S(0.3 * fs), iy + S(0.8 * fs));
      ctx.closePath(); ctx.fill();
      ellipse(ix, iy, S(1.0 * fs), S(0.3 * fs), '#58b368');
      circle(ix - S(0.4 * fs), iy - S(0.42 * fs), S(0.34 * fs), '#2ecc71');
      ctx.fillStyle = '#8b5a2b';
      rr(ix - S(0.46 * fs), iy - S(0.42 * fs), S(0.12 * fs), S(0.42 * fs), S(0.04)); ctx.fill();
    }
  }
  // ground
  const ground = WORLDS[w].ground;
  ctx.fillStyle = css(ground);
  ctx.fillRect(0, view.groundY, W, H - view.groundY);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, view.groundY, W, S(0.09));
  if (w === 0) { // wooden fence along the backyard
    ctx.fillStyle = '#c98d54';
    for (let x = S(0.4); x < W; x += S(0.85)) {
      rr(x, view.groundY - S(0.72), S(0.3), S(0.95), S(0.08)); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, view.groundY - S(0.72)); ctx.lineTo(x + S(0.15), view.groundY - S(0.92));
      ctx.lineTo(x + S(0.3), view.groundY - S(0.72)); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#b57a42';
    ctx.fillRect(0, view.groundY - S(0.55), W, S(0.13));
    ctx.fillRect(0, view.groundY - S(0.18), W, S(0.13));
  }
  // ground speckles / flowers
  for (let i = 0; i < 40; i++) {
    const x = rand() * W, y = view.groundY + S(0.25) + rand() * (H - view.groundY - S(0.4));
    circle(x, y, S(0.05), w === 3 ? '#7df9ff' : ['#ffffff', '#ffd93d', '#ff9fb0'][i % 3]);
  }
}

// ---------- 2D cartoon hero ----------
// Fully clothed. Front hand holds a cartoon water-hose nozzle at waist
// height over his clothes; the stream comes from the nozzle.
const START = { x: 1.9, y: 1.75 };
function drawHero(t) {
  const skin = currentSkin();
  const bob = heroMood === 'idle' ? Math.sin(t * 2.4) * 0.05 : 0;
  const jump = heroMood === 'victory' ? Math.abs(Math.sin(moodTime * 6)) * 0.55 : 0;
  const feetX = SX(0.75), feetY = SY(bob + jump);
  const u = view.scale; // 1 world unit in px; hero ~3.3 units tall
  // shadow
  ellipse(feetX, SY(0) + S(0.06), S(0.85) * (1 - jump * 0.4), S(0.14), 'rgba(0,0,0,0.22)');
  ctx.save();
  ctx.translate(feetX, feetY);
  if (heroMood === 'fail') ctx.rotate(Math.sin(moodTime * 2) * 0.05);
  const P = v => v * u;
  // back arm (natural position)
  ctx.strokeStyle = '#ffcf9e'; ctx.lineWidth = P(0.26); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(P(-0.42), P(-2.15));
  if (heroMood === 'victory') ctx.lineTo(P(-0.95), P(-3.0));
  else ctx.lineTo(P(-0.72), P(-1.45));
  ctx.stroke();
  ctx.strokeStyle = css(skin.shirt); ctx.lineWidth = P(0.34);
  ctx.beginPath(); ctx.moveTo(P(-0.42), P(-2.15)); ctx.lineTo(P(-0.58), P(-1.82)); ctx.stroke();
  // legs (shorts/trousers) + shoes
  ctx.fillStyle = css(skin.pants);
  rr(P(-0.48), P(-1.28), P(0.4), P(0.95), P(0.14)); ctx.fill();
  rr(P(0.1), P(-1.28), P(0.4), P(0.95), P(0.14)); ctx.fill();
  ctx.fillStyle = '#ffcf9e';
  rr(P(-0.44), P(-0.48), P(0.32), P(0.34), P(0.1)); ctx.fill();
  rr(P(0.14), P(-0.48), P(0.32), P(0.34), P(0.1)); ctx.fill();
  ctx.fillStyle = '#ffffff';
  rr(P(-0.56), P(-0.22), P(0.58), P(0.22), P(0.1)); ctx.fill();
  rr(P(0.06), P(-0.22), P(0.58), P(0.22), P(0.1)); ctx.fill();
  ctx.fillStyle = css(skin.cap);
  rr(P(-0.56), P(-0.1), P(0.58), P(0.1), P(0.05)); ctx.fill();
  rr(P(0.06), P(-0.1), P(0.58), P(0.1), P(0.05)); ctx.fill();
  // torso (colourful T-shirt)
  ctx.fillStyle = css(skin.shirt);
  rr(P(-0.58), P(-2.42), P(1.16), P(1.3), P(0.34)); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  circle(0, P(-1.95), P(0.24), 'rgba(255,255,255,0.9)');
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.moveTo(0, P(-2.14)); ctx.quadraticCurveTo(P(0.17), P(-1.9), P(0.13), P(-1.82));
  ctx.arc(0, P(-1.82), P(0.13), 0, Math.PI); ctx.quadraticCurveTo(P(-0.17), P(-1.9), 0, P(-2.14));
  ctx.fill();
  // water tank on back + hose to the nozzle
  ctx.fillStyle = '#7df9ff';
  rr(P(-0.95), P(-2.35), P(0.42), P(0.95), P(0.18)); ctx.fill();
  circle(P(-0.74), P(-2.48), P(0.13), '#ffd93d');
  // head
  const headY = P(-2.95) + (heroMood === 'fail' ? P(0.14) : 0);
  circle(0, headY, P(0.58), '#ffcf9e');
  circle(P(-0.58), headY, P(0.14), '#ffcf9e'); // ears
  circle(P(0.58), headY, P(0.14), '#ffcf9e');
  // funny hair
  ctx.fillStyle = '#5b3a1e';
  ctx.beginPath(); ctx.arc(0, headY - P(0.1), P(0.59), Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(P(i * 0.22 - 0.11), headY - P(0.52));
    ctx.lineTo(P(i * 0.22 + (i === 0 ? 0.05 : i * 0.05)), headY - P(0.88));
    ctx.lineTo(P(i * 0.22 + 0.13), headY - P(0.5));
    ctx.closePath(); ctx.fill();
  }
  // cap brim
  ctx.fillStyle = css(skin.cap);
  rr(P(0.18), headY - P(0.52), P(0.62), P(0.13), P(0.06)); ctx.fill();
  // big expressive eyes (blink)
  const blink = (t % 3.4) > 3.28 && heroMood === 'idle';
  const menuOpen = !$('screen-menu').classList.contains('hidden');
  for (const ex of [-0.22, 0.24]) {
    if (blink || (menuOpen && ex > 0)) {
      ctx.strokeStyle = '#222'; ctx.lineWidth = P(0.05);
      ctx.beginPath(); ctx.moveTo(P(ex - 0.11), headY); ctx.lineTo(P(ex + 0.11), headY); ctx.stroke();
    } else {
      ellipse(P(ex), headY, P(0.14), P(0.18), '#ffffff');
      circle(P(ex + 0.04), headY + P(0.02), P(0.085), '#222222');
      circle(P(ex + 0.07), headY - P(0.03), P(0.03), '#ffffff');
    }
  }
  // brows, nose, cheeks, mouth
  ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = P(0.055); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(P(-0.36), headY - P(0.28)); ctx.lineTo(P(-0.1), headY - P(0.33)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(P(0.12), headY - P(0.33)); ctx.lineTo(P(0.38), headY - P(0.28)); ctx.stroke();
  circle(P(0.02), headY + P(0.16), P(0.09), '#ffb27d');
  ctx.globalAlpha = 0.75;
  circle(P(-0.4), headY + P(0.22), P(0.13), '#ff9fb0');
  circle(P(0.44), headY + P(0.22), P(0.13), '#ff9fb0');
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#8b4513'; ctx.lineWidth = P(0.06);
  ctx.beginPath();
  if (heroMood === 'victory') ctx.arc(P(0.02), headY + P(0.3), P(0.22), 0.1 * Math.PI, 0.9 * Math.PI);
  else if (heroMood === 'fail') ctx.arc(P(0.02), headY + P(0.52), P(0.18), 1.15 * Math.PI, 1.85 * Math.PI);
  else ctx.arc(P(0.02), headY + P(0.26), P(0.19), 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // front arm + hose nozzle, aimed (drawn in world space so the nozzle
  // tip is exactly the physics start point)
  const ang = angle() * Math.PI / 180;
  const shoulder = { x: SX(1.05), y: SY(2.15 + bob + jump) };
  const hand = { x: SX(START.x - 0.42), y: SY(START.y + bob + jump) };
  const tip = { x: SX(START.x), y: SY(START.y + bob + jump) };
  // hose from tank to hand
  ctx.strokeStyle = '#2e86ff'; ctx.lineWidth = S(0.09); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SX(0.05), SY(2.2 + bob + jump));
  ctx.quadraticCurveTo(SX(0.55), SY(1.25 + bob + jump), hand.x, hand.y);
  ctx.stroke();
  // arm: shoulder -> elbow -> hand (hand at waist front, over clothes)
  const elbow = { x: SX(1.18), y: SY(1.62 + bob + jump) };
  ctx.strokeStyle = css(skin.shirt); ctx.lineWidth = S(0.3);
  ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.stroke();
  ctx.strokeStyle = '#ffcf9e'; ctx.lineWidth = S(0.24);
  ctx.beginPath(); ctx.moveTo(elbow.x, elbow.y); ctx.lineTo(hand.x, hand.y); ctx.stroke();
  circle(hand.x, hand.y, S(0.17), '#ffcf9e');
  // nozzle (rotates with aim)
  ctx.save(); ctx.translate(hand.x, hand.y); ctx.rotate(-ang);
  ctx.fillStyle = '#ff8c42';
  rr(S(-0.05), S(-0.17), S(0.42), S(0.34), S(0.1)); ctx.fill();
  ctx.fillStyle = '#ffd93d';
  ctx.beginPath();
  ctx.moveTo(S(0.37), S(-0.13)); ctx.lineTo(S(0.62), S(-0.06));
  ctx.lineTo(S(0.62), S(0.06)); ctx.lineTo(S(0.37), S(0.13)); ctx.closePath(); ctx.fill();
  ctx.restore();
  return tip;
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
let level = LEVELS[0];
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
  for (let i = 0; i < 14; i++) { // bubbles float up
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
    circle(SX(p.x), SY(p.y), S(0.1), r.hit === 'target' ? '#2ed573' : '#ffffff');
  }
  ctx.globalAlpha = 1;
}

// ---------- Level flow ----------
function startLevel(lv, daily = false) {
  level = lv; isDaily = daily;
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
    setTimeout(() => show('menu'), 350);
  }
}, 160);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* PWA is optional */ });
}
