// 100 structured levels across 5 worlds, generated deterministically.
// Every level is validated solvable by tests/levels.test.mjs (findSolution).

export const WORLDS = [
  { id: 1, name: 'Funny Backyard', sky: 0x87ceeb, ground: 0x58b368, accent: 0xffd93d, fog: 0xbfe8ff },
  { id: 2, name: 'Candy Kingdom', sky: 0xffc7e8, ground: 0xff9fd6, accent: 0xffffff, fog: 0xffe0f2 },
  { id: 3, name: 'Crazy Jungle', sky: 0x9fe8c0, ground: 0x2e8b57, accent: 0xff8c42, fog: 0xc8f5d8 },
  { id: 4, name: 'Space Toilet', sky: 0x141433, ground: 0x3a3a6e, accent: 0x7df9ff, fog: 0x23234d },
  { id: 5, name: 'Crazy Dimension', sky: 0x5b2a86, ground: 0x8e44ad, accent: 0xffe74c, fog: 0x7d4ba8 },
];

const TARGET_TYPES = ['toilet', 'bucket', 'flower', 'balloon', 'star'];

// Small deterministic PRNG so levels are identical on every device.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeLevel(n) {
  const world = Math.floor((n - 1) / 20); // 0..4
  const inWorld = (n - 1) % 20; // 0..19
  const rand = rng(1000 + n * 77);
  const difficulty = (n - 1) / 99; // 0..1

  // Target gets farther and higher as levels progress.
  const dist = 7 + difficulty * 9 + rand() * 2.5; // 7..~18.5
  const height = 0.9 + rand() * (0.8 + difficulty * 3.2);
  const target = {
    x: Math.round(dist * 10) / 10,
    y: Math.round(height * 10) / 10,
    r: Math.max(0.85, 1.35 - difficulty * 0.45), // generous early, tighter late
    type: TARGET_TYPES[(n - 1) % TARGET_TYPES.length],
  };

  // Obstacles appear gradually; first 3 levels are obstacle-free tutorials.
  const obstacles = [];
  if (n > 3) {
    const count = Math.min(3, 1 + Math.floor(inWorld / 7) + (world >= 3 ? 1 : 0));
    for (let i = 0; i < count; i++) {
      const ox = dist * (0.3 + 0.22 * i) + rand() * 1.2;
      const oh = 1.2 + rand() * (1.4 + difficulty * 2.2);
      obstacles.push({
        x: Math.round(ox * 10) / 10,
        y: Math.round((oh / 2) * 10) / 10,
        w: 0.7,
        h: Math.round(oh * 10) / 10,
        moving: n >= 41 && i === 0, // moving obstacles from World 3
      });
    }
  }

  // Wind starts in World 2 and grows; direction flips deterministically.
  let wind = 0;
  if (n >= 21) wind = Math.round(((rand() * 2 - 1) * (1 + difficulty * 3.5)) * 10) / 10;

  const tutorial = n <= 10 ? [
    'Drag to aim, then press SHOOT!',
    'Use the POWER slider: more power = farther splash.',
    'Watch the dotted line - that is where the stream will go.',
    'A wall! Aim higher to splash over it.',
    'Fill the meter to complete the level.',
    'Fewer shots = more stars!',
    'Higher targets need a higher angle.',
    'Try a low angle with lots of power.',
    'The HINT button shows a winning aim.',
    'You are ready for the real challenge!',
  ][n - 1] : null;

  return {
    id: n,
    world: world + 1,
    worldName: WORLDS[world].name,
    name: `${WORLDS[world].name} ${inWorld + 1}`,
    target,
    obstacles,
    wind,
    shots: 3,
    fillGoal: 100,
    movingTarget: n >= 61 && n % 3 === 0, // Space Toilet onwards
    tutorial,
  };
}

export const LEVELS = Array.from({ length: 100 }, (_, i) => makeLevel(i + 1));

export function dailyLevel(date = new Date()) {
  const key = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  return LEVELS[key % 100];
}
