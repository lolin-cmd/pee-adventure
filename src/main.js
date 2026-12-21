import * as THREE from 'three';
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
const SCREENS = ['splash', 'menu', 'worlds', 'levels', 'shop', 'achievements', 'settings', 'pause', 'victory', 'gameover'];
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

// ---------- Three.js scene ----------
const canvas = $('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);

const hemi = new THREE.HemisphereLight(0xffffff, 0x446644, 0.95);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(6, 14, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -16; sun.shadow.camera.right = 24;
sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -4;
scene.add(sun);

function applyQuality() {
  const q = save.settings.quality;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1));
  renderer.shadowMap.enabled = q !== 'low';
  sun.castShadow = q !== 'low';
  resize();
}
function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  frameCamera();
}
window.addEventListener('resize', resize);

const mat = (color, rough = 0.7) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 });
function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function ball(r, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat(color, 0.5));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
function cyl(rt, rb, h, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 20), mat(color, 0.55));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------- Cartoon hero (fully clothed, water blaster) ----------
let hero, heroArm, heroHead, nozzleTip;
function buildHero(skin) {
  const g = new THREE.Group();
  // legs + shoes
  g.add(box(0.34, 0.8, 0.38, skin.pants, -0.22, 0.55, 0));
  g.add(box(0.34, 0.8, 0.38, skin.pants, 0.22, 0.55, 0));
  g.add(box(0.4, 0.2, 0.62, 0xffffff, -0.22, 0.1, 0.08));
  g.add(box(0.4, 0.2, 0.62, 0xffffff, 0.22, 0.1, 0.08));
  // torso (shirt)
  const torso = cyl(0.46, 0.54, 1.0, skin.shirt, 0, 1.45, 0);
  g.add(torso);
  // water tank on the back
  const tank = cyl(0.34, 0.34, 0.95, 0x7df9ff, -0.55, 1.55, 0);
  tank.rotation.z = 0.15;
  g.add(tank);
  g.add(ball(0.16, 0xffd93d, -0.62, 2.1, 0));
  // head
  heroHead = new THREE.Group();
  heroHead.position.set(0, 2.35, 0);
  heroHead.add(ball(0.52, 0xffcf9e, 0, 0, 0));
  heroHead.add(ball(0.09, 0x222222, 0.2, 0.08, 0.46));   // eyes
  heroHead.add(ball(0.09, 0x222222, -0.2, 0.08, 0.46));
  heroHead.add(ball(0.11, 0xffb27d, 0, -0.06, 0.5));    // nose
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 16, Math.PI), mat(0x8b4513));
  smile.position.set(0, -0.18, 0.46); smile.rotation.z = Math.PI;
  heroHead.add(smile);
  heroHead.add(ball(0.13, 0xff9fb0, 0.36, -0.12, 0.4)); // cheeks
  heroHead.add(ball(0.13, 0xff9fb0, -0.36, -0.12, 0.4));
  // cap
  const capTop = ball(0.55, skin.cap, 0, 0.16, 0);
  capTop.scale.y = 0.62;
  heroHead.add(capTop);
  heroHead.add(box(0.62, 0.08, 0.5, skin.cap, 0, 0.28, 0.62));
  g.add(heroHead);
  // aiming arm + blaster (rotates with angle)
  heroArm = new THREE.Group();
  heroArm.position.set(0.35, 1.75, 0.25);
  const arm = cyl(0.14, 0.14, 0.85, 0xffcf9e, 0.42, 0, 0);
  arm.rotation.z = Math.PI / 2;
  heroArm.add(arm);
  heroArm.add(box(0.55, 0.34, 0.3, 0xff8c42, 0.95, 0, 0));       // blaster body
  const nozzle = cyl(0.07, 0.13, 0.45, 0xffd93d, 1.4, 0, 0);
  nozzle.rotation.z = -Math.PI / 2;
  heroArm.add(nozzle);
  nozzleTip = new THREE.Object3D();
  nozzleTip.position.set(1.65, 0, 0);
  heroArm.add(nozzleTip);
  g.add(heroArm);
  // other arm
  const arm2 = cyl(0.14, 0.14, 0.8, skin.shirt, -0.55, 1.45, 0);
  arm2.rotation.z = 0.5;
  g.add(arm2);
  g.position.set(0, 0, 0);
  return g;
}
function currentSkin() { return SKINS.find(s => s.id === save.skin) || SKINS[0]; }
function refreshHero() {
  if (hero) scene.remove(hero);
  hero = buildHero(currentSkin());
  scene.add(hero);
}

