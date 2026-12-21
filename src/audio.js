// All sounds are synthesized with Web Audio - no audio files, works offline.
let ctx = null;
let musicTimer = null;
export const audioSettings = { sound: true, music: true };

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.15, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
  if (!audioSettings.sound && type !== 'music') return;
  try {
    const c = ac();
    const o = c.createOscillator();
    const g = c.createGain();
    const t0 = c.currentTime + delay;
    o.type = type === 'music' ? 'triangle' : type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) { /* audio is optional */ }
}

function noise(dur = 0.4, vol = 0.15, delay = 0) {
  if (!audioSettings.sound) return;
  try {
    const c = ac();
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    const g = c.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(c.destination);
    src.start(c.currentTime + delay);
  } catch (e) { /* ignore */ }
}

export const sfx = {
  click: () => tone(660, 0.07, 'square', 0.06),
  shoot: () => { noise(0.7, 0.12); tone(300, 0.5, 'sine', 0.08, 900); },
  splash: () => { noise(0.5, 0.2); tone(500, 0.3, 'sine', 0.1, 180); },
  miss: () => tone(220, 0.35, 'sawtooth', 0.06, 110),
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.16, null, i * 0.13)),
  fail: () => [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.14, null, i * 0.16)),
  coin: () => { tone(988, 0.1, 'square', 0.08); tone(1319, 0.18, 'square', 0.08, null, 0.08); },
  unlock: () => [440, 554, 659, 880].forEach((f, i) => tone(f, 0.2, 'triangle', 0.14, null, i * 0.1)),
};

const MELODY = [523, 587, 659, 784, 659, 587, 523, 440, 523, 659, 784, 880, 784, 659, 587, 523];
export function startMusic() {
  stopMusic();
  if (!audioSettings.music) return;
  let i = 0;
  const play = () => { if (audioSettings.music) tone(MELODY[i++ % MELODY.length], 0.32, 'music', 0.045); };
  play();
  musicTimer = setInterval(play, 340);
}
export function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; }
