import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../oasis-engine.js';
import {
  BUILDINGS, SKILLS, CARDS, MILESTONES, REGIONS, RESOURCES, YEAR_SEASONS, SEASON_WEIGHTS
} from '../oasis-content.js';

const fresh = (seed = 42, options) => Object.assign(engine.createGame('T', seed, options), { xp: 500 });

// Builds as many of a plan as possible on a state, ignoring what cannot be built.
function buildPlan(state, plan) {
  let s = state;
  s.xp = Math.max(s.xp, 500);
  s.materials = Math.max(s.materials, 100);
  plan.forEach(([terrain, id]) => {
    const tile = s.tiles.find(t => t.terrain === terrain && !t.building && !t.feature);
    if (!tile) return;
    try { s = engine.build(s, tile.x, tile.y, id).state; } catch (e) { /* not buildable in this seed */ }
  });
  return s;
}

/* ---------- content tables ---------- */

test('content: every skill requirement and exclusion points at a real skill, and the tree has no cycles', () => {
  const seen = {};
  const visit = (id, path) => {
    assert.ok(SKILLS[id], 'unknown skill ' + id);
    assert.ok(path.indexOf(id) === -1, 'cycle through ' + id);
    if (seen[id]) return;
    SKILLS[id].requires.forEach(r => visit(r, path.concat(id)));
    seen[id] = true;
  };
  Object.keys(SKILLS).forEach(id => {
    visit(id, []);
    (SKILLS[id].excludes || []).forEach(x => {
      assert.ok(SKILLS[x], id + ' excludes unknown ' + x);
      assert.ok((SKILLS[x].excludes || []).indexOf(id) !== -1, 'exclusion must be mutual: ' + id + ' / ' + x);
    });
  });
});

test('content: every building skill exists and every building has a real cost and terrain', () => {
  Object.keys(BUILDINGS).forEach(id => {
    const b = BUILDINGS[id];
    if (b.skill) assert.ok(SKILLS[b.skill], id + ' needs unknown skill');
    assert.ok(b.cost >= 1 && b.materials >= 0 && b.terrain.length > 0, id);
  });
});

test('content: event cards are well formed', () => {
  const ids = {};
  const known = ['food', 'water', 'xp', 'materials', 'goods'];
  CARDS.forEach(card => {
    assert.ok(!ids[card.id], 'duplicate card ' + card.id);
    ids[card.id] = true;
    assert.ok(card.options.length >= 1 && card.options.length <= 3, card.id);
    assert.ok(card.ignore !== undefined, card.id + ' needs ignore effects');
    card.options.forEach(o => {
      Object.keys(o.cost || {}).forEach(k => assert.ok(known.indexOf(k) !== -1, card.id + ' bad cost ' + k));
      if (o.chance !== undefined) assert.ok(o.win && o.lose, card.id + ' chance needs win and lose');
    });
    assert.ok(card.weight > 0 && card.minSeason >= 2, card.id);
  });
});

test('content: milestones and regions are well formed', () => {
  const ids = MILESTONES.map(m => m.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(REGIONS.springs && !REGIONS.springs.unlock);
  Object.keys(REGIONS).forEach(id => {
    const w = REGIONS[id].weights;
    assert.ok(Math.abs(w.fertile + w.sand + w.rock - 1) < 1e-9, id + ' weights must sum to 1');
  });
  YEAR_SEASONS.forEach(y => assert.ok(SEASON_WEIGHTS[y]));
});

/* ---------- map and start ---------- */

test('a new oasis starts small, calm, and housed', () => {
  const s = engine.createGame('T', 42);
  assert.equal(s.width, 7);
  assert.equal(s.tiles.length, 49);
  assert.equal(s.tiles.filter(t => t.building === 'well').length, 1);
  assert.equal(s.population, 6);
  assert.equal(engine.housingCapacity(s), 6);
  assert.equal(s.forecast, null);
  assert.equal(s.status, 'active');
  assert.equal(s.xp, 0, 'Oasis starts with no separate purse; its XP comes from the site wallet.');
  assert.ok(s.materials > 0);
});

test('every region and seed gets a playable mix of land and some map features', () => {
  Object.keys(REGIONS).forEach(region => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = fresh(seed, { region });
      const count = k => s.tiles.filter(t => t.terrain === k).length;
      assert.ok(count('wetland') >= 3, region + ' wetland');
      assert.ok(count('fertile') >= 8, region + ' fertile');
      assert.ok(count('rock') >= 3, region + ' rock');
      assert.ok(s.tiles.some(t => t.feature), region + ' features');
    }
  });
});

test('the same seed gives the same map, and regions differ', () => {
  assert.deepEqual(fresh(7).tiles, fresh(7).tiles);
  assert.notDeepEqual(fresh(7, { region: 'dunes' }).tiles, fresh(7, { region: 'canyon' }).tiles);
  assert.equal(fresh(7, { region: 'saltflat' }).salinity, REGIONS.saltflat.start.salinity);
  assert.equal(fresh(7, { region: 'nonsense' }).region, 'springs');
});