// ---------- Level scenery ----------
let levelGroup = null;
let targetGroup = null;
let obstacleMeshes = [];
let decorations = [];

function buildTarget(type, accent) {
  const g = new THREE.Group();
  if (type === 'toilet') {
    g.add(box(1.1, 1.15, 0.55, 0xffffff, -0.35, 0.35, -0.15)); // tank
    const bowl = cyl(0.62, 0.38, 0.75, 0xffffff, 0.25, -0.35, 0);
    g.add(bowl);
    const water = cyl(0.52, 0.52, 0.08, 0x4fc3f7, 0.25, 0.05, 0);
    g.add(water);
    g.add(box(0.55, 0.5, 0.55, 0xe8eef4, 0.2, -0.95, 0));
  } else if (type === 'bucket') {
    g.add(cyl(0.68, 0.5, 1.1, 0xff6b6b, 0, -0.2, 0));
    g.add(cyl(0.6, 0.6, 0.08, 0x4fc3f7, 0, 0.32, 0));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 20, Math.PI), mat(0x95a5a6));
    handle.position.y = 0.35; g.add(handle);
  } else if (type === 'flower') {
    g.add(cyl(0.07, 0.09, 1.6, 0x27ae60, 0, -0.9, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(ball(0.34, 0xff6bce, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0));
    }
    g.add(ball(0.36, 0xffd93d, 0, 0, 0.1));
  } else if (type === 'balloon') {
    const b = ball(0.72, 0xff4757, 0, 0.15, 0); b.scale.y = 1.15; g.add(b);
    g.add(cyl(0.02, 0.02, 1.1, 0xffffff, 0, -0.95, 0));
  } else { // star
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.85 : 0.38;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y);
    }
    shape.closePath();
    const star = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06 }),
      mat(0xffd93d, 0.35));
    star.castShadow = true;
    g.add(star);
  }
  // glowing ring so the target zone is always readable
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 8, 40),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.75 }));
  ring.name = 'target-ring';
  g.add(ring);
  return g;
}

