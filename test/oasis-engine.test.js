import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../oasis-engine.js';

test('map is 7x7 with one core tile and a starter well at its center', () => {
  const s = engine.createGame('Test', 42);
  assert.equal(s.width, 7);
  assert.equal(s.height, 7);
  assert.equal(s.tiles.length, 49);
  assert.equal(s.tiles.filter(t => t.terrain === 'core').length, 1);
  assert.equal(s.tiles.filter(t => t.building === 'well').length, 1);
  assert.equal(s.tiles.find(t => t.terrain === 'core').x, 3);
  assert.equal(s.tiles.find(t => t.terrain === 'core').y, 3);
});

test('same seed gives the same map', () => {
  assert.deepEqual(engine.createGame('A', 7).tiles, engine.createGame('B', 7).tiles);
});

test('building enforces terrain and skill locks', () => {
  const s = engine.createGame('T', 42);
  const sand = s.tiles.find(t => t.terrain === 'sand' && !t.building);
  assert.throws(() => engine.build(s, sand.x, sand.y, 'garden'), err => err.code === 'WRONG_TERRAIN');
  assert.throws(() => engine.build(s, sand.x, sand.y, 'windbreak'), err => err.code === 'LOCKED');
});

test('the central spring is protected from demolition and sandstorms', () => {
  let s = engine.createGame('T', 42);
  const spring = s.tiles.find(t => t.terrain === 'core' && t.building === 'well');
  assert.ok(spring);
  assert.throws(
    () => engine.demolish(s, spring.x, spring.y),
    err => err.code === 'PROTECTED_SPRING'
  );

  s.forecast = { kind: 'sandstorm', row: spring.y };
  const result = engine.endSeason(s);
  const survivingSpring = result.state.tiles.find(t => t.x === spring.x && t.y === spring.y);
  assert.equal(survivingSpring.building, 'well');
  assert.ok(result.events.some(e => e.message.includes('central spring held firm')));
});

test('actions never mutate their input state', () => {
  const s = engine.createGame('T', 42);
  s.coins = 100;
  const before = JSON.stringify(s);
  const fertile = s.tiles.find(t => t.terrain === 'fertile');
  engine.build(s, fertile.x, fertile.y, 'palm');
  engine.endSeason(s);
  assert.equal(JSON.stringify(s), before);
});

test('skills unlock in order and cost points', () => {
  let s = engine.createGame('T', 42);
  s.skillPoints = 1;
  assert.throws(() => engine.learn(s, 'hyd_cistern'), err => err.code === 'INSUFFICIENT_POINTS');
  s.skillPoints = 5;
  assert.throws(() => engine.learn(s, 'hyd_drip'), err => err.code === 'LOCKED');
  s = engine.learn(s, 'hyd_cistern').state;
  s = engine.learn(s, 'hyd_drip').state;
  assert.deepEqual(s.skills, ['hyd_cistern', 'hyd_drip']);
});

test('constructor-style keys are rejected, not treated as buildings', () => {
  const s = engine.createGame('T', 42);
  assert.throws(() => engine.build(s, 0, 0, 'constructor'), err => err.code === 'UNKNOWN_BUILDING');
  assert.throws(() => engine.learn(s, '__proto__'), err => err.code === 'UNKNOWN_SKILL');
});

test('season loop advances, rolls forecasts, and keeps the map valid', () => {
  let s = engine.createGame('T', 99);
  for (let i = 0; i < 12 && s.status === 'active'; i++) s = engine.endSeason(s).state;
  assert.ok(s.season >= 2);
  assert.equal(s.tiles.length, s.width * s.height);
  assert.ok(s.morale >= 0);
});

test('each disaster resolves without breaking invariants', () => {
  const kinds = [
    { kind: 'sandstorm', row: 2 },
    { kind: 'drought' },
    { kind: 'flash_flood' },
    { kind: 'locust', start: { x: 3, y: 3 } }
  ];
  for (const f of kinds) {
    let s = engine.createGame('D', 2024);
    s.skills = ['hyd_cistern', 'eco_windbreak', 'eco_roost', 'com_caravan', 'com_granary'];
    s.coins = 500; s.food = 50; s.water = 50;
    s.forecast = f;
    const r = engine.endSeason(s);
    assert.equal(r.state.tiles.length, 49, f.kind);
    assert.ok(r.events.length > 0, f.kind);
  }
});