test('a legacy skill comes along to a daughter oasis', () => {
  const s = fresh(5, { legacySkill: 'eco_windbreak' });
  assert.ok(s.skills.indexOf('eco_windbreak') !== -1);
  assert.equal(fresh(5, { legacySkill: 'not_a_skill' }).skills.length, 0);
});

test('older saved games gain defaults for every new field', () => {
  const old = { id: 'x', name: 'Old', seed: 1, season: 9, width: 7, height: 7, food: 10, water: 10, xp: 0,
    morale: 60, population: 9, skillPoints: 0, skills: [], forecast: null, lastDisaster: null, status: 'active',
    tiles: [{ x: 0, y: 0, terrain: 'sand', building: null, soil: 40 }] };
  engine.normalizeState(old);
  assert.equal(old.tents, 9);
  assert.equal(old.region, 'springs');
  assert.deepEqual(old.modifiers, []);
  assert.equal(old.tiles[0].feature, null);
  assert.equal(engine.housingCapacity(old), 9);
});

/* ---------- building ---------- */

test('building enforces terrain, skills, XP, materials, and features', () => {
  const s = fresh(42);
  s.xp = 500;
  const sand = s.tiles.find(t => t.terrain === 'sand' && !t.building && !t.feature);
  assert.throws(() => engine.build(s, sand.x, sand.y, 'garden'), e => e.code === 'WRONG_TERRAIN');
  assert.throws(() => engine.build(s, sand.x, sand.y, 'windbreak'), e => e.code === 'LOCKED');
  const poor = Object.assign(fresh(42), { materials: 0, XP: 500 });
  const rock = poor.tiles.find(t => t.terrain === 'rock' && !t.building && !t.feature);
  assert.throws(() => engine.build(poor, rock.x, rock.y, 'house'), e => e.code === 'INSUFFICIENT_MATERIALS');
  assert.throws(() => engine.build(s, 0, 0, 'constructor'), e => e.code === 'UNKNOWN_BUILDING');
});

test('ruins and groves block building, but a hidden spring takes a well on any ground', () => {
  const s = fresh(3);
  s.xp = 500; s.materials = 50;
  const ruin = s.tiles.find(t => t.feature === 'ruin');
  const grove = s.tiles.find(t => t.feature === 'grove');
  const spring = s.tiles.find(t => t.feature === 'spring');
  assert.throws(() => engine.build(s, ruin.x, ruin.y, 'house'), e => e.code === 'RUIN');
  assert.throws(() => engine.build(s, grove.x, grove.y, 'house'), e => e.code === 'GROVE');
  const built = engine.build(s, spring.x, spring.y, 'well').state;
  assert.equal(built.tiles.find(t => t.x === spring.x && t.y === spring.y).building, 'well');
});

test('the central spring cannot be demolished', () => {
  const s = fresh();
  const well = s.tiles.find(t => t.building === 'well');
  assert.throws(() => engine.demolish(s, well.x, well.y), e => e.code === 'PROTECTED_SPRING');
});

test('actions never mutate their input state', () => {
  const s = fresh();
  const before = JSON.stringify(s);
  const t = s.tiles.find(x => x.terrain === 'fertile' && !x.feature);
  engine.build(s, t.x, t.y, 'palm');
  engine.endSeason(s);
  engine.trade(s, 'sell', 'food', 1);
  assert.equal(JSON.stringify(s), before);
});

/* ---------- skills ---------- */

test('skills need points and prerequisites, and exclusive specializations block each other', () => {
  let s = fresh();
  s.skillPoints = 1;
  assert.throws(() => engine.learn(s, 'hyd_cistern'), e => e.code === 'INSUFFICIENT_POINTS');
  s.skillPoints = 40;
  assert.throws(() => engine.learn(s, 'hyd_drip'), e => e.code === 'LOCKED');
  assert.throws(() => engine.learn(s, '__proto__'), e => e.code === 'UNKNOWN_SKILL');
  s = engine.learn(s, 'hyd_cistern').state;
  s = engine.learn(s, 'hyd_drip').state;
  s = engine.learn(s, 'hyd_canal').state;
  assert.throws(() => engine.learn(s, 'hyd_deepwells'), e => e.code === 'EXCLUDED');
  assert.throws(() => engine.learn(s, 'hyd_canal'), e => e.code === 'ALREADY_LEARNED');
});

test('merchant guild and hospitality are mutually exclusive', () => {
  let s = fresh();
  s.skillPoints = 100;
  ['com_caravan', 'hyd_cistern', 'com_granary', 'eng_masonry'].forEach(id => { s = engine.learn(s, id).state; });
  s = engine.learn(s, 'com_storehouse').state;
  s = engine.learn(s, 'com_market').state;
  s = engine.learn(s, 'com_merchant').state;
  assert.throws(() => engine.learn(s, 'com_hospitality'), e => e.code === 'EXCLUDED');
});