function buildScenery(level) {
  if (levelGroup) scene.remove(levelGroup);
  levelGroup = new THREE.Group();
  obstacleMeshes = [];
  decorations = [];
  const world = WORLDS[level.world - 1];
  scene.background = new THREE.Color(world.sky);
  scene.fog = new THREE.Fog(world.fog, 30, 90);

  const ground = new THREE.Mesh(new THREE.BoxGeometry(70, 0.6, 16), mat(world.ground, 0.95));
  ground.position.set(9, -0.3, 0);
  ground.receiveShadow = true;
  levelGroup.add(ground);

  // deterministic decoration placement
  let seed = level.id * 131 + 7;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 14; i++) {
    const x = -6 + rand() * 34, z = -4.5 - rand() * 4;
    let d;
    if (level.world === 1) { // backyard trees + fence posts
      d = new THREE.Group();
      d.add(cyl(0.16, 0.22, 1.4, 0x8b5a2b, 0, 0.7, 0));
      d.add(ball(0.9 + rand() * 0.5, 0x2ecc71, 0, 2.0, 0));
    } else if (level.world === 2) { // candy lollipops
      d = new THREE.Group();
      d.add(cyl(0.07, 0.07, 2.0, 0xffffff, 0, 1.0, 0));
      const top = cyl(0.65, 0.65, 0.18, [0xff6bce, 0x7df9ff, 0xffd93d][i % 3], 0, 2.3, 0);
      top.rotation.x = Math.PI / 2;
      d.add(top);
    } else if (level.world === 3) { // jungle palms
      d = new THREE.Group();
      const trunk = cyl(0.14, 0.24, 2.6, 0x6d4c2f, 0, 1.3, 0);
      trunk.rotation.z = (rand() - 0.5) * 0.4;
      d.add(trunk);
      for (let k = 0; k < 5; k++) {
        const leaf = box(1.7, 0.08, 0.4, 0x1e9e57, Math.cos(k * 1.26) * 0.8, 2.75, Math.sin(k * 1.26) * 0.8);
        leaf.rotation.y = -k * 1.26; leaf.rotation.z = -0.45;
        d.add(leaf);
      }
    } else if (level.world === 4) { // space: planets + stars
      d = ball(0.5 + rand() * 0.9, [0xff8c42, 0x7df9ff, 0xff6bce, 0xffd93d][i % 4], 0, 3 + rand() * 5, 0);
    } else { // dimension crystals
      d = new THREE.Mesh(new THREE.OctahedronGeometry(0.6 + rand() * 0.7),
        new THREE.MeshStandardMaterial({ color: [0xffe74c, 0x7df9ff, 0xff6bce][i % 3], roughness: 0.2, emissive: 0x331144 }));
      d.position.y = 1 + rand() * 3.5;
      d.castShadow = true;
    }
    d.position.x = x; d.position.z = z;
    if (level.world !== 4 && level.world !== 5) d.position.y = 0;
    decorations.push(d);
    levelGroup.add(d);
  }
  // clouds (not in space)
  if (level.world !== 4) {
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Group();
      c.add(ball(0.8, 0xffffff, 0, 0, 0));
      c.add(ball(0.6, 0xffffff, 0.8, -0.1, 0));
      c.add(ball(0.55, 0xffffff, -0.8, -0.12, 0));
      c.children.forEach(m => { m.material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 }); m.castShadow = false; });
      c.position.set(-6 + rand() * 34, 7.5 + rand() * 3, -9 - rand() * 4);
      decorations.push(c);
      levelGroup.add(c);
    }
  }

  // obstacles
  const obsColors = [0xb5651d, 0xff6bce, 0x8b5a2b, 0x95a5a6, 0x5b2a86];
  for (const o of level.obstacles) {
    const m = box(o.w, o.h, 1.1, obsColors[level.world - 1], o.x, o.y, 0);
    const stripe = box(o.w + 0.04, 0.22, 1.14, world.accent, o.x, o.y + o.h / 2 - 0.11, 0);
    const holder = new THREE.Group();
    holder.add(m); holder.add(stripe);
    holder.userData.baseY = 0;
    obstacleMeshes.push(holder);
    levelGroup.add(holder);
  }

  // target on a pedestal when raised
  targetGroup = buildTarget(level.target.type, world.accent);
  targetGroup.position.set(level.target.x, level.target.y, 0);
  const ring = targetGroup.getObjectByName('target-ring');
  if (ring) ring.scale.setScalar(level.target.r);
  levelGroup.add(targetGroup);
  if (level.target.y > 1.6) {
    const post = cyl(0.16, 0.22, level.target.y, 0x95a5a6, level.target.x, level.target.y / 2 - 0.4, -0.3);
    levelGroup.add(post);
  }
  scene.add(levelGroup);
}

// ---------- Game state ----------
let level = LEVELS[0];
let isDaily = false;
let shotsLeft = 3;
let fill = 0;
let shooting = false;
let paused = false;
let heroMood = 'idle'; // idle | victory | fail
let moodTime = 0;
const START = { x: 1.9, y: 1.75 };

function angle() { return parseFloat($('angle').value); }
function power() { return parseFloat($('power').value); }

function frameCamera() {
  const dist = level.target.x;
  const cx = dist / 2 + 0.5;
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const needW = dist + 7;
  const zForWidth = needW / (2 * Math.tan(THREE.MathUtils.degToRad(25)) * aspect);
  camera.position.set(cx, 3.4, Math.max(11, zForWidth));
  camera.lookAt(cx, 2.6, 0);
}

// current (possibly moving) obstacle/target positions
function liveObstacles(t) {
  return level.obstacles.map((o, i) => ({
    ...o,
    y: o.moving ? o.y + Math.sin(t * 1.6 + i) * 0.55 : o.y,
  }));
}
function liveTarget(t) {
  return {
    ...level.target,
    y: level.movingTarget ? level.target.y + Math.sin(t * 1.4) * 0.6 : level.target.y,
  };
}

