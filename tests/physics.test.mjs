import { test } from 'node:test';
import assert from 'node:assert';
import { simulate, findSolution } from '../src/physics.js';
import { LEVELS, WORLDS, dailyLevel } from '../src/levels.js';

test('physics is deterministic: same input, same result', () => {
  const a = simulate({ angleDeg: 45, power: 60, wind: 1.5 });
  const b = simulate({ angleDeg: 45, power: 60, wind: 1.5 });
  assert.deepStrictEqual(a.end, b.end);
  assert.strictEqual(a.hit, b.hit);
});

test('more power flies farther', () => {
  const weak = simulate({ angleDeg: 45, power: 25 });
  const strong = simulate({ angleDeg: 45, power: 90 });
  assert.ok(strong.end.x > weak.end.x);
});

test('wind pushes the stream', () => {
  const calm = simulate({ angleDeg: 45, power: 60, wind: 0 });
  const windy = simulate({ angleDeg: 45, power: 60, wind: 4 });
  assert.ok(windy.end.x > calm.end.x);
});

test('obstacle blocks the stream', () => {
  const r = simulate({ angleDeg: 20, power: 60, obstacles: [{ x: 5, y: 2, w: 0.7, h: 4 }] });
  assert.strictEqual(r.hit, 'obstacle');
});

test('there are exactly 100 levels in 5 worlds of 20', () => {
  assert.strictEqual(LEVELS.length, 100);
  assert.strictEqual(WORLDS.length, 5);
  for (let w = 1; w <= 5; w++) {
    assert.strictEqual(LEVELS.filter(l => l.world === w).length, 20);
  }
});

test('every one of the 100 levels is solvable', () => {
  for (const level of LEVELS) {
    const sol = findSolution(level, 1.9, 1.75);
    assert.ok(sol, `Level ${level.id} (${level.name}) must be solvable`);
  }
});

test('first 10 levels have tutorials, later levels add wind/moving parts', () => {
  assert.ok(LEVELS.slice(0, 10).every(l => l.tutorial));
  assert.ok(LEVELS.slice(20).some(l => l.wind !== 0));
  assert.ok(LEVELS.slice(40).some(l => l.obstacles.some(o => o.moving)));
  assert.ok(LEVELS.slice(60).some(l => l.movingTarget));
});

test('daily challenge returns a valid level', () => {
  const d = dailyLevel(new Date(2026, 11, 21));
  assert.ok(d.id >= 1 && d.id <= 100);
});