/* ---------- housing, people, storage ---------- */

test('houses add capacity and the population never grows past it', () => {
  let s = fresh();
  s.food = 40; s.water = 30; s.morale = 90;
  for (let i = 0; i < 6; i++) { s.morale = 90; s.food = 40; s.water = 30; s = engine.endSeason(s).state; }
  assert.ok(s.population <= engine.housingCapacity(s));
  const before = engine.housingCapacity(s);
  s = buildPlan(s, [['sand', 'house'], ['sand', 'house']]);
  assert.equal(engine.housingCapacity(s), before + 8);
});

test('overcrowding costs morale and people leave', () => {
  let s = fresh();
  s.population = 12; s.food = 99; s.water = 99; s.morale = 70;
  const r = engine.endSeason(s);
  assert.ok(r.state.population < 12);
  assert.ok(r.events.some(e => e.kind === 'people' && /no room/.test(e.message)));
});

test('storage is limited and the excess is lost', () => {
  const s = fresh();
  s.food = 200; s.water = 200;
  const r = engine.endSeason(s);
  const caps = engine.storageCaps(r.state);
  assert.ok(r.state.food <= caps.food && r.state.water <= caps.water);
  assert.ok(r.events.some(e => e.kind === 'spoilage'));
});

test('a granary and cistern raise the storage limits', () => {
  let s = fresh();
  s.skills = ['hyd_cistern', 'com_caravan', 'com_granary'];
  const base = engine.storageCaps(s);
  s = buildPlan(s, [['rock', 'granary'], ['sand', 'cistern']]);
  const grown = engine.storageCaps(s);
  assert.equal(grown.food, base.food + 20);
  assert.equal(grown.water, base.water + 10);
});

/* ---------- production chains ---------- */

test('quarries cut materials, workshops and presses turn inputs into goods', () => {
  let s = fresh();
  s.skills = ['hyd_cistern', 'com_caravan', 'eng_masonry', 'eng_workshop', 'eco_cover', 'agr_rotation', 'agr_press'];
  s = buildPlan(s, [['rock', 'quarry'], ['rock', 'workshop'], ['sand', 'press']]);
  s.food = 30; s.materials = 10; s.goods = 0;
  const r = engine.endSeason(s);
  assert.ok(r.state.goods >= 3, 'goods made: ' + r.state.goods);
  assert.ok(r.events.some(e => e.kind === 'harvest' && /crafted/.test(e.message)));
});

test('wild groves feed the oasis without a building', () => {
  const s = fresh(3);
  const grove = s.tiles.find(t => t.feature === 'grove');
  assert.ok(engine.production(s).food >= 2);
  assert.ok(grove);
});

/* ---------- market ---------- */

test('the market limits how much it trades each season', () => {
  let s = fresh();
  s.food = 40;
  const depth = engine.marketDepth(s).food;
  s = engine.trade(s, 'sell', 'food', depth).state;
  assert.throws(() => engine.trade(s, 'sell', 'food', 1), e => e.code === 'MARKET_FULL');
  s = engine.endSeason(s).state;
  s.food = 40;
  assert.doesNotThrow(() => engine.trade(s, 'sell', 'food', 1));
});

test('selling never beats buying, so the market cannot be farmed', () => {
  Object.keys(REGIONS).forEach(region => {
    for (let season = 1; season <= 20; season++) {
      const s = fresh(3, { region });
      s.season = season;
      s.skills = ['com_caravan', 'com_granary', 'eng_masonry', 'hyd_cistern', 'com_storehouse', 'com_market', 'com_merchant'];
      s.modifiers = [{ id: 'trade_boom', until: 99 }];
      ['none', 'locust', 'drought', 'heat', 'flash_flood'].forEach(d => {
        s.lastDisaster = d === 'none' ? null : d;
        const prices = engine.marketPrices(s);
        RESOURCES.forEach(r => {
          assert.ok(prices[r].sell <= prices[r].buy + 2, r + ' sell ' + prices[r].sell + ' buy ' + prices[r].buy);
        });
      });
    }
  });
});

test('trade validates resource, action, amount, stock, and XP', () => {
  const s = fresh();
  assert.throws(() => engine.trade(s, 'buy', 'gold', 1), e => e.code === 'BAD_RESOURCE');
  assert.throws(() => engine.trade(s, 'swap', 'food', 1), e => e.code === 'BAD_ACTION');
  assert.throws(() => engine.trade(s, 'sell', 'food', 999), e => e.code === 'BAD_AMOUNT');
  assert.throws(() => engine.trade(s, 'sell', 'goods', 1), e => e.code === 'INSUFFICIENT_STOCK');
  s.xp = 0;
  assert.throws(() => engine.trade(s, 'buy', 'water', 1), e => e.code === 'INSUFFICIENT_XP');
});