// trajectory preview dots
const TRAJ_MAX = 90;
const trajGeo = new THREE.BufferGeometry();
trajGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAJ_MAX * 3), 3));
const trajDots = new THREE.Points(trajGeo, new THREE.PointsMaterial({
  color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false,
}));
scene.add(trajDots);

function updateTrajectory(t) {
  if (shooting || paused || !$('hud').classList.contains('hidden') === false) { /* still update in game */ }
  const r = simulate({
    x0: START.x, y0: START.y, angleDeg: angle(), power: power(),
    wind: level.wind, obstacles: liveObstacles(t), target: liveTarget(t),
  });
  const pos = trajGeo.attributes.position.array;
  const step = Math.max(1, Math.floor(r.points.length / TRAJ_MAX));
  let n = 0;
  for (let i = 0; i < r.points.length && n < TRAJ_MAX; i += step) {
    pos[n * 3] = r.points[i].x; pos[n * 3 + 1] = r.points[i].y; pos[n * 3 + 2] = 0.25;
    n++;
  }
  trajGeo.setDrawRange(0, n);
  trajGeo.attributes.position.needsUpdate = true;
  trajDots.material.color.set(r.hit === 'target' ? 0x2ed573 : 0xffffff);
  return r;
}

// ---------- Particles (stream + splash), pooled ----------
const MAX_P = 900;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(MAX_P * 3);
const pVel = new Float32Array(MAX_P * 3);
const pLife = new Float32Array(MAX_P);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
  color: 0x4fc3f7, size: 0.3, transparent: true, opacity: 0.95, depthWrite: false,
}));
particles.frustumCulled = false;
scene.add(particles);
let pCursor = 0;
function spawnParticle(x, y, vx, vy, life = 1.1) {
  const i = pCursor; pCursor = (pCursor + 1) % MAX_P;
  pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = 0.25;
  pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
  pLife[i] = life;
}
function splash(x, y, count = 90, color = 0x4fc3f7) {
  particles.material.color.set(color);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1.5 + Math.random() * 4.5;
    spawnParticle(x, y, Math.cos(a) * sp, Math.abs(Math.sin(a)) * sp + 2, 0.7 + Math.random() * 0.6);
  }
}
function updateParticles(dt) {
  for (let i = 0; i < MAX_P; i++) {
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = -50; continue; }
    pLife[i] -= dt;
    pVel[i * 3 + 1] -= 14 * dt;
    pPos[i * 3] += pVel[i * 3] * dt;
    pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
    pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    if (pPos[i * 3 + 1] < 0.05) { pPos[i * 3 + 1] = 0.05; pVel[i * 3 + 1] *= -0.35; }
  }
  pGeo.attributes.position.needsUpdate = true;
}

// ---------- Level flow ----------
function startLevel(lv, daily = false) {
  level = lv; isDaily = daily;
  shotsLeft = lv.shots; fill = 0; shooting = false; paused = false;
  heroMood = 'idle';
  buildScenery(lv);
  refreshHero();
  $('hud-level').textContent = daily ? `📅 Daily — ${lv.name}` : `Level ${lv.id} • ${lv.worldName}`;
  $('hud-wind').classList.toggle('hidden', !lv.wind);
  if (lv.wind) $('wind-val').textContent = `${lv.wind > 0 ? '➡' : '⬅'} ${Math.abs(lv.wind).toFixed(1)}`;
  const tut = $('tutorial');
  tut.classList.toggle('hidden', !lv.tutorial);
  if (lv.tutorial) tut.textContent = '💡 ' + lv.tutorial;
  updateHud();
  frameCamera();
  show(null);
  $('btn-shoot').disabled = false;
}
function updateHud() {
  $('hud-shots').textContent = '💧'.repeat(Math.max(0, shotsLeft)) || '—';
  $('fill-bar').style.height = Math.min(100, fill) + '%';
  $('fill-text').textContent = Math.round(Math.min(100, fill)) + '%';
  $('angle-val').textContent = Math.round(angle()) + '°';
  $('power-val').textContent = Math.round(power());
}

