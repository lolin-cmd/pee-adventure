// Deterministic projectile physics for PEE ADVENTURE.
// Pure module: used by the game, the hint solver and the level validator tests.

export const GRAVITY = -18; // units/s^2 (cartoon gravity, snappier than real)
export const FIXED_DT = 1 / 120; // fixed timestep => deterministic results
export const AIR_DRAG = 0.08; // quadratic-ish drag coefficient (linear approx)

/**
 * Simulate one stream particle.
 * @param {object} opts
 * @param {number} opts.x0 start x, opts.y0 start y
 * @param {number} opts.angleDeg launch angle in degrees (0 = horizontal)
 * @param {number} opts.power 0..100 power slider value
 * @param {number} [opts.wind] horizontal wind acceleration (units/s^2)
 * @param {Array<{x:number,y:number,w:number,h:number}>} [opts.obstacles] AABBs (center x,y)
 * @param {{x:number,y:number,r:number}} [opts.target] circular target zone
 * @param {number} [opts.groundY]
 * @param {number} [opts.maxTime]
 * @returns {{points:Array<{x,y}>, hit:'target'|'obstacle'|'ground'|'timeout', end:{x,y}, time:number}}
 */
export function simulate(opts) {
  const {
    x0 = 0, y0 = 1.2, angleDeg = 45, power = 50, wind = 0,
    obstacles = [], target = null, groundY = 0, maxTime = 6,
  } = opts;
  const speed = 6 + (power / 100) * 16; // 6..22 units/s
  const rad = (angleDeg * Math.PI) / 180;
  let x = x0, y = y0;
  let vx = Math.cos(rad) * speed;
  let vy = Math.sin(rad) * speed;
  const points = [{ x, y }];
  let t = 0;
  while (t < maxTime) {
    // semi-implicit Euler at a fixed step: same input => same output, always.
    vx += (wind - AIR_DRAG * vx) * FIXED_DT;
    vy += (GRAVITY - AIR_DRAG * vy) * FIXED_DT;
    x += vx * FIXED_DT;
    y += vy * FIXED_DT;
    t += FIXED_DT;
    points.push({ x, y });
    if (target) {
      const dx = x - target.x, dy = y - target.y;
      if (dx * dx + dy * dy <= target.r * target.r) {
        return { points, hit: 'target', end: { x, y }, time: t };
      }
    }
    for (const o of obstacles) {
      if (Math.abs(x - o.x) <= o.w / 2 && Math.abs(y - o.y) <= o.h / 2) {
        return { points, hit: 'obstacle', end: { x, y }, time: t };
      }
    }
    if (y <= groundY) return { points, hit: 'ground', end: { x, y: groundY }, time: t };
  }
  return { points, hit: 'timeout', end: { x, y }, time: t };
}

/**
 * Search angle/power space for a shot that hits the target.
 * Used for the Hint button and to prove every level is solvable.
 * @returns {{angleDeg:number, power:number}|null}
 */
export function findSolution(level, x0 = 0, y0 = 1.2) {
  for (let angle = 15; angle <= 80; angle += 2.5) {
    for (let power = 15; power <= 100; power += 2.5) {
      const r = simulate({
        x0, y0, angleDeg: angle, power,
        wind: level.wind || 0,
        obstacles: level.obstacles || [],
        target: level.target,
      });
      if (r.hit === 'target') return { angleDeg: angle, power };
    }
  }
  return null;
}