test('market purchases debit shared XP and sales credit shared XP directly', () => {
  const broke = Object.assign(fresh(), { xp: 0 });
  assert.throws(() => engine.trade(broke, 'buy', 'water', 1), e => e.code === 'INSUFFICIENT_XP');

  const buyer = Object.assign(fresh(), { xp: 100 });
  const buyPrice = engine.marketPrices(buyer).water.buy;
  const bought = engine.trade(buyer, 'buy', 'water', 2);
  assert.equal(bought.state.xp, buyer.xp - 2 * buyPrice);

  const seller = Object.assign(fresh(), { xp: 0, food: 10 });
  const salePrice = engine.marketPrices(seller).food.sell;
  const sold = engine.trade(seller, 'sell', 'food', 2);
  assert.equal(sold.state.xp, seller.xp + 2 * salePrice);
});

/* ---------- calendar ---------- */

test('the year runs through four seasons and changes harvests and thirst', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(n => engine.seasonInfo(n).name), ['Spring', 'Summer', 'Autumn', 'Winter', 'Spring']);
  assert.equal(engine.seasonInfo(5).year, 2);
  const autumn = fresh(); autumn.season = 3;
  const winter = fresh(); winter.season = 4;
  const t = autumn.tiles.find(x => x.terrain === 'fertile' && !x.feature);
  [autumn, winter].forEach(s => { s.xp = 200; });
  const a = engine.build(autumn, t.x, t.y, 'garden').state;
  const w = engine.build(winter, t.x, t.y, 'garden').state;
  assert.ok(engine.production(a).food > engine.production(w).food);
  const summer = fresh(); summer.season = 2; summer.population = 12;
  const spring = fresh(); spring.season = 1; spring.population = 12;
  assert.ok(engine.thirst(summer) > engine.thirst(spring));
});

/* ---------- forecast and disasters ---------- */

test('early seasons are calm and later ones roll real forecasts', () => {
  let s = fresh(11);
  let sawForecast = false;
  for (let i = 0; i < 20 && s.status === 'active'; i++) {
    s = engine.endSeason(s).state;
    if (s.season <= 2) assert.equal(s.forecast, null);
    if (s.forecast) sawForecast = true;
  }
  assert.ok(sawForecast);
});

test('compound dangers only appear late, and the second one stays hidden without a watchtower', () => {
  let earlyExtra = 0;
  let lateExtra = 0;
  for (let seed = 1; seed <= 60; seed++) {
    let s = fresh(seed);
    for (let i = 0; i < 40 && s.status === 'active'; i++) {
      s = engine.endSeason(s).state;
      if (s.pendingEvent) s.pendingEvent = null;
      if (s.forecast && s.forecast.extra) {
        if (s.season < 16) earlyExtra++; else lateExtra++;
        const pub = engine.publicForecast(s);
        assert.deepEqual(pub.extra, { hidden: true });
      }
      s.morale = 100; s.food = 60; s.water = 40;
    }
  }
  assert.equal(earlyExtra, 0);
  assert.ok(lateExtra > 0);
});

test('a watchtower with weather lore shows exact forecasts and the second danger', () => {
  let s = fresh();
  s.skills = ['eco_windbreak', 'eco_weather'];
  s = buildPlan(s, [['rock', 'watchtower']]);
  s.forecast = { kind: 'sandstorm', row: 3, shownRow: 2, vague: true, extra: { kind: 'drought' } };
  const pub = engine.publicForecast(s);
  assert.equal(pub.row, 3);
  assert.equal(pub.vague, false);
  assert.deepEqual(pub.extra, { kind: 'drought' });
});

test('without exact forecasts the shown location can be off by one', () => {
  const s = fresh();
  s.forecast = { kind: 'sandstorm', row: 3, shownRow: 2, vague: true };
  const pub = engine.publicForecast(s);
  assert.equal(pub.row, 2);
  assert.equal(pub.vague, true);
  assert.ok(/unsure/.test(engine.describeForecast(pub)));
});

test('each danger resolves, costs morale, and leaves a valid oasis', () => {
  const kinds = [
    { kind: 'sandstorm', row: 2 }, { kind: 'drought' }, { kind: 'flash_flood' }, { kind: 'heat' },
    { kind: 'locust', start: { x: 3, y: 2 } }
  ];
  kinds.forEach(f => {
    let s = fresh(2024);
    s.skills = ['hyd_cistern', 'eco_windbreak', 'eco_roost', 'com_caravan', 'com_granary', 'eng_masonry'];
    s = buildPlan(s, [['fertile', 'garden'], ['fertile', 'garden'], ['sand', 'palm'], ['fertile', 'house']]);
    s.food = 50; s.water = 50; s.morale = 80;
    s.forecast = f;
    const r = engine.endSeason(s);
    assert.equal(r.state.tiles.length, 49, f.kind);
    assert.ok(r.events.some(e => e.kind === 'disaster'), f.kind);
    assert.equal(r.state.lastDisaster, f.kind);
  });
});