let streamAnim = null;
function shoot(t) {
  if (shooting || paused || shotsLeft <= 0) return;
  shooting = true;
  shotsLeft--;
  updateHud();
  $('btn-shoot').disabled = true;
  sfx.shoot();
  const target = liveTarget(t);
  const result = simulate({
    x0: START.x, y0: START.y, angleDeg: angle(), power: power(),
    wind: level.wind, obstacles: liveObstacles(t), target,
  });
  // stream head travels along the simulated path, spraying droplets
  streamAnim = { points: result.points, i: 0, result, target, sprayed: 0 };
}

function finishShot(result, target) {
  shooting = false;
  $('btn-shoot').disabled = false;
  if (result.hit === 'target') {
    const d = Math.hypot(result.end.x - target.x, result.end.y - target.y);
    const gained = d < target.r * 0.55 ? 100 : 60;
    fill = Math.min(100, fill + gained);
    splash(result.end.x, result.end.y, 130);
    sfx.splash();
    toast(gained >= 100 ? '🎯 Direct hit!' : '💦 Splash! Almost full…');
  } else {
    splash(result.end.x, Math.max(0.3, result.end.y), 70);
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
  splash(level.target.x, level.target.y + 1, 160, 0xffd93d);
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
  setTimeout(() => show('victory'), 900);
}
function gameOver() {
  heroMood = 'fail'; moodTime = 0;
  sfx.fail();
  $('gameover-text').textContent = `You filled ${Math.round(fill)}% — the target needs 100%!`;
  setTimeout(() => show('gameover'), 800);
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
    const shirtCss = '#' + skin.shirt.toString(16).padStart(6, '0');
    b.innerHTML = `<span class="emoji" style="background:${shirtCss};border-radius:50%;width:48px;height:48px;display:flex;align-items:center;justify-content:center">🦸</span>
      <span class="grow"><div class="title">${skin.name}</div>
      <div class="sub">${active ? 'Equipped ✅' : owned ? 'Tap to equip' : 'Cosmetic skin'}</div></span>
      <span class="badge">${owned ? '' : '🪙 ' + skin.price}</span>`;
    b.onclick = () => {
      if (owned) {
        save.skin = skin.id; persist(); refreshHero(); sfx.click(); buildShop();
        toast(`🦸 ${skin.name} equipped!`);
      } else if (save.coins >= skin.price) {
        save.coins -= skin.price;
        save.ownedSkins.push(skin.id);
        save.skin = skin.id;
        persist(); refreshHero(); sfx.coin(); checkAchievements(); buildShop();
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
}, { once: false });

$('btn-play').onclick = () => { sfx.click(); buildWorlds(); show('worlds'); };
$('btn-daily').onclick = () => { sfx.click(); startLevel(dailyLevel(), true); toast('📅 Daily Challenge: bonus +50 🪙'); };
$('btn-shop').onclick = () => { sfx.click(); buildShop(); show('shop'); };
$('btn-achievements').onclick = () => { sfx.click(); buildAchievements(); show('achievements'); };
$('btn-settings').onclick = () => {
  sfx.click();
  $('set-sound').checked = save.settings.sound;
  $('set-music').checked = save.settings.music;
  $('set-quality').value = save.settings.quality;
  show('settings');
};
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
$('set-quality').onchange = e => { save.settings.quality = e.target.value; persist(); applyQuality(); toast('🎨 Graphics: ' + e.target.value); };
$('btn-reset').onclick = () => {
  if (confirm('Reset ALL progress, coins and skins?')) {
    localStorage.removeItem('pee-adventure-save-v1');
    save = loadSave(); persist(); refreshHero(); refreshMenu();
    toast('🗑 Progress reset');
    show('menu');
  }
};

$('angle').addEventListener('input', updateHud);
$('power').addEventListener('input', updateHud);
$('btn-shoot').onclick = () => shoot(performance.now() / 1000);
$('btn-restart').onclick = () => { sfx.click(); startLevel(level, isDaily); };
$('btn-hint').onclick = () => {
  const t = performance.now() / 1000;
  const sol = findSolution({ ...level, obstacles: liveObstacles(t), target: liveTarget(t) }, START.x, START.y);
  if (sol) {
    $('angle').value = sol.angleDeg;
    $('power').value = sol.power;
    updateHud(); sfx.unlock();
    toast(`💡 Try angle ${Math.round(sol.angleDeg)}° and power ${Math.round(sol.power)}`);
  } else toast('💡 No clear shot right now — wait for the obstacle to move!');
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

// drag on the scene to aim (touch + mouse)
let dragging = false;
canvas.addEventListener('pointerdown', e => { dragging = true; dragAim(e); });
window.addEventListener('pointermove', e => { if (dragging) dragAim(e); });
window.addEventListener('pointerup', () => { dragging = false; });
function dragAim(e) {
  if ($('hud').classList.contains('hidden') || shooting || paused) return;
  const heroScreen = new THREE.Vector3(START.x, START.y, 0).project(camera);
  const hx = (heroScreen.x * 0.5 + 0.5) * window.innerWidth;
  const hy = (-heroScreen.y * 0.5 + 0.5) * window.innerHeight;
  const dx = e.clientX - hx, dy = hy - e.clientY;
  if (dx < 10) return;
  const ang = Math.atan2(dy, dx) * 180 / Math.PI;
  $('angle').value = Math.max(10, Math.min(85, ang));
  $('power').value = Math.max(10, Math.min(100, Math.hypot(dx, dy) / 4.5));
  updateHud();
}

// ---------- Main loop ----------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = performance.now() / 1000;
  if (!paused) {
    // hero animation
    if (hero) {
      moodTime += dt;
      if (heroMood === 'victory') {
        hero.position.y = Math.abs(Math.sin(moodTime * 6)) * 0.55;
        hero.rotation.y = Math.sin(moodTime * 6) * 0.5;
      } else if (heroMood === 'fail') {
        hero.position.y = 0;
        hero.rotation.z = Math.sin(moodTime * 2) * 0.06;
        if (heroHead) heroHead.rotation.x = 0.45;
      } else {
        hero.position.y = Math.sin(t * 2.2) * 0.05;
        hero.rotation.y = 0; hero.rotation.z = 0;
        if (heroHead) heroHead.rotation.x = 0;
      }
      if (heroArm) heroArm.rotation.z = THREE.MathUtils.degToRad(angle());
    }
    // moving obstacles / target
    level.obstacles.forEach((o, i) => {
      if (o.moving && obstacleMeshes[i]) obstacleMeshes[i].position.y = Math.sin(t * 1.6 + i) * 0.55;
    });
    if (targetGroup) {
      const lt = liveTarget(t);
      targetGroup.position.y = lt.y;
      const ring = targetGroup.getObjectByName('target-ring');
      if (ring) { ring.rotation.z = t * 1.5; ring.material.opacity = 0.55 + Math.sin(t * 4) * 0.3; }
    }
    decorations.forEach((d, i) => { if (level.world >= 4) d.rotation.y = t * 0.4 + i; });
    // stream animation
    if (streamAnim) {
      const pts = streamAnim.points;
      const advance = Math.max(2, Math.floor(pts.length / 55));
      for (let k = 0; k < advance && streamAnim.i < pts.length; k++, streamAnim.i++) {
        const p = pts[streamAnim.i];
        const q = pts[Math.min(pts.length - 1, streamAnim.i + 1)];
        spawnParticle(p.x, p.y, (q.x - p.x) * 60, (q.y - p.y) * 60, 0.55);
        spawnParticle(p.x + (Math.random() - 0.5) * 0.15, p.y + (Math.random() - 0.5) * 0.15,
          (q.x - p.x) * 55, (q.y - p.y) * 55, 0.5);
      }
      if (streamAnim.i >= pts.length) {
        const { result, target } = streamAnim;
        streamAnim = null;
        finishShot(result, target);
      }
    }
    updateParticles(dt);
    trajDots.visible = !$('hud').classList.contains('hidden') && !shooting;
    if (trajDots.visible) updateTrajectory(t);
  }
  renderer.render(scene, camera);
}

// ---------- Init ----------
buildScenery(LEVELS[0]);
refreshHero();
applyQuality();
resize();
animate();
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