test('fuzzed seasons never produce negative stocks or a broken grid', () => {
  for (let seed = 1; seed <= 100; seed++) {
    let g = engine.createGame('fuzz', seed);
    g.skillPoints = 10; g.coins = 200;
    for (let t = 0; t < 15 && g.status === 'active'; t++) {
      try {
        g = engine.build(g, seed % 8, (seed * 3 + t) % 8, ['garden', 'palm', 'well', 'windbreak'][t % 4]).state;
      } catch (e) {
        assert.ok(e instanceof engine.GameError);
      }
      g = engine.endSeason(g).state;
      assert.equal(g.tiles.length, g.width * g.height);
      assert.ok(g.food >= 0 && g.water >= 0);
    }
  }
});

test('trade spends XP for stock, and respects limits', () => {
  let s = engine.createGame('T', 42);
  s.coins = 100;
  s = engine.trade(s, 'buy', 'water', 3).state;
  assert.equal(s.water, 23);
  assert.ok(s.coins < 100);
  assert.throws(() => engine.trade(s, 'sell', 'food', 999), err => err.code === 'BAD_AMOUNT');
  assert.throws(() => engine.trade(s, 'buy', 'gold', 1), err => err.code === 'BAD_RESOURCE');
});

test('only selling resources earns XP', () => {
  let s = engine.createGame('T', 42);
  s.coins = 100;
  const seasonal = engine.endSeason(s).state;
  assert.equal(seasonal.coins, 100);

  const fertile = seasonal.tiles.find(t => t.terrain === 'fertile' && !t.building);
  const built = engine.build(seasonal, fertile.x, fertile.y, 'palm').state;
  const building = built.tiles.find(t => t.x === fertile.x && t.y === fertile.y);
  const demolished = engine.demolish(built, building.x, building.y).state;
  assert.equal(demolished.coins, 94);

  const sold = engine.trade(seasonal, 'sell', 'food', 1).state;
  assert.ok(sold.coins > seasonal.coins);
});

test('expansion opens any edge and keeps every existing tile in bounds', () => {
  const directions = ['north', 'east', 'south', 'west'];
  for (const direction of directions) {
    let s = engine.createGame('T', 42);
    const oldTiles = s.tiles.map(t => Object.assign({}, t));
    const spring = oldTiles.find(t => t.terrain === 'core' && t.building === 'well');
    assert.throws(() => engine.expand(s, direction), err => err.code === 'LOCKED');
    s.skills = ['com_caravan'];
    s.coins = 100;
    const result = engine.expand(s, direction);
    const grown = result.state;

    assert.equal(grown.width, direction === 'east' || direction === 'west' ? 8 : 7);
    assert.equal(grown.height, direction === 'north' || direction === 'south' ? 8 : 7);
    assert.equal(grown.tiles.length, grown.width * grown.height);
    assert.equal(result.changedTiles.length, grown.tiles.length);
    assert.equal(new Set(grown.tiles.map(t => t.x + ',' + t.y)).size, grown.tiles.length);
    oldTiles.forEach(old => {
      const x = old.x + (direction === 'west' ? 1 : 0);
      const y = old.y + (direction === 'north' ? 1 : 0);
      assert.deepEqual(grown.tiles.find(t => t.x === x && t.y === y),
        Object.assign({}, old, { x: x, y: y }));
    });
    assert.ok(grown.tiles.some(t =>
      t.x === spring.x + (direction === 'west' ? 1 : 0) &&
      t.y === spring.y + (direction === 'north' ? 1 : 0) &&
      t.terrain === 'core' && t.building === 'well'
    ));
  }
});

test('north and west expansion keep location-based forecasts over the same old tile', () => {
  for (const direction of ['north', 'east', 'south', 'west']) {
    const s = engine.createGame('T', 42);
    s.skills = ['com_caravan'];
    s.coins = 100;
    s.forecast = { kind: 'sandstorm', row: 2 };
    const storm = engine.expand(s, direction).state;
    assert.equal(storm.forecast.row, direction === 'north' ? 3 : 2);

    s.forecast = { kind: 'locust', start: { x: 3, y: 4 } };
    const swarm = engine.expand(s, direction).state;
    assert.deepEqual(swarm.forecast.start, {
      x: 3 + (direction === 'west' ? 1 : 0),
      y: 4 + (direction === 'north' ? 1 : 0)
    });
  }
});