test('disasters hurt: an undefended late-game oasis loses morale or buildings to each danger', () => {
  ['sandstorm', 'drought', 'flash_flood', 'heat', 'locust'].forEach(kind => {
    let s = fresh(11);
    s = buildPlan(s, Array.from({ length: 12 }, () => ['fertile', 'garden']).concat([['sand', 'palm']]));
    s.season = 45; s.food = 60; s.water = 40; s.morale = 80;
    s.forecast = kind === 'sandstorm' ? { kind, row: 3 } : kind === 'locust' ? { kind, start: { x: 3, y: 3 } } : { kind };
    const built = s.tiles.filter(t => t.building).length;
    const r = engine.endSeason(s);
    const lost = built - r.state.tiles.filter(t => t.building).length;
    const harmed = lost > 0 || r.state.morale < 80 || r.state.food < 60 || r.state.water < 40 - 5;
    assert.ok(harmed, kind + ' had no effect at all');
  });
});

test('preparing for a danger reduces what it destroys', () => {
  let s = fresh(11);
  s = buildPlan(s, Array.from({ length: 10 }, () => ['fertile', 'garden']));
  s.season = 30; s.food = 60; s.water = 40; s.morale = 80;
  s.forecast = { kind: 'flash_flood' };
  const plain = engine.endSeason(s);
  const braced = engine.endSeason(engine.prepare(s, 'flash_flood').state);
  const count = r => r.state.tiles.filter(t => t.building).length;
  assert.ok(count(braced) >= count(plain));
  assert.ok(braced.state.morale >= plain.state.morale);
});

test('preparing costs XP, needs a forecast, and cannot be repeated', () => {
  const s = fresh();
  assert.throws(() => engine.prepare(s), e => e.code === 'NOTHING_TO_PREPARE');
  s.forecast = { kind: 'drought' };
  const r = engine.prepare(s);
  assert.equal(r.state.xp, s.xp - engine.prepareCost(s));
  assert.deepEqual(r.state.prepared, ['drought']);
  assert.throws(() => engine.prepare(r.state), e => e.code === 'ALREADY_PREPARED');
  assert.throws(() => engine.prepare(s, 'locust'), e => e.code === 'NOTHING_TO_PREPARE');
  const broke = Object.assign(fresh(), { xp: 0, forecast: { kind: 'drought' } });
  assert.throws(() => engine.prepare(broke), e => e.code === 'INSUFFICIENT_XP');
});

test('shade protects people from a heat wave', () => {
  // Use a seed/region with no wild date groves so the comparison isolates built shade.
  const stripGroves = st => { st.tiles.forEach(t => { if (t.feature === 'grove') t.feature = null; }); return st; };
  const base = stripGroves(fresh(5));
  base.food = 40; base.water = 40; base.morale = 80; base.forecast = { kind: 'heat' };
  const shadedBase = stripGroves(fresh(5));
  shadedBase.food = 40; shadedBase.water = 40; shadedBase.morale = 80; shadedBase.forecast = { kind: 'heat' };
  const shaded = buildPlan(shadedBase, [['sand', 'palm'], ['sand', 'palm'], ['sand', 'palm']]);
  assert.equal(engine.shadeCover(base), 0, 'baseline should have no shade');
  assert.ok(engine.shadeCover(shaded) > 0, 'built palms should add shade');
  const hot = engine.endSeason(base);
  const cool = engine.endSeason(shaded);
  assert.ok(cool.state.morale > hot.state.morale);
});

test('floods wash salt out of the wells and droughts add it', () => {
  const flood = Object.assign(fresh(), { salinity: 40, forecast: { kind: 'flash_flood' } });
  const drought = Object.assign(fresh(), { salinity: 10, forecast: { kind: 'drought' } });
  assert.ok(engine.endSeason(flood).state.salinity < 40);
  assert.ok(engine.endSeason(drought).state.salinity > 10);
});

test('worn-out soil turns a garden to sand', () => {
  let s = fresh(11);
  s = buildPlan(s, [['fertile', 'garden']]);
  const g = s.tiles.find(t => t.building === 'garden');
  g.soil = 2;
  const r = engine.endSeason(s);
  const after = r.state.tiles.find(t => t.x === g.x && t.y === g.y);
  assert.equal(after.building, null);
  assert.equal(after.terrain, 'sand');
});

/* ---------- salt, canals, excavation, festivals ---------- */

test('salty wells yield less water and flushing clears the salt', () => {
  const clean = fresh(); const salty = fresh(); salty.salinity = 70;
  assert.ok(engine.production(clean).water > engine.production(salty).water);
  const r = engine.flush(salty);
  assert.ok(r.state.salinity < 70);
  assert.throws(() => engine.flush(fresh()), e => e.code === 'NOT_SALTY');
  const skilled = Object.assign(fresh(), { salinity: 70, skills: ['hyd_flush'] });
  assert.ok(engine.flushInfo(skilled).relief > engine.flushInfo(salty).relief);
});

test('a canal turns sand beside waterworks into fertile ground', () => {
  let s = fresh(42);
  s.skills = ['hyd_cistern', 'hyd_drip', 'hyd_canal'];
  s.xp = 100; s.water = 30; s.materials = 20;
  assert.throws(() => engine.canal(fresh(), 0, 0), e => e.code === 'LOCKED');
  const well = s.tiles.find(t => t.building === 'well');
  const target = s.tiles.find(t => t.terrain === 'sand' && !t.feature && !t.building &&
    Math.abs(t.x - well.x) + Math.abs(t.y - well.y) === 1);
  if (target) {
    const r = engine.canal(s, target.x, target.y);
    assert.equal(r.state.tiles.find(t => t.x === target.x && t.y === target.y).terrain, 'fertile');
  }
  const far = s.tiles.find(t => t.terrain === 'sand' && !t.feature && !t.building &&
    Math.abs(t.x - well.x) + Math.abs(t.y - well.y) > 3);
  assert.throws(() => engine.canal(s, far.x, far.y), e => e.code === 'NO_WATER');
});

test('excavating a ruin pays out once and needs the archive skill', () => {
  const s = fresh(3);
  s.skills = ['com_caravan', 'civ_archive'];
  s.xp = 50; s.materials = 10;
  const ruin = s.tiles.find(t => t.feature === 'ruin');
  assert.throws(() => engine.excavate(fresh(3), ruin.x, ruin.y), e => e.code === 'LOCKED');
  const r = engine.excavate(s, ruin.x, ruin.y);
  assert.equal(r.state.tiles.find(t => t.x === ruin.x && t.y === ruin.y).feature, null);
  assert.equal(r.state.stats.excavated, 1);
  assert.throws(() => engine.excavate(r.state, ruin.x, ruin.y), e => e.code === 'NO_RUIN');
});

test('festivals need a plaza, cost supplies, and have a cooldown', () => {
  let s = fresh();
  assert.throws(() => engine.festival(s), e => e.code === 'NO_PLAZA');
  s.skills = ['hyd_cistern', 'com_caravan', 'eng_masonry', 'hyd_conserve', 'hyd_reservoir', 'hyd_drip', 'civ_sanitation', 'civ_plaza'];
  s = buildPlan(s, [['sand', 'plaza']]);
  s.food = 30; s.water = 30; s.morale = 50; s.season = 10;
  const r = engine.festival(s);
  assert.ok(r.state.morale > 50);
  assert.equal(engine.festivalReady(r.state), false);
  assert.throws(() => engine.festival(r.state), e => e.code === 'TOO_SOON');
});

/* ---------- event cards ---------- */

test('choosing an event option pays its cost and applies its effects', () => {
  const s = fresh();
  s.xp = 40;
  s.pendingEvent = { id: 'seed_trader', name: 'Amari', season: 3 };
  const view = engine.eventView(s);
  assert.equal(view.title, 'A seed trader');
  assert.ok(/Amari/.test(view.text));
  const r = engine.choose(s, 0);
  assert.equal(r.state.xp, 28);
  assert.equal(r.state.pendingEvent, null);
  assert.ok(r.state.modifiers.some(m => m.id === 'rich_seeds'));
});

test('an option you cannot afford is refused and the card stays', () => {
  const s = fresh();
  s.xp = 1;
  s.pendingEvent = { id: 'seed_trader', name: 'Amari', season: 3 };
  assert.throws(() => engine.choose(s, 0), e => e.code === 'CANNOT_AFFORD');
  assert.throws(() => engine.choose(s, 9), e => e.code === 'BAD_OPTION');
  assert.throws(() => engine.choose(fresh(), 0), e => e.code === 'NO_EVENT');
});

test('a card left alone applies its ignore effects when the season ends', () => {
  const s = fresh();
  s.food = 30;
  s.pendingEvent = { id: 'rats', name: 'Dara', season: 3 };
  const r = engine.endSeason(s);
  assert.equal(r.state.pendingEvent === null || r.state.pendingEvent.id !== 'rats', true);
  assert.ok(r.events.some(e => /let the matter pass/.test(e.message)));
});

test('cards are drawn over time and every card can be played through', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 80; seed++) {
    let s = fresh(seed);
    for (let i = 0; i < 40 && s.status === 'active'; i++) {
      s = engine.endSeason(s).state;
      if (s.pendingEvent) {
        seen.add(s.pendingEvent.id);
        s.xp = 200; s.food = 60; s.water = 40; s.materials = 30; s.goods = 10;
        for (let o = 0; o < 3; o++) {
          try { s = engine.choose(s, o).state; break; } catch (e) { assert.ok(e instanceof engine.GameError); }
        }
        s.pendingEvent = null;
      }
      s.morale = 100;
    }
  }
  assert.ok(seen.size >= 12, 'only saw ' + seen.size + ' distinct cards');
});

test('modifiers expire after their seasons', () => {
  let s = fresh();
  s.pendingEvent = { id: 'good_rains', name: 'Esen', season: 3 };
  s.xp = 20;
  s = engine.choose(s, 0).state;
  assert.ok(s.modifiers.length === 1);
  for (let i = 0; i < 4; i++) s = engine.endSeason(s).state;
  assert.equal(s.modifiers.filter(m => m.id === 'good_rains').length, 0);
});

/* ---------- milestones, caravans, scoring ---------- */

test('milestones pay out once', () => {
  let s = fresh();
  s = buildPlan(s, [['sand', 'house']]);
  const r = engine.endSeason(s);
  assert.ok(r.state.milestones.indexOf('first_house') !== -1);
  const again = engine.endSeason(r.state);
  assert.equal(again.state.milestones.filter(m => m === 'first_house').length, 1);
  assert.equal(engine.milestoneProgress(again.state).find(m => m.id === 'first_house').done, true);
});

test('caravans carry goods away and bring XP home on time', () => {
  let s = fresh();
  s.skills = ['com_caravan'];
  s.goods = 10; s.food = 40; s.water = 40;
  assert.throws(() => engine.sendCaravan(fresh(), 'goods', 1), e => e.code === 'LOCKED');
  s = engine.sendCaravan(s, 'goods', 8).state;
  assert.equal(s.goods, 2);
  assert.throws(() => engine.sendCaravan(s, 'goods', 1), e => e.code === 'NO_SLOT');
  const xpBefore = s.xp;
  s = engine.endSeason(s).state;
  assert.equal(s.caravans.length, 1, 'still travelling');
  s.food = 40; s.water = 40; s.morale = 80;
  s = engine.endSeason(s).state;
  assert.equal(s.caravans.length, 0, 'home by season 3');
  assert.ok(s.xp > xpBefore);
  assert.equal(s.stats.caravansHome, 1);
});

test('score rewards survival, people, and milestones', () => {
  const a = fresh(); const b = fresh();
  b.season = 20; b.population = 20; b.milestones = ['first_house', 'pop_10'];
  assert.ok(engine.scoreOf(b) > engine.scoreOf(a));
});

/* ---------- winning and losing ---------- */

test('surviving 50 seasons wins only if the settlement grew into a village', () => {
  const grew = fresh(); grew.season = engine.VICTORY_SEASON; grew.food = 99; grew.water = 99; grew.morale = 90;
  grew.stats.peakPopulation = 14; grew.population = 6;
  assert.equal(engine.endSeason(grew).state.status, 'won');
  const small = fresh(); small.season = engine.VICTORY_SEASON; small.food = 99; small.water = 99; small.morale = 90;
  small.stats.peakPopulation = 6;
  const r = engine.endSeason(small);
  assert.equal(r.state.status, 'lost');
  assert.ok(r.events.some(e => /never grew/.test(e.message)));
});

test('morale at zero loses the oasis and ends all actions', () => {
  const s = fresh(); s.morale = 1; s.food = 0; s.water = 0;
  const lost = engine.endSeason(s).state;
  assert.equal(lost.status, 'lost');
  assert.throws(() => engine.endSeason(lost), e => e.code === 'GAME_OVER');
  assert.throws(() => engine.build(lost, 0, 0, 'house'), e => e.code === 'GAME_OVER');
});

/* ---------- expansion ---------- */

test('expansion works in all four directions and keeps the map and forecast aligned', () => {
  ['north', 'east', 'south', 'west'].forEach(dir => {
    const s = fresh(42);
    s.skills = ['com_caravan']; s.xp = 200;
    s.forecast = { kind: 'sandstorm', row: 2 };
    const r = engine.expand(s, dir);
    const grown = r.state;
    assert.equal(grown.tiles.length, grown.width * grown.height, dir);
    assert.equal(grown.width * grown.height, dir === 'east' || dir === 'west' ? 56 : 56);
    const keys = new Set(grown.tiles.map(t => t.x + ',' + t.y));
    assert.equal(keys.size, grown.tiles.length, dir + ' duplicate coordinates');
    if (dir === 'north') assert.equal(grown.forecast.row, 3);
    else assert.equal(grown.forecast.row, 2);
  });
  assert.throws(() => engine.expand(fresh(), 'east'), e => e.code === 'LOCKED');
  assert.throws(() => engine.expand(fresh(), 'up'), e => e.code === 'BAD_DIRECTION');
});

test('route upgrades cost more each time and discount expansion', () => {
  let s = fresh(); s.skills = ['com_caravan']; s.skillPoints = 30;
  const c0 = engine.routeUpgradeCost(s);
  s = engine.upgradeRoutes(s).state;
  assert.ok(engine.routeUpgradeCost(s) > c0);
  assert.ok(engine.expansionCost(s) < engine.expansionCost(fresh()));
});

/* ---------- invariants ---------- */

test('random play never breaks the rules of the world', () => {
  const ids = Object.keys(BUILDINGS);
  for (let seed = 1; seed <= 40; seed++) {
    const region = Object.keys(REGIONS)[seed % 4];
    let s = fresh(seed, { region });
    s.skillPoints = 50;
    for (let turn = 0; turn < 60 && s.status === 'active'; turn++) {
      for (let k = 0; k < 4; k++) {
        const t = s.tiles[(seed * 7 + turn * 13 + k * 17) % s.tiles.length];
        try { s = engine.build(s, t.x, t.y, ids[(turn + k) % ids.length]).state; } catch (e) { assert.ok(e instanceof engine.GameError); }
      }
      try { s = engine.learn(s, Object.keys(SKILLS)[(seed + turn) % Object.keys(SKILLS).length]).state; } catch (e) { assert.ok(e instanceof engine.GameError); }
      if (s.pendingEvent) { try { s = engine.choose(s, 0).state; } catch (e) { assert.ok(e instanceof engine.GameError); } }
      s = engine.endSeason(s).state;
      assert.equal(s.tiles.length, s.width * s.height);
      RESOURCES.forEach(r => { assert.ok(Number.isInteger(s[r]) && s[r] >= 0, r + ' = ' + s[r]); });
      assert.ok(s.xp >= 0 && s.morale >= 0 && s.morale <= 100 && s.population >= 0);
      assert.ok(s.salinity >= 0 && s.salinity <= 100);
      s.tiles.forEach(t => assert.ok(t.soil >= 0 && t.soil <= 100));
    }
  }
});

/* ---------- board lifecycle: endless and archive ---------- */

test('endless and archive are only available from the right status, and never trigger on their own', () => {
  const active = fresh();
  assert.throws(() => engine.goEndless(active), e => e.code === 'NOT_WON');
  assert.throws(() => engine.archive(active), e => e.code === 'NOT_OVER');

  const won = fresh(); won.status = 'won'; won.stats.wonOnce = true;
  const lost = fresh(); lost.status = 'lost';
  assert.throws(() => engine.archive(fresh()), e => e.code === 'NOT_OVER');
  assert.doesNotThrow(() => engine.archive(won));
  assert.doesNotThrow(() => engine.archive(lost));
  assert.throws(() => engine.goEndless(lost), e => e.code === 'NOT_WON', 'a loss cannot go endless');
});

test('going endless reopens the oasis and stops the victory check from firing again', () => {
  const won = fresh();
  won.status = 'won';
  won.stats.wonOnce = true;
  won.season = engine.VICTORY_SEASON + 1;
  const r = engine.goEndless(won);
  assert.equal(r.state.status, 'active');
  assert.equal(r.state.stats.endless, true);
  // Keep playing well past the old victory line: it must never flip back to won/lost on its own.
  let s = r.state;
  // Escalating endless disasters can still end a run through morale collapse (by design,
  // that is what keeps endless play a real test). What must never happen again is the
  // one-time victory/defeat check at the old season cutoff re-firing. Top up morale and
  // supplies each turn so only that specific guarantee is being tested here.
  for (let i = 0; i < 40; i++) {
    s.food = 60; s.water = 40; s.morale = 90;
    s = engine.endSeason(s).state;
    assert.notEqual(s.status, 'won', 'endless play must not win again at the old cutoff');
  }
  assert.equal(s.status, 'active');
  assert.ok(s.season > engine.VICTORY_SEASON + 40);
});

test('archiving freezes the oasis: no further actions, but it can still be read', () => {
  const won = fresh();
  won.status = 'won';
  won.stats.wonOnce = true;
  won.xp = 200;
  const archived = engine.archive(won).state;
  assert.equal(archived.status, 'archived');
  assert.equal(archived.stats.archivedAt, won.season);
  assert.throws(() => engine.endSeason(archived), e => e.code === 'GAME_OVER');
  assert.throws(() => engine.build(archived, 0, 0, 'house'), e => e.code === 'GAME_OVER');
  assert.throws(() => engine.trade(archived, 'sell', 'food', 1), e => e.code === 'GAME_OVER');
  // Reading its final numbers never throws.
  assert.equal(engine.scoreOf(archived) >= 0, true);
});

test('wonOnce is set the moment a board first wins and survives an endless or archived future', () => {
  let s = fresh();
  s.season = engine.VICTORY_SEASON;
  s.food = 99; s.water = 99; s.morale = 90;
  s.stats.peakPopulation = 20;
  s = engine.endSeason(s).state;
  assert.equal(s.status, 'won');
  assert.equal(s.stats.wonOnce, true);
  const endless = engine.goEndless(s).state;
  assert.equal(endless.stats.wonOnce, true, 'wonOnce survives going endless');
  const archived = engine.archive(s).state;
  assert.equal(archived.stats.wonOnce, true, 'wonOnce survives archiving');
});

test('endless play keeps getting harder the longer it runs, instead of plateauing at stage 4', () => {
  const at = season => { const s = fresh(); s.season = season; s.stats.endless = true; return engine.effectivePressure(s); };
  const atNormal = season => { const s = fresh(); s.season = season; return engine.effectivePressure(s); };
  assert.equal(atNormal(200), 4, 'normal play is capped at stage 4');
  assert.ok(at(90) > at(60), 'endless pressure keeps climbing past season 60');
  assert.ok(at(140) > at(90));
});
