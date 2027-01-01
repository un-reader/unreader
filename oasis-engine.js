'use strict';

/*
 * Oasis Steward: pure game rules.
 *
 * Nothing here touches the network, the disk, or the database. Every action
 * takes a state and returns a new state (the input is never mutated) plus the
 * changes it made, so the server can persist just the diff.
 *
 * Content (buildings, skills, event cards, milestones, regions) lives in
 * oasis-content.js.
 */

import {
  RESOURCES, TERRAIN_LABEL, FEATURE_LABEL, YEAR_SEASONS, SEASON_WEIGHTS, SEASON_FOOD, SEASON_THIRST,
  DISASTER_NAMES, BUILDINGS, SKILL_BRANCHES, SKILLS, REGIONS, FAMILY_NAMES, CARDS, MILESTONES,
  WONDERS, WONDER_POINTS
} from './oasis-content.js';

const START_SIZE = 7;
const MAX_SIZE = 16;
const EXPAND_COST = 40;
const TRADE_LIMIT = 20;
const VICTORY_SEASON = 50;
// A lasting home needs people. An oasis that never grows past a few tents does not count.
const WIN_POPULATION = 12;
const ROUTE_UPGRADE_BASE_COST = 3;
const ROUTE_UPGRADE_EXPANSION_DISCOUNT = 2;
const ROUTE_UPGRADE_MAX_EXPANSION_DISCOUNT = 20;

// Coins are the in-game currency. XP is the site-wide currency. A single capped
// exchange is the only bridge between them.
const EXCHANGE_COINS_PER_XP = 25;
const EXCHANGE_DAILY_XP_CAP = 5;

const MARKET_BASE = { food: 3, water: 4, materials: 5, goods: 10 };
const CARAVAN_BASE_CAPACITY = 8;
const FLUSH_BASE = { coins: 4, water: 8, relief: 15 };
const FESTIVAL_COOLDOWN = 4;

class GameError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'GameError';
    this.code = code;
  }
}

/* ---------- small helpers ---------- */

function own(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function ev(kind, message) {
  return { kind: kind, message: message };
}

function threatStep(season) {
  return Math.min(4, Math.max(0, Math.floor((Number(season) - 1) / 10)));
}

// Endless play (chosen after a win) is not capped at stage 4: every 10 extra seasons past the
// victory season adds one more stage of pressure, so an endless oasis keeps getting harder.
function effectivePressure(s) {
  const base = threatStep(s.season);
  if (!s.stats.endless || s.season <= VICTORY_SEASON) return base;
  return base + Math.floor((s.season - VICTORY_SEASON) / 10);
}

// Endless play (chosen after a win) must never be relabeled 'won' again just because its
// season number is still past the old cutoff: pass the board's own endless flag through.
function statusForSeason(status, season, endless) {
  return !endless && status === 'active' && Number(season) > VICTORY_SEASON ? 'won' : status;
}

function yearSeason(season) {
  return YEAR_SEASONS[((Number(season) - 1) % 4 + 4) % 4];
}

function seasonInfo(season) {
  return { name: yearSeason(season), year: Math.floor((Number(season) - 1) / 4) + 1 };
}

// Fills in any field missing from older saved games, so new rules work on old oases.
function normalizeState(s) {
  if (s.materials === undefined) s.materials = 0;
  if (s.goods === undefined) s.goods = 0;
  if (!s.region || !own(REGIONS, s.region)) s.region = 'springs';
  if (s.salinity === undefined) s.salinity = 0;
  if (!Array.isArray(s.modifiers)) s.modifiers = [];
  if (!Array.isArray(s.milestones)) s.milestones = [];
  if (s.pendingEvent === undefined) s.pendingEvent = null;
  if (!Array.isArray(s.caravans)) s.caravans = [];
  if (!Array.isArray(s.prepared)) s.prepared = [];
  if (!s.stats || typeof s.stats !== 'object') s.stats = {};
  if (!s.marketSold || typeof s.marketSold !== 'object') s.marketSold = {};
  if (!s.marketBought || typeof s.marketBought !== 'object') s.marketBought = {};
  if (!Array.isArray(s.perks)) s.perks = [];
  if (s.tents === undefined) s.tents = Math.max(6, Number(s.population) || 6);
  s.tiles.forEach(t => { if (t.feature === undefined) t.feature = null; });
  return s;
}

function clone(state) {
  return normalizeState(JSON.parse(JSON.stringify(state)));
}

const tileIndexCache = new WeakMap();

function reindex(state) {
  tileIndexCache.delete(state.tiles);
}

function tileAt(state, x, y) {
  let index = tileIndexCache.get(state.tiles);
  if (!index || index.size !== state.tiles.length) {
    index = new Map();
    state.tiles.forEach(t => index.set(t.x + ',' + t.y, t));
    tileIndexCache.set(state.tiles, index);
  }
  return index.get(x + ',' + y) || null;
}

function neighbors(state, x, y) {
  const out = [];
  [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].forEach(p => {
    const t = tileAt(state, p[0], p[1]);
    if (t) out.push(t);
  });
  return out;
}

function known(state, skillId) {
  return state.skills.indexOf(skillId) !== -1;
}

function hasMod(state, id) {
  return state.modifiers.some(m => m.id === id && m.until >= state.season);
}

function countBuilding(state, id) {
  let n = 0;
  state.tiles.forEach(t => { if (t.building === id) n++; });
  return n;
}

function hasPerk(state, id) {
  return state.perks.indexOf(id) !== -1;
}

// Seeded PRNG (mulberry32). Same seed and season always give the same outcome,
// so a disaster can be replayed and tested.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rngFor(state, salt) {
  return mulberry32((state.seed ^ Math.imul(state.season, 7919) ^ Math.imul(salt, 104729)) >>> 0);
}

function randInt(rand, n) {
  return Math.floor(rand() * n);
}

function pickWeighted(rand, entries) {
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  if (total <= 0) return null;
  let roll = rand() * total;
  for (let i = 0; i < entries.length; i++) {
    roll -= entries[i].weight;
    if (roll < 0) return entries[i].item;
  }
  return entries[entries.length - 1].item;
}

function assertActive(state) {
  if (state.status === 'archived') {
    throw new GameError('GAME_OVER', 'This oasis has been archived and is read-only.');
  }
  if (state.status === 'won') {
    throw new GameError('GAME_OVER', 'This oasis already reached its victory. Choose to carry it on without end, or archive it.');
  }
  if (state.status !== 'active') {
    throw new GameError('GAME_OVER', 'The oasis has fallen. Start a new game.');
  }
}

/* ---------- route upgrades and costs ---------- */

function routeUpgradeLevel(state) {
  return state.skills.reduce((level, id) =>
    typeof id === 'string' && /^com_route_upgrade_[1-9][0-9]*$/.test(id) ? level + 1 : level, 0);
}

function routeUpgradeCost(state) {
  return ROUTE_UPGRADE_BASE_COST + routeUpgradeLevel(state);
}

function expansionCost(state) {
  const discount = Math.min(ROUTE_UPGRADE_MAX_EXPANSION_DISCOUNT,
    routeUpgradeLevel(state) * ROUTE_UPGRADE_EXPANSION_DISCOUNT);
  return EXPAND_COST - discount;
}

function buildingCost(state, id) {
  const def = BUILDINGS[id];
  if (!def) return null;
  const advanced = id === 'cistern' || id === 'aqueduct' || id === 'granary';
  return Math.max(1, def.cost - (advanced && known(state, 'eng_masonry') ? 2 : 0));
}

function buildingMaterials(id) {
  const def = BUILDINGS[id];
  return def ? def.materials : null;
}

function prepareCost(state) {
  return known(state, 'eng_maintenance') ? 3 : 5;
}

/* ---------- housing, storage, markets ---------- */

function housingCapacity(s) {
  const perHouse = 4 + (known(s, 'civ_mudbrick') ? 2 : 0);
  return s.tents + countBuilding(s, 'house') * perHouse + (known(s, 'civ_council') ? 4 : 0);
}

function storageCaps(s) {
  return {
    food: 40 + countBuilding(s, 'granary') * 20,
    water: 30 + countBuilding(s, 'cistern') * 10,
    materials: 40,
    goods: 20
  };
}

// How much of each resource Dunehold will trade in one season.
function marketDepth(s) {
  let add = 0;
  if (known(s, 'com_caravan')) add += 2;
  if (known(s, 'com_market')) add += 2;
  if (known(s, 'com_merchant')) add += 4;
  return { food: 6 + add, water: 5 + add, materials: 5 + add, goods: 4 + add };
}

function marketRemaining(s) {
  const depth = marketDepth(s);
  const out = {};
  RESOURCES.forEach(r => {
    out[r] = {
      sell: Math.max(0, depth[r] - (s.marketSold[r] || 0)),
      buy: Math.max(0, depth[r] - (s.marketBought[r] || 0))
    };
  });
  return out;
}

function marketPrices(state) {
  const s = state.marketSold ? state : normalizeState(Object.assign({ tiles: [] }, state));
  const ys = yearSeason(s.season);
  const out = {};
  RESOURCES.forEach(r => {
    let mult = 1;
    if (r === 'food' && s.lastDisaster === 'locust') mult *= 1.5;
    if (r === 'water' && s.lastDisaster === 'drought') mult *= 1.5;
    if (r === 'water' && s.lastDisaster === 'heat') mult *= 1.3;
    if (r === 'materials' && s.lastDisaster === 'flash_flood') mult *= 1.3;
    if (r === 'food' && ys === 'Autumn') mult *= 0.8;
    if (r === 'food' && ys === 'Winter') mult *= 1.2;
    const buy = Math.max(1, Math.round(MARKET_BASE[r] * mult));
    let sell = Math.max(1, Math.floor(buy * 0.7));
    // Round upward so each skill has a visible benefit at the small prices used here.
    if (known(s, 'com_caravan')) {
      sell = Math.ceil(sell * (1.2 + routeUpgradeLevel(s) * 0.05) * (known(s, 'com_market') ? 1.1 : 1));
    }
    if (known(s, 'com_merchant')) sell = Math.ceil(sell * 1.15);
    if (hasMod(s, 'trade_boom')) sell = Math.ceil(sell * 1.2);
    // However skills and events stack, Dunehold never pays more than it would charge to buy the
    // same unit back, so there is never a profitable buy-then-sell loop within one season.
    sell = Math.min(sell, buy);
    out[r] = { buy: known(s, 'com_ledger') ? Math.max(1, buy - 1) : buy, sell: sell };
  });
  return out;
}

/* ---------- map and game creation ---------- */

function pickTerrain(rand, dist, weights) {
  if (dist === 0) return 'core';
  if (dist < 2) return rand() < 0.5 ? 'wetland' : 'fertile';
  const r = rand();
  if (r < weights.fertile) return 'fertile';
  if (r < weights.fertile + weights.sand) return 'sand';
  return 'rock';
}

function startSoil(terrain) {
  if (terrain === 'fertile' || terrain === 'wetland') return 80;
  if (terrain === 'sand') return 40;
  return 0;
}

function distFromCore(x, y, size) {
  const c = (size - 1) / 2;
  return Math.max(Math.abs(x - c), Math.abs(y - c));
}

// Guarantees a playable mix of land even on an unlucky roll.
function ensureLandMix(rand, tiles, size) {
  const need = { wetland: 3, fertile: 8, rock: 3 };
  Object.keys(need).forEach(kind => {
    let have = tiles.filter(t => t.terrain === kind).length;
    const swappable = tiles.filter(t => t.terrain !== 'core' && t.terrain !== kind &&
      (kind === 'wetland' ? distFromCore(t.x, t.y, size) < 2.5 : distFromCore(t.x, t.y, size) >= 2) &&
      (kind === 'wetland' ? t.terrain === 'fertile' : t.terrain === 'sand'));
    while (have < need[kind] && swappable.length) {
      const t = swappable.splice(randInt(rand, swappable.length), 1)[0];
      t.terrain = kind;
      t.soil = startSoil(kind);
      have++;
    }
  });
}

function placeFeatures(rand, tiles, size, counts) {
  const allowed = {
    spring: t => t.terrain === 'sand' || t.terrain === 'rock' || t.terrain === 'fertile',
    grove: t => t.terrain === 'sand' || t.terrain === 'fertile',
    ruin: t => t.terrain === 'sand' || t.terrain === 'rock'
  };
  Object.keys(counts).forEach(kind => {
    for (let i = 0; i < counts[kind]; i++) {
      const spots = tiles.filter(t => !t.feature && t.terrain !== 'core' &&
        distFromCore(t.x, t.y, size) >= 2 && allowed[kind](t));
      if (!spots.length) return;
      spots[randInt(rand, spots.length)].feature = kind;
    }
  });
}

function createGame(name, seed, options) {
  const opts = options || {};
  const regionId = own(REGIONS, opts.region) ? opts.region : 'springs';
  const region = REGIONS[regionId];
  const rand = mulberry32(seed);
  const tiles = [];
  for (let y = 0; y < START_SIZE; y++) {
    for (let x = 0; x < START_SIZE; x++) {
      const terrain = pickTerrain(rand, distFromCore(x, y, START_SIZE), region.weights);
      tiles.push({ x: x, y: y, terrain: terrain, building: null, soil: startSoil(terrain), feature: null });
    }
  }
  ensureLandMix(rand, tiles, START_SIZE);
  placeFeatures(rand, tiles, START_SIZE, region.features);

  const state = {
    id: null, name: name, seed: seed, season: 1,
    width: START_SIZE, height: START_SIZE,
    food: region.start.food, water: region.start.water, coins: region.start.coins,
    materials: region.start.materials, goods: 0,
    morale: 70, population: 6, tents: 6,
    skillPoints: 0, skills: [], forecast: null, lastDisaster: null,
    status: 'active', version: 0, region: regionId, salinity: region.start.salinity,
    modifiers: [], milestones: [], pendingEvent: null, caravans: [], prepared: [],
    stats: {}, marketSold: {}, marketBought: {}, perks: [], tiles: tiles
  };
  if (opts.legacySkill && own(SKILLS, opts.legacySkill)) {
    state.skills.push(opts.legacySkill);
    state.coins += 20;
    state.stats.legacy = opts.legacySkill;
  }
  // Season 1 is calm. The spring well is free.
  state.tiles.find(t => t.terrain === 'core').building = 'well';
  return normalizeState(state);
}

/* ---------- waterworks ---------- */

function connectedAqueducts(state) {
  const connected = {};
  const queue = [];
  state.tiles.forEach(tile => {
    if (tile.building === 'aqueduct' && neighbors(state, tile.x, tile.y).some(n => n.building === 'well' || n.building === 'cistern')) {
      connected[tile.x + ',' + tile.y] = true;
      queue.push(tile);
    }
  });
  while (queue.length) {
    const current = queue.shift();
    neighbors(state, current.x, current.y).forEach(tile => {
      const key = tile.x + ',' + tile.y;
      if (tile.building === 'aqueduct' && !connected[key]) {
        connected[key] = true;
        queue.push(tile);
      }
    });
  }
  return connected;
}

function fed(state, tile, cache) {
  const connected = cache || connectedAqueducts(state);
  return neighbors(state, tile.x, tile.y).some(n => n.building === 'well' || n.building === 'cistern' ||
    (n.building === 'aqueduct' && connected[n.x + ',' + n.y]));
}

/* ---------- production ---------- */

function wellFactor(s) {
  if (s.salinity >= 60) return 0.65;
  if (s.salinity >= 30) return 0.85;
  return 1;
}

function production(s) {
  let food = 0;
  let water = 0;
  let materials = 0;
  const waterworks = connectedAqueducts(s);
  s.tiles.forEach(t => {
    if (t.building === 'well') {
      const spring = t.feature === 'spring';
      const base = 4 + (known(s, 'hyd_deepwells') ? 2 : 0);
      water += spring ? base + 2 : Math.round(base * wellFactor(s));
    }
    if (t.building === 'cistern') water += known(s, 'hyd_reservoir') ? 3 : 2;
    if (t.building === 'aqueduct' && waterworks[t.x + ',' + t.y]) {
      water += 2 + (known(s, 'hyd_reclaim') ? 1 : 0) + (known(s, 'eng_machinery') ? 1 : 0);
    }
    if (t.building === 'quarry') materials += 2 + (known(s, 'eng_tools') ? 1 : 0);
    const poorSoilLimit = (t.building === 'palm' && known(s, 'agr_selective')) ||
      (t.building === 'garden' && known(s, 'agr_seed')) ? 20 : 30;
    const factor = t.soil < poorSoilLimit ? 0.5 : 1;
    if (t.building === 'garden') {
      let yieldFood = 3 + (known(s, 'eng_tools') ? 1 : 0) + (known(s, 'eco_pollinators') ? 1 : 0) +
        (hasMod(s, 'rich_seeds') ? 1 : 0);
      const irrigated = neighbors(s, t.x, t.y).some(n => n.building === 'irrigation' && fed(s, n, waterworks));
      if (irrigated) yieldFood += 1 + (known(s, 'agr_horticulture') ? 1 : 0);
      food += Math.round(yieldFood * factor);
    }
    if (t.building === 'palm') {
      food += Math.round((2 + (known(s, 'eng_tools') ? 1 : 0) + (known(s, 'eco_pollinators') ? 1 : 0) +
        (known(s, 'agr_selective') ? 1 : 0)) * factor);
    }
    if (!t.building && t.feature === 'grove') food += 2;
  });
  food = Math.round(food * SEASON_FOOD[yearSeason(s.season)]);
  if (hasMod(s, 'goat_milk')) food += 2;
  if (hasMod(s, 'good_rains')) {
    food += 2;
    water += 3;
  }
  if (hasPerk(s, 'great_cistern')) water += 2;
  return { food: food, water: water, materials: materials };
}

function shadeCover(s) {
  const units = s.tiles.filter(t => t.building === 'palm' || (!t.building && t.feature === 'grove')).length;
  return units * (known(s, 'eco_shade') ? 6 : 3);
}

function thirst(s) {
  const base = Math.ceil(s.population * SEASON_THIRST[yearSeason(s.season)] / 2);
  return Math.max(0, base - (known(s, 'hyd_conserve') ? 1 : 0));
}

/* ---------- forecast ---------- */

function describeOne(h) {
  if (h.kind === 'sandstorm') {
    return 'Sandstorm forecast along row ' + (h.row + 1) + '. Windbreaks shelter the tiles east of them in that row.';
  }
  if (h.kind === 'drought') return 'Drought forecast. Water will fall short unless cisterns are ready.';
  if (h.kind === 'heat') return 'Heat wave forecast. People need shade and extra water.';
  if (h.kind === 'flash_flood') return 'Flash flood forecast. Buildings on or beside wetland are at risk.';
  if (h.kind === 'locust') {
    return 'Locust swarm gathering near column ' + (h.start.x + 1) + ', row ' + (h.start.y + 1) +
      '. Bird roosts beside crops keep it off, and granaries protect stored food.';
  }
  return 'Unknown weather.';
}

function describeForecast(f) {
  if (!f) return 'Calm skies expected.';
  const parts = [describeOne(f)];
  if (f.extra) {
    parts.push(f.extra.hidden
      ? 'Strange signs hint at a second danger, but the watchers cannot read it.'
      : 'Then, in the same season: ' + describeOne(f.extra));
  }
  if (f.vague) parts.push('The watchers are unsure of the exact place.');
  return parts.join(' ');
}

function forecastIsExact(s) {
  return (known(s, 'eco_weather') && countBuilding(s, 'watchtower') > 0) || hasMod(s, 'clear_sight');
}

function hazardPublic(h, exact) {
  const out = { kind: h.kind };
  if (h.kind === 'sandstorm') out.row = exact || h.shownRow === undefined ? h.row : h.shownRow;
  if (h.kind === 'locust') out.start = exact || !h.shownStart ? h.start : h.shownStart;
  return out;
}

// What the player is allowed to see. The stored forecast holds the exact truth.
function publicForecast(s) {
  const f = s.forecast;
  if (!f) return null;
  const exact = forecastIsExact(s);
  const out = hazardPublic(f, exact);
  out.vague = !exact && !!f.vague;
  if (f.extra) out.extra = exact ? hazardPublic(f.extra, true) : { hidden: true };
  return out;
}

function makeHazard(kind, rand, width, height, vagueOk) {
  const h = { kind: kind };
  if (kind === 'sandstorm') {
    h.row = randInt(rand, height);
    if (vagueOk) h.shownRow = Math.min(height - 1, Math.max(0, h.row + (rand() < 0.5 ? -1 : 1)));
  }
  if (kind === 'locust') {
    h.start = { x: randInt(rand, width), y: randInt(rand, height) };
    if (vagueOk) {
      h.shownStart = {
        x: Math.min(width - 1, Math.max(0, h.start.x + (rand() < 0.5 ? -1 : 1))),
        y: h.start.y
      };
    }
  }
  return h;
}

function rollForecast(rand, s) {
  const season = s.season;
  const calmChance = Math.max(0.08, 0.25 - effectivePressure(s) * 0.03);
  if (season < 3 || rand() < calmChance) return null;
  const weights = SEASON_WEIGHTS[yearSeason(season)];
  const regionMult = REGIONS[s.region].disaster;
  const entries = Object.keys(weights).map(kind => ({
    item: kind, weight: weights[kind] * (regionMult[kind] || 1)
  })).filter(e => e.weight > 0);
  const kind = pickWeighted(rand, entries);
  if (!kind) return null;
  const vague = rand() < 0.35;
  const f = makeHazard(kind, rand, s.width, s.height, vague);
  f.vague = vague && (kind === 'sandstorm' || kind === 'locust');
  // Late in the game, dangers can arrive together.
  if (season >= 16 && rand() < Math.min(0.6, 0.15 + effectivePressure(s) * 0.06)) {
    const others = entries.filter(e => e.item !== kind);
    const second = pickWeighted(rand, others);
    if (second) f.extra = makeHazard(second, rand, s.width, s.height, false);
  }
  return f;
}

function shiftForecast(f, dx, dy) {
  if (!f) return;
  [f, f.extra].forEach(h => {
    if (!h) return;
    if (h.row !== undefined) h.row += dy;
    if (h.shownRow !== undefined) h.shownRow += dy;
    if (h.start) { h.start.x += dx; h.start.y += dy; }
    if (h.shownStart) { h.shownStart.x += dx; h.shownStart.y += dy; }
  });
}

/* ---------- disasters ---------- */

const MORALE_HIT = { sandstorm: 2, drought: 3, flash_flood: 3, locust: 2, heat: 2 };

function resolveDisaster(s, f, rand, season, prepared) {
  const events = [];
  let lost = 0;
  let savedCrops = 0;
  const pressure = effectivePressure(s);
  const label = b => BUILDINGS[b].name;
  const braced = !!prepared;
  const shaded = shadeCover(s) >= s.population;
  let moraleHit = MORALE_HIT[f.kind] + Math.floor(pressure / 2);

  if (f.kind === 'sandstorm') {
    events.push(ev('disaster', 'Sandstorm swept row ' + (f.row + 1) + (braced ? ' while the oasis stood braced.' : '.')));
    let sheltered = 0;
    let springProtected = false;
    for (let x = 0; x < s.width; x++) {
      const t = tileAt(s, x, f.row);
      if (!t || t.building === 'windbreak') continue;
      if (t.terrain === 'core' && t.building === 'well') {
        springProtected = true;
        continue;
      }
      if (s.tiles.some(o => o.y === f.row && o.x < x && o.building === 'windbreak')) {
        sheltered++;
        continue;
      }
      let stormRisk = 0.3 + pressure * 0.05 - (known(s, 'eng_maintenance') ? 0.1 : 0);
      if (braced) stormRisk = Math.min(stormRisk, 0.12);
      if (t.building && rand() < Math.min(0.5, Math.max(0.05, stormRisk))) {
        events.push(ev('disaster', 'Sand buried the ' + label(t.building) + ' at column ' + (x + 1) + '.'));
        t.building = null;
        lost++;
      } else if (!t.building) {
        t.soil = Math.max(0, t.soil - 5);
      }
    }
    if (springProtected) events.push(ev('defense', 'The central spring held firm within the oasis core.'));
    events.push(ev('disaster', sheltered + ' tiles were sheltered by windbreaks.'));
  } else if (f.kind === 'drought') {
    const cisterns = countBuilding(s, 'cistern');
    let loss = Math.max(0, 6 + pressure * 2 + Math.floor(s.population / 5) - 2 * cisterns);
    if (braced) loss = Math.ceil(loss / 2);
    s.water -= loss;
    const gardens = countBuilding(s, 'garden');
    const withered = braced ? 0 : Math.min(s.food, gardens);
    s.food -= withered;
    s.salinity += 4;
    events.push(ev('disaster', 'Drought dried up ' + loss + ' water' + (withered ? ' and withered ' + withered + ' food.' : '.') +
      (cisterns ? ' Cisterns softened the blow.' : '') + (braced ? ' Rationing helped.' : '')));
  } else if (f.kind === 'heat') {
    const extraThirst = braced ? 0 : Math.ceil(s.population / 2);
    s.water -= extraThirst;
    const wilted = braced ? 0 : Math.min(s.food, Math.floor(countBuilding(s, 'garden') / 2));
    s.food -= wilted;
    if (shaded || hasMod(s, 'shade_cloth') || braced) {
      moraleHit = 0;
      events.push(ev('defense', 'Shade kept the people cool through the heat wave.'));
    } else {
      moraleHit += 2;
      if (known(s, 'eco_shade')) moraleHit = Math.max(1, moraleHit - 1);
    }
    events.push(ev('disaster', 'A heat wave scorched the oasis. It cost ' + extraThirst + ' water and ' + wilted + ' food.'));
  } else if (f.kind === 'flash_flood') {
    events.push(ev('disaster', 'Flash flood ran across the low ground near the wetland' + (braced ? ' into prepared trenches.' : '.')));
    s.tiles.forEach(t => {
      if (!t.building || t.building === 'well') return;
      const low = t.terrain === 'wetland' || neighbors(s, t.x, t.y).some(n => n.terrain === 'wetland');
      let floodRisk = 0.5 + pressure * 0.05;
      if (known(s, 'eng_floodworks')) floodRisk -= 0.2;
      if (known(s, 'eng_maintenance')) floodRisk -= 0.1;
      if (braced) floodRisk -= 0.25;
      if (low && rand() < Math.min(0.7, Math.max(0.05, floodRisk))) {
        events.push(ev('disaster', 'Flood washed away the ' + label(t.building) + ' at column ' + (t.x + 1) + ', row ' + (t.y + 1) + '.'));
        t.building = null;
        lost++;
      }
    });
    const granaries = countBuilding(s, 'granary');
    const spoilRate = Math.max(0, 0.15 - granaries * 0.05) * (braced ? 0.5 : 1);
    const spoiled = Math.floor(s.food * spoilRate);
    if (spoiled > 0) {
      s.food -= spoiled;
      events.push(ev('disaster', 'Floodwater spoiled ' + spoiled + ' food.'));
    }
    s.salinity = Math.max(0, s.salinity - 8);
  } else if (f.kind === 'locust') {
    // The swarm spreads tile to tile from its origin.
    const swarm = [];
    const seen = {};
    const frontier = [];
    const origin = tileAt(s, f.start.x, f.start.y);
    if (origin) frontier.push(origin);
    const target = Math.max(1, 2 + randInt(rand, 4) + pressure - (braced ? 2 : 0));
    while (frontier.length && swarm.length < target) {
      const t = frontier.splice(randInt(rand, frontier.length), 1)[0];
      const k = t.x + ',' + t.y;
      if (seen[k]) continue;
      seen[k] = true;
      swarm.push(t);
      neighbors(s, t.x, t.y).forEach(n => {
        if (!seen[n.x + ',' + n.y]) frontier.push(n);
      });
    }
    events.push(ev('disaster', 'Locust swarm settled on ' + swarm.length + ' tiles.'));
    let eaten = 0;
    let roosted = 0;
    swarm.forEach(t => {
      const cropTile = t.building === 'garden' || t.building === 'palm' || (!t.building && t.feature === 'grove');
      if (!cropTile) return;
      if (neighbors(s, t.x, t.y).some(n => n.building === 'roost')) {
        roosted++;
        return;
      }
      eaten += t.building === 'garden' ? 3 : 2;
      if (rand() < 0.25 + pressure * 0.04) {
        if (t.building) {
          events.push(ev('disaster', 'Locusts stripped the ' + label(t.building) + ' at column ' + (t.x + 1) + ', row ' + (t.y + 1) + '.'));
          t.building = null;
          lost++;
        } else {
          events.push(ev('disaster', 'Locusts stripped the wild grove at column ' + (t.x + 1) + ', row ' + (t.y + 1) + '.'));
          t.feature = null;
          lost++;
        }
      }
    });
    if (braced) eaten = Math.ceil(eaten / 2);
    const granaries = countBuilding(s, 'granary');
    const savedPerGranary = known(s, 'com_storehouse') ? 5 : 3;
    const saved = Math.min(eaten, granaries * savedPerGranary);
    s.food -= eaten - saved;
    savedCrops = roosted;
    events.push(ev('disaster', 'Locusts ate ' + (eaten - saved) + ' food. Birds saved ' + roosted + ' crops. Granaries kept ' + saved + '.'));
  }

  if (braced) moraleHit = Math.ceil(moraleHit / 2);
  if (moraleHit > 0) {
    s.morale -= moraleHit;
    events.push(ev('morale', 'The ordeal cost ' + moraleHit + ' morale.'));
  }
  return { lost: lost, events: events, savedCrops: savedCrops };
}

/* ---------- effects and event cards ---------- */

function effectText(fx) {
  const parts = [];
  const names = { food: 'food', water: 'water', coins: 'coins', materials: 'materials', goods: 'goods',
    morale: 'morale', population: 'people', skillPoints: 'skill points', salinity: 'salt' };
  Object.keys(names).forEach(k => {
    if (fx[k]) parts.push((fx[k] > 0 ? '+' : '') + fx[k] + ' ' + names[k]);
  });
  if (fx.modifier) parts.push('a lasting effect for ' + fx.modifier.seasons + ' seasons');
  if (fx.spawn) parts.push('a hidden spring revealed');
  return parts.join(', ');
}

function addModifier(s, id, seasons) {
  const until = s.season + seasons - 1;
  const existing = s.modifiers.find(m => m.id === id);
  if (existing) existing.until = Math.max(existing.until, until);
  else s.modifiers.push({ id: id, until: until });
}

function applyEffects(s, fx, rand) {
  if (!fx) return;
  ['food', 'water', 'materials', 'goods'].forEach(k => {
    if (fx[k]) s[k] = Math.max(0, s[k] + fx[k]);
  });
  if (fx.coins) s.coins = Math.max(0, s.coins + fx.coins);
  if (fx.morale) s.morale = Math.max(0, Math.min(100, s.morale + fx.morale));
  if (fx.skillPoints) s.skillPoints += fx.skillPoints;
  if (fx.salinity) s.salinity = Math.max(0, s.salinity + fx.salinity);
  if (fx.population) {
    if (fx.population > 0) s.population = Math.min(s.population + fx.population, Math.max(s.population, housingCapacity(s) + (fx.force ? 1 : 0)));
    else s.population = Math.max(1, s.population + fx.population);
  }
  if (fx.modifier) addModifier(s, fx.modifier.id, fx.modifier.seasons);
  if (fx.spawn === 'spring') {
    const spots = s.tiles.filter(t => !t.building && !t.feature && t.terrain !== 'core' && t.terrain !== 'wetland' &&
      distFromCore(t.x, t.y, Math.max(s.width, s.height)) >= 1);
    if (spots.length) spots[randInt(rand, spots.length)].feature = 'spring';
    else s.materials += 10;
  }
}

function canAfford(s, cost) {
  return Object.keys(cost || {}).every(k => (k === 'coins' ? s.coins : s[k]) >= cost[k]);
}

function payCost(s, cost) {
  Object.keys(cost || {}).forEach(k => {
    if (k === 'coins') s.coins -= cost[k];
    else s[k] -= cost[k];
  });
}

function costText(cost) {
  return Object.keys(cost || {}).map(k => cost[k] + ' ' + k).join(', ');
}

function cardById(id) {
  return CARDS.find(c => c.id === id) || null;
}

function fillName(text, name) {
  return String(text).split('{name}').join(name || 'A traveler');
}

function drawCard(s, rand) {
  const ys = yearSeason(s.season);
  const view = Object.assign({}, s, { _capacity: housingCapacity(s) });
  const visitorIds = ['caravan_passes', 'stranded', 'pilgrims', 'seed_trader', 'scholar', 'stonemason'];
  const serai = countBuilding(s, 'caravanserai');
  const entries = CARDS.filter(c => s.season >= c.minSeason && (!c.when || c.when.indexOf(ys) !== -1) &&
    (!c.need || c.need(view))).map(c => {
    let weight = c.weight;
    if (visitorIds.indexOf(c.id) !== -1) {
      weight *= 1 + serai * 0.4 + (known(s, 'com_hospitality') ? 0.5 : 0);
    }
    return { item: c, weight: weight };
  });
  const card = pickWeighted(rand, entries);
  if (!card) return null;
  return { id: card.id, name: FAMILY_NAMES[randInt(rand, FAMILY_NAMES.length)], season: s.season };
}

// True when letting a card pass costs the player something.
function ignoreHurts(card) {
  const fx = card.ignore || {};
  if (fx.modifier && fx.modifier.id === 'fever') return true;
  if (fx.salinity > 0) return true;
  return ['food', 'water', 'coins', 'materials', 'goods', 'morale'].some(k => fx[k] < 0);
}

// What the client shows for the waiting card.
function eventView(s) {
  const p = s.pendingEvent;
  if (!p) return null;
  const card = cardById(p.id);
  if (!card) return null;
  return {
    id: card.id,
    title: card.title,
    text: fillName(card.text, p.name),
    options: card.options.map((o, i) => ({
      index: i,
      label: o.label,
      cost: costText(o.cost),
      note: o.note || '',
      affordable: canAfford(s, o.cost)
    })),
    ignoreCosts: ignoreHurts(card)
  };
}

/* ---------- result builder ---------- */

// Builds the result object every action returns. changedTiles is a diff so
// the database only writes what moved.
function finish(before, after, events, extra) {
  const replaceTiles = !!(extra && extra.replaceTiles);
  const changedTiles = replaceTiles ? after.tiles : after.tiles.filter(t => {
    const o = tileAt(before, t.x, t.y);
    return !o || o.terrain !== t.terrain || o.building !== t.building || o.soil !== t.soil ||
      (o.feature || null) !== (t.feature || null);
  });
  const newSkills = after.skills.filter(id => before.skills.indexOf(id) === -1);
  const tagged = events.map(e => ({ season: before.season, kind: e.kind, message: e.message }));
  const resultExtra = extra ? Object.assign({}, extra) : {};
  delete resultExtra.replaceTiles;
  return Object.assign({ state: after, events: tagged, changedTiles: changedTiles, newSkills: newSkills, tradeLog: [] }, resultExtra);
}

/* ---------- actions ---------- */

function build(state, x, y, id) {
  assertActive(state);
  if (!own(BUILDINGS, id)) throw new GameError('UNKNOWN_BUILDING', 'That building does not exist.');
  const def = BUILDINGS[id];
  const s = clone(state);
  const t = tileAt(s, x, y);
  if (!t) throw new GameError('OUT_OF_BOUNDS', 'That tile is off the map.');
  if (t.building) throw new GameError('OCCUPIED', 'That tile already has a building. Demolish it first.');
  if (t.feature === 'ruin') throw new GameError('RUIN', 'A buried ruin blocks this tile. Excavate it first.');
  if (t.feature === 'grove') throw new GameError('GROVE', 'A wild date grove already grows here. It feeds and shades the oasis.');
  const springWell = id === 'well' && t.feature === 'spring';
  if (!springWell && def.terrain.indexOf(t.terrain) === -1) {
    throw new GameError('WRONG_TERRAIN', def.name + ' needs ' + def.terrain.map(k => TERRAIN_LABEL[k]).join(' or ') + ' ground.');
  }
  if (def.skill && !known(s, def.skill)) {
    throw new GameError('LOCKED', def.name + ' needs the ' + SKILLS[def.skill].name + ' skill.');
  }
  const cost = buildingCost(s, id);
  if (s.coins < cost) throw new GameError('INSUFFICIENT_COINS', def.name + ' costs ' + cost + ' coins.');
  if (s.materials < def.materials) {
    throw new GameError('INSUFFICIENT_MATERIALS', def.name + ' needs ' + def.materials + ' materials. You have ' + s.materials + '.');
  }
  s.coins -= cost;
  s.materials -= def.materials;
  t.building = id;
  return finish(state, s, [ev('build', 'Built ' + def.name + ' at column ' + (x + 1) + ', row ' + (y + 1) + '.')]);
}

function demolish(state, x, y) {
  assertActive(state);
  const s = clone(state);
  const t = tileAt(s, x, y);
  if (!t) throw new GameError('OUT_OF_BOUNDS', 'That tile is off the map.');
  if (!t.building) throw new GameError('NOTHING_TO_DEMOLISH', 'There is nothing to demolish there.');
  if (t.terrain === 'core' && t.building === 'well') {
    throw new GameError('PROTECTED_SPRING', 'The spring at the heart of the oasis cannot be demolished.');
  }
  const def = BUILDINGS[t.building];
  t.building = null;
  return finish(state, s, [ev('demolish', 'Demolished the ' + def.name + '.')]);
}

function learn(state, id) {
  assertActive(state);
  if (!own(SKILLS, id)) throw new GameError('UNKNOWN_SKILL', 'That skill does not exist.');
  const def = SKILLS[id];
  if (known(state, id)) throw new GameError('ALREADY_LEARNED', 'You already know that skill.');
  const missing = def.requires.filter(r => !known(state, r));
  if (missing.length) {
    throw new GameError('LOCKED', def.name + ' needs ' + missing.map(r => SKILLS[r].name).join(', ') + ' first.');
  }
  const blocked = (def.excludes || []).filter(r => known(state, r));
  if (blocked.length) {
    throw new GameError('EXCLUDED', def.name + ' cannot be learned alongside ' + blocked.map(r => SKILLS[r].name).join(', ') + '.');
  }
  if (state.skillPoints < def.cost) {
    throw new GameError('INSUFFICIENT_POINTS', def.name + ' costs ' + def.cost + ' skill points.');
  }
  const s = clone(state);
  s.skillPoints -= def.cost;
  s.skills.push(id);
  return finish(state, s, [ev('skill', 'Learned ' + def.name + '.')]);
}

function upgradeRoutes(state) {
  assertActive(state);
  if (!known(state, 'com_caravan')) {
    throw new GameError('LOCKED', 'Learn Caravan routes before upgrading them.');
  }
  const level = routeUpgradeLevel(state);
  const cost = routeUpgradeCost(state);
  if (state.skillPoints < cost) {
    throw new GameError('INSUFFICIENT_POINTS', 'The next Caravan route upgrade costs ' + cost + ' skill points.');
  }
  const s = clone(state);
  s.skillPoints -= cost;
  s.skills.push('com_route_upgrade_' + (level + 1));
  return finish(state, s, [ev('skill', 'Upgraded Caravan routes to level ' + (level + 1) + '.')]);
}

function expand(state, direction) {
  assertActive(state);
  if (!['north', 'east', 'south', 'west'].includes(direction)) {
    throw new GameError('BAD_DIRECTION', 'Choose north, east, south, or west to open new land.');
  }
  if (!known(state, 'com_caravan')) throw new GameError('LOCKED', 'Learn Caravan routes before expanding.');
  const horizontal = direction === 'east' || direction === 'west';
  const full = horizontal ? state.width >= MAX_SIZE : state.height >= MAX_SIZE;
  if (full) throw new GameError('MAX_SIZE', 'The map cannot grow past ' + MAX_SIZE + ' by ' + MAX_SIZE + '.');
  const cost = expansionCost(state);
  if (state.coins < cost) throw new GameError('INSUFFICIENT_COINS', 'Expanding costs ' + cost + ' coins.');

  const s = clone(state);
  s.coins -= cost;
  const directionSalt = { north: 1, east: 2, south: 3, west: 4 }[direction];
  const rand = rngFor(s, 3 + s.width * 31 + s.height * 127 + directionSalt);
  const weights = REGIONS[s.region].weights;
  const fresh = () => {
    const r = rand();
    const terrain = r < weights.fertile ? 'fertile' : (r < weights.fertile + weights.sand ? 'sand' : 'rock');
    const f = rand();
    let feature = null;
    if (f < 0.02 && terrain !== 'fertile') feature = 'spring';
    else if (f < 0.07 && terrain !== 'rock') feature = 'grove';
    else if (f < 0.12 && terrain !== 'fertile') feature = 'ruin';
    return { terrain: terrain, building: null, soil: startSoil(terrain), feature: feature };
  };
  if (direction === 'east') {
    for (let y = 0; y < s.height; y++) s.tiles.push(Object.assign({ x: s.width, y: y }, fresh()));
    s.width += 1;
  } else if (direction === 'south') {
    for (let x = 0; x < s.width; x++) s.tiles.push(Object.assign({ x: x, y: s.height }, fresh()));
    s.height += 1;
  } else if (direction === 'west') {
    s.tiles.forEach(t => { t.x += 1; });
    for (let y = 0; y < s.height; y++) s.tiles.push(Object.assign({ x: 0, y: y }, fresh()));
    s.width += 1;
    shiftForecast(s.forecast, 1, 0);
  } else {
    s.tiles.forEach(t => { t.y += 1; });
    for (let x = 0; x < s.width; x++) s.tiles.push(Object.assign({ x: x, y: 0 }, fresh()));
    s.height += 1;
    shiftForecast(s.forecast, 0, 1);
  }
  reindex(s);
  return finish(state, s, [ev('grow', 'New land opened to the ' + direction + '. The map is now ' + s.width + ' by ' + s.height + '.')], { replaceTiles: true });
}

function trade(state, action, resource, amount) {
  assertActive(state);
  if (RESOURCES.indexOf(resource) === -1) {
    throw new GameError('BAD_RESOURCE', 'Only food, water, materials, and goods can be traded.');
  }
  if (action !== 'buy' && action !== 'sell') throw new GameError('BAD_ACTION', 'Choose buy or sell.');
  const n = Math.floor(Number(amount));
  if (!(n >= 1 && n <= TRADE_LIMIT)) {
    throw new GameError('BAD_AMOUNT', 'Trade between 1 and ' + TRADE_LIMIT + ' at a time.');
  }
  const s = clone(state);
  const price = marketPrices(s)[resource];
  const remaining = marketRemaining(s)[resource][action];
  if (n > remaining) {
    throw new GameError('MARKET_FULL', remaining > 0
      ? 'Dunehold will only ' + (action === 'sell' ? 'take' : 'sell') + ' ' + remaining + ' more ' + resource + ' this season.'
      : 'Dunehold will not ' + (action === 'sell' ? 'take' : 'sell') + ' any more ' + resource + ' this season.');
  }
  let coins;
  let message;
  if (action === 'buy') {
    coins = price.buy * n;
    if (s.coins < coins) throw new GameError('INSUFFICIENT_COINS', 'That costs ' + coins + ' coins. You have ' + s.coins + '.');
    const room = storageCaps(s)[resource] - s[resource];
    if (n > room) throw new GameError('STORAGE_FULL', 'You only have room for ' + Math.max(0, room) + ' more ' + resource + '.');
    s.coins -= coins;
    s[resource] += n;
    s.marketBought[resource] = (s.marketBought[resource] || 0) + n;
    message = 'Bought ' + n + ' ' + resource + ' from Dunehold for ' + coins + ' coins.';
  } else {
    if (s[resource] < n) throw new GameError('INSUFFICIENT_STOCK', 'You only have ' + s[resource] + ' ' + resource + '.');
    coins = price.sell * n;
    s[resource] -= n;
    s.coins += coins;
    s.marketSold[resource] = (s.marketSold[resource] || 0) + n;
    message = 'Sold ' + n + ' ' + resource + ' to Dunehold for ' + coins + ' coins.';
  }
  return finish(state, s, [ev('trade', message)], {
    tradeLog: [{ season: state.season, action: action, resource: resource, amount: n, coins: coins }]
  });
}

// The engine only spends the coins. The server credits the XP wallet and
// enforces the daily limit.
function exchange(state, xp) {
  assertActive(state);
  const n = Math.floor(Number(xp));
  if (!(n >= 1 && n <= EXCHANGE_DAILY_XP_CAP)) {
    throw new GameError('BAD_AMOUNT', 'Exchange between 1 and ' + EXCHANGE_DAILY_XP_CAP + ' XP at a time.');
  }
  const cost = n * EXCHANGE_COINS_PER_XP;
  if (state.coins < cost) {
    throw new GameError('INSUFFICIENT_COINS', n + ' XP costs ' + cost + ' coins. You have ' + state.coins + '.');
  }
  const s = clone(state);
  s.coins -= cost;
  return finish(state, s, [ev('exchange', 'A caravan master carried ' + cost + ' coins to the wider world and returned ' + n + ' XP.')], { xpGain: n });
}

function prepare(state, kind) {
  assertActive(state);
  const f = state.forecast;
  if (!f) throw new GameError('NOTHING_TO_PREPARE', 'No danger is forecast this season.');
  const exact = forecastIsExact(state);
  const targets = [f.kind];
  if (f.extra && exact) targets.push(f.extra.kind);
  const which = kind || f.kind;
  if (targets.indexOf(which) === -1) throw new GameError('NOTHING_TO_PREPARE', 'That danger is not forecast.');
  if (state.prepared.indexOf(which) !== -1) throw new GameError('ALREADY_PREPARED', 'You have already prepared for that.');
  const cost = prepareCost(state);
  if (state.coins < cost) throw new GameError('INSUFFICIENT_COINS', 'Preparing costs ' + cost + ' coins.');
  const s = clone(state);
  s.coins -= cost;
  s.prepared.push(which);
  const verb = { sandstorm: 'Covered the crops and braced the row', drought: 'Began rationing water',
    heat: 'Hung shade and stored cool water', flash_flood: 'Dug trenches along the wetland',
    locust: 'Lit smoke fires and stored grain' }[which];
  return finish(state, s, [ev('prepare', verb + '. Losses from ' + DISASTER_NAMES[which].toLowerCase() + ' will be smaller.')]);
}

function choose(state, index) {
  assertActive(state);
  if (!state.pendingEvent) throw new GameError('NO_EVENT', 'Nothing is waiting for your decision.');
  const card = cardById(state.pendingEvent.id);
  const i = Math.floor(Number(index));
  if (!card || !(i >= 0 && i < card.options.length)) throw new GameError('BAD_OPTION', 'Choose one of the listed options.');
  const option = card.options[i];
  if (!canAfford(state, option.cost)) {
    throw new GameError('CANNOT_AFFORD', 'You cannot afford that: it needs ' + costText(option.cost) + '.');
  }
  const s = clone(state);
  const rand = rngFor(s, 900 + i);
  payCost(s, option.cost);
  let fx = option.effects;
  if (option.chance !== undefined) fx = rand() < option.chance ? option.win : option.lose;
  applyEffects(s, fx, rand);
  const result = effectText(fx || {});
  s.pendingEvent = null;
  return finish(state, s, [ev('event', card.title + ': ' + option.label + '.' + (result ? ' ' + result + '.' : ''))]);
}

function flushInfo(s) {
  const skilled = known(s, 'hyd_flush');
  return {
    coins: skilled ? 2 : FLUSH_BASE.coins,
    water: skilled ? 4 : FLUSH_BASE.water,
    relief: skilled ? 30 : FLUSH_BASE.relief
  };
}

function flush(state) {
  assertActive(state);
  if (state.salinity < 10) throw new GameError('NOT_SALTY', 'The wells are running clear.');
  const info = flushInfo(state);
  if (state.coins < info.coins || state.water < info.water) {
    throw new GameError('CANNOT_AFFORD', 'Flushing costs ' + info.water + ' water and ' + info.coins + ' coins.');
  }
  const s = clone(state);
  s.coins -= info.coins;
  s.water -= info.water;
  s.salinity = Math.max(0, s.salinity - info.relief);
  return finish(state, s, [ev('flush', 'Flushed the wells. The water tastes cleaner.')]);
}

function canal(state, x, y) {
  assertActive(state);
  if (!known(state, 'hyd_canal')) throw new GameError('LOCKED', 'Canals need the Canal digging skill.');
  const s = clone(state);
  const t = tileAt(s, x, y);
  if (!t) throw new GameError('OUT_OF_BOUNDS', 'That tile is off the map.');
  if (t.terrain !== 'sand' || t.building || t.feature) {
    throw new GameError('WRONG_TERRAIN', 'A canal needs bare sand with nothing on it.');
  }
  if (!fed(s, t)) throw new GameError('NO_WATER', 'The canal must start beside a well, cistern, or connected aqueduct.');
  if (s.coins < 10 || s.water < 4 || s.materials < 2) {
    throw new GameError('CANNOT_AFFORD', 'A canal costs 10 coins, 4 water, and 2 materials.');
  }
  s.coins -= 10;
  s.water -= 4;
  s.materials -= 2;
  t.terrain = 'fertile';
  t.soil = 35;
  return finish(state, s, [ev('canal', 'Dug a canal. The sand at column ' + (x + 1) + ', row ' + (y + 1) + ' is now fertile ground.')]);
}

function excavate(state, x, y) {
  assertActive(state);
  if (!known(state, 'civ_archive')) throw new GameError('LOCKED', 'Excavation needs the Stewards\u2019 archive skill.');
  const s = clone(state);
  const t = tileAt(s, x, y);
  if (!t) throw new GameError('OUT_OF_BOUNDS', 'That tile is off the map.');
  if (t.feature !== 'ruin') throw new GameError('NO_RUIN', 'There is no ruin to excavate there.');
  if (s.coins < 6 || s.materials < 2) throw new GameError('CANNOT_AFFORD', 'Excavation costs 6 coins and 2 materials.');
  s.coins -= 6;
  s.materials -= 2;
  const rand = mulberry32((s.seed ^ Math.imul(x + 1, 40503) ^ Math.imul(y + 1, 9973)) >>> 0);
  const roll = rand();
  let text;
  if (roll < 0.25) { s.skillPoints += 2; text = 'Scrolls of old craft: +2 skill points.'; }
  else if (roll < 0.45) { s.goods = Math.min(storageCaps(s).goods, s.goods + 6); text = 'Fine pottery: +6 goods.'; }
  else if (roll < 0.65) { s.materials += 12; text = 'Cut stone: +12 materials.'; }
  else if (roll < 0.85) { s.coins += 30; text = 'Old coins: +30 coins.'; }
  else if (roll < 0.95) { s.morale = Math.min(100, s.morale + 12); text = 'A mural lifts the spirits: +12 morale.'; }
  else { s.skillPoints += 1; s.coins += 20; text = 'A scholar\u2019s cache: +1 skill point and +20 coins.'; }
  t.feature = null;
  s.stats.excavated = (s.stats.excavated || 0) + 1;
  return finish(state, s, [ev('excavate', 'Excavated a ruin at column ' + (x + 1) + ', row ' + (y + 1) + '. ' + text)]);
}

function festivalReady(s) {
  if (countBuilding(s, 'plaza') < 1) return false;
  return s.season - (s.stats.lastFestival || -99) >= FESTIVAL_COOLDOWN;
}

function festival(state) {
  assertActive(state);
  if (countBuilding(state, 'plaza') < 1) throw new GameError('NO_PLAZA', 'A festival needs a plaza.');
  const last = state.stats.lastFestival || -99;
  if (state.season - last < FESTIVAL_COOLDOWN) {
    throw new GameError('TOO_SOON', 'The next festival can be held in ' + (FESTIVAL_COOLDOWN - (state.season - last)) + ' seasons.');
  }
  if (state.food < 8 || state.water < 4) throw new GameError('CANNOT_AFFORD', 'A festival needs 8 food and 4 water.');
  const s = clone(state);
  s.food -= 8;
  s.water -= 4;
  s.morale = Math.min(100, s.morale + 10);
  addModifier(s, 'festival_glow', 2);
  s.stats.festivals = (s.stats.festivals || 0) + 1;
  s.stats.lastFestival = s.season;
  return finish(state, s, [ev('festival', 'The plaza filled with music. Morale rose by 10.')]);
}

function caravanCapacity(s) {
  return CARAVAN_BASE_CAPACITY + routeUpgradeLevel(s) * 2 + (known(s, 'com_roads') ? 4 : 0);
}

function caravanSlots(s) {
  return 1 + Math.floor(routeUpgradeLevel(s) / 3) + (known(s, 'com_roads') ? 1 : 0);
}

function sendCaravan(state, resource, amount) {
  assertActive(state);
  if (!known(state, 'com_caravan')) throw new GameError('LOCKED', 'Caravans need the Caravan routes skill.');
  if (RESOURCES.indexOf(resource) === -1) throw new GameError('BAD_RESOURCE', 'Choose food, water, materials, or goods.');
  const n = Math.floor(Number(amount));
  const capacity = caravanCapacity(state);
  if (!(n >= 1 && n <= capacity)) throw new GameError('BAD_AMOUNT', 'A caravan carries 1 to ' + capacity + ' units.');
  if (state.caravans.length >= caravanSlots(state)) {
    throw new GameError('NO_SLOT', 'Your caravans are all on the road.');
  }
  if (state[resource] < n) throw new GameError('INSUFFICIENT_STOCK', 'You only have ' + state[resource] + ' ' + resource + '.');
  const s = clone(state);
  s[resource] -= n;
  const trip = known(s, 'com_roads') ? 1 : 2;
  s.caravans.push({ resource: resource, amount: n, returnSeason: s.season + trip, hazards: 0 });
  return finish(state, s, [ev('caravan', 'A caravan set out with ' + n + ' ' + resource + '. It should return in ' + trip + ' seasons.')]);
}

/* ---------- board lifecycle: endless and archive ---------- */

// A won oasis can be carried on forever instead of stopping. This never fires on its own:
// the player chooses it. Endless play keeps getting harder every 10 seasons past victory
// (see effectivePressure) so a long endless run stays a real test rather than a victory lap.
function goEndless(state) {
  if (state.status !== 'won') {
    throw new GameError('NOT_WON', 'Only an oasis that has reached its victory season can carry on without end.');
  }
  const s = clone(state);
  s.status = 'active';
  s.stats.endless = true;
  return finish(state, s, [ev('endless', 'The settlement chooses to carry on. There is no end season now, only whatever the desert brings next.')]);
}

// Archiving freezes a completed oasis for good. The server uses this moment to release the
// board's claim on being the player's primary oasis, so a game created afterward can claim it.
function archive(state) {
  if (state.status !== 'won' && state.status !== 'lost') {
    throw new GameError('NOT_OVER', 'Only a finished oasis (won or lost) can be archived.');
  }
  const s = clone(state);
  s.status = 'archived';
  s.stats.archivedAt = s.season;
  return finish(state, s, [ev('archive', 'The oasis is archived. Its story is complete and it can no longer be changed.')]);
}

/* ---------- the season ---------- */

function applyMilestones(s, ctx, events) {
  MILESTONES.forEach(m => {
    if (s.milestones.indexOf(m.id) !== -1) return;
    if (!m.check(s, ctx)) return;
    s.milestones.push(m.id);
    const r = m.reward || {};
    if (r.skillPoints) s.skillPoints += r.skillPoints;
    if (r.coins) s.coins += r.coins;
    if (r.goods) s.goods = Math.min(storageCaps(s).goods, s.goods + r.goods);
    if (r.morale) s.morale = Math.min(100, s.morale + r.morale);
    events.push(ev('milestone', 'Milestone: ' + m.title + '. ' + effectText(r) + '.'));
  });
}

function endSeason(state) {
  assertActive(state);
  const before = state;
  const s = clone(state);
  const events = [];
  const rand = rngFor(s, 1);
  const ys = yearSeason(s.season);

  // 0. An event card left alone takes its ignore effects.
  if (s.pendingEvent) {
    const card = cardById(s.pendingEvent.id);
    if (card) {
      applyEffects(s, card.ignore, rand);
      const text = effectText(card.ignore || {});
      events.push(ev('event', card.title + ': you let the matter pass.' + (text ? ' ' + text + '.' : '')));
    }
    s.pendingEvent = null;
  }

  // 1. Harvest and workshops.
  const harvest = production(s);
  s.food += harvest.food;
  s.water += harvest.water;
  s.materials += harvest.materials;
  let goodsMade = 0;
  for (let i = 0; i < countBuilding(s, 'workshop'); i++) {
    const used = Math.min(2, s.materials);
    s.materials -= used;
    goodsMade += used;
  }
  for (let i = 0; i < countBuilding(s, 'press'); i++) {
    const used = Math.min(4, s.food);
    s.food -= used;
    goodsMade += Math.floor(used / 2);
  }
  s.goods += goodsMade;
  events.push(ev('harvest', 'Harvest brought in ' + harvest.food + ' food, ' + harvest.water + ' water' +
    (harvest.materials ? ', ' + harvest.materials + ' materials' : '') +
    (goodsMade ? ', and crafted ' + goodsMade + ' goods.' : '.')));

  // 2. The danger the player was warned about.
  const forecast = s.forecast;
  const prepared = s.prepared.slice();
  let lost = 0;
  let savedCrops = 0;
  let disasterKind = null;
  if (forecast) {
    disasterKind = forecast.kind;
    const hits = [forecast].concat(forecast.extra ? [forecast.extra] : []);
    hits.forEach(h => {
      const hit = resolveDisaster(s, h, rand, s.season, prepared.indexOf(h.kind) !== -1);
      lost += hit.lost;
      savedCrops += hit.savedCrops;
      hit.events.forEach(e => events.push(e));
    });
    s.stats.disastersSurvived = (s.stats.disastersSurvived || 0) + 1;
    if (lost === 0) s.stats.cleanDisasters = (s.stats.cleanDisasters || 0) + 1;
  }

  // 3. Soil. Gardens wear it down, empty land recovers it, and worn-out ground turns to sand.
  const recovery = known(s, 'eco_cover') ? 3 : 1;
  s.tiles.forEach(t => {
    if (t.building === 'garden') {
      t.soil = Math.max(0, t.soil - (known(s, 'agr_rotation') ? 1 : (known(s, 'eco_soilcare') ? 2 : 4)));
      if (t.soil === 0 && t.terrain === 'fertile') {
        events.push(ev('soil', 'The soil gave out at column ' + (t.x + 1) + ', row ' + (t.y + 1) + '. The garden is lost and the ground turns to sand.'));
        t.building = null;
        t.terrain = 'sand';
        lost++;
      }
    } else if (t.building === 'palm') {
      t.soil = Math.max(0, t.soil - (known(s, 'agr_selective') ? 0 : 1));
    } else if (!t.building && (t.terrain === 'fertile' || t.terrain === 'wetland' || t.terrain === 'sand')) {
      const seedBonus = known(s, 'eco_seedbank') && (t.terrain === 'fertile' || t.terrain === 'wetland') ? 2 : 0;
      const compostBonus = known(s, 'agr_compost') ? 1 : 0;
      t.soil = Math.min(100, t.soil + recovery + seedBonus + compostBonus);
    }
  });

  // 4. Salt creeps into the wells.
  const wells = s.tiles.filter(t => t.building === 'well' && t.feature !== 'spring').length;
  if (wells > 0) {
    s.salinity += 1 + (ys === 'Summer' ? 1 : 0) + (known(s, 'hyd_deepwells') ? 1 : 0);
  }
  s.salinity = Math.min(100, Math.max(0, s.salinity));

  // 5. Upkeep. People eat and drink.
  s.food -= s.population;
  s.water -= thirst(s);
  const shortageMoraleLoss = known(s, 'civ_clinic') ? 3 : 6;
  let short = false;
  if (s.food < 0) {
    s.food = 0; s.morale -= shortageMoraleLoss; short = true;
    events.push(ev('shortage', 'Food ran short. Morale fell.'));
  }
  if (s.water < 0) {
    s.water = 0; s.morale -= shortageMoraleLoss; short = true;
    events.push(ev('shortage', 'Water ran short. Morale fell.'));
  }

  // 6. Storage limits. What cannot be stored is lost.
  const caps = storageCaps(s);
  RESOURCES.forEach(r => {
    if (s[r] > caps[r]) {
      const spilled = s[r] - caps[r];
      s[r] = caps[r];
      if (r === 'food' || r === 'water') {
        events.push(ev('spoilage', spilled + ' ' + r + ' ' + (r === 'food' ? 'spoiled' : 'evaporated') + ' for lack of storage.'));
      }
    }
  });

  // 7. Morale from shelter, shade, health, and spirit.
  let moraleDelta = 0;
  if (!short) {
    moraleDelta += 2 + (known(s, 'civ_sanitation') && !forecast ? 1 : 0);
  }
  const capacity = housingCapacity(s);
  if (s.population > capacity) {
    moraleDelta -= 3;
    events.push(ev('shortage', 'Too many people for the shelter. Morale fell.'));
  }
  const cover = shadeCover(s);
  if (cover >= s.population) moraleDelta += ys === 'Summer' ? 0 : 1;
  else if (cover * 2 < s.population) moraleDelta -= ys === 'Summer' ? 3 : 1;
  const hasClinic = countBuilding(s, 'clinic') > 0;
  if (hasClinic) moraleDelta += 1;
  if (hasMod(s, 'fever') && !hasClinic) {
    moraleDelta -= 2;
    events.push(ev('fever', 'Fever lingers in the tents. Morale fell.'));
  }
  if (hasMod(s, 'festival_glow')) moraleDelta += 3;
  moraleDelta += countBuilding(s, 'caravanserai') > 0 ? 1 : 0;
  if (hasPerk(s, 'great_cistern')) moraleDelta += 1;
  s.morale = Math.max(0, Math.min(100, s.morale + moraleDelta));

  // 8. People come and go.
  if (s.population > capacity) {
    s.population -= 1;
    events.push(ev('people', 'A family left because there was no room.'));
  } else if (s.morale < 25 && s.population > 1) {
    s.population -= 1;
    events.push(ev('people', 'A family left the oasis.'));
  } else if (!short && s.morale >= 55 && s.population < capacity && s.food >= s.population + 4 &&
    s.water >= thirst(s) + 2) {
    const boom = s.morale >= 80 && s.food >= s.population * 3 && capacity - s.population >= 2 ? 2 : 1;
    s.population += boom;
    events.push(ev('people', boom === 1 ? 'A family settled at the oasis.' : 'Two families settled at the oasis.'));
  }
  s.stats.peakPopulation = Math.max(s.stats.peakPopulation || 0, s.population);
  s.stats.calmStreak = short ? 0 : (s.stats.calmStreak || 0) + 1;
  if (short) s.stats.shortages = (s.stats.shortages || 0) + 1;

  // 9. Caravans on the road.
  const remaining = [];
  s.caravans.forEach(c => {
    if (forecast && (forecast.kind === 'sandstorm' || forecast.kind === 'heat' || forecast.kind === 'drought')) c.hazards += 1;
    // A caravan sent for N seasons is home when season (sent + N) begins.
    if (c.returnSeason > s.season + 1) {
      remaining.push(c);
      return;
    }
    const price = MARKET_BASE[c.resource];
    let payout = Math.floor(c.amount * price * 1.4);
    const risk = 0.12 + c.hazards * 0.2;
    if (rand() < risk) {
      payout = Math.floor(payout / 2);
      events.push(ev('caravan', 'The caravan was caught in bad weather and came home with only ' + payout + ' coins.'));
    } else {
      events.push(ev('caravan', 'The caravan returned safely with ' + payout + ' coins.'));
    }
    s.coins += payout;
    s.stats.caravansHome = (s.stats.caravansHome || 0) + 1;
  });
  s.caravans = remaining;

  // 10. Skill points, then milestones.
  s.skillPoints += 1 + (forecast && lost === 0 ? 1 : 0) + (known(s, 'civ_school') ? 1 : 0);
  applyMilestones(s, { disaster: disasterKind, lost: lost, shortage: short, savedCrops: savedCrops }, events);

  // 11. Game over?
  if (s.morale <= 0 || s.population <= 0) {
    s.morale = 0;
    s.status = 'lost';
    events.push(ev('end', 'Morale collapsed. The oasis has fallen.'));
  }

  // 12. Next season.
  s.lastDisaster = forecast ? forecast.kind : null;
  s.season += 1;
  s.prepared = [];
  s.marketSold = {};
  s.marketBought = {};
  s.modifiers = s.modifiers.filter(m => m.until >= s.season);
  if (!s.stats.endless && s.status === 'active' && s.season > VICTORY_SEASON) {
    if ((s.stats.peakPopulation || 0) >= WIN_POPULATION) {
      s.status = 'won';
      s.stats.wonOnce = true;
      events.push(ev('victory', 'The oasis endured ' + VICTORY_SEASON + ' seasons. The spring is protected and the settlement has become a lasting home. It can now be archived or carried on without end.'));
    } else {
      s.status = 'lost';
      events.push(ev('end', 'Fifty seasons passed, but the settlement never grew into a home. It needed at least ' + WIN_POPULATION + ' people at some point.'));
    }
  }
  if (s.status === 'active') {
    s.forecast = rollForecast(rngFor(s, 2), s);
    events.push(ev('forecast', 'Next season: ' + describeForecast(publicForecast(s))));
    const drawChance = 0.4 + (countBuilding(s, 'caravanserai') > 0 ? 0.1 : 0) + (known(s, 'com_hospitality') ? 0.1 : 0);
    const cardRand = rngFor(s, 5);
    if (s.season >= 2 && cardRand() < drawChance) {
      s.pendingEvent = drawCard(s, cardRand);
      if (s.pendingEvent) {
        const card = cardById(s.pendingEvent.id);
        events.push(ev('event', 'A matter awaits you: ' + card.title + '.'));
      }
    }
  } else {
    s.forecast = null;
  }

  return finish(before, s, events);
}

/* ---------- score, progress, and catalog ---------- */

function scoreOf(s) {
  const st = s.stats || {};
  return Math.max(0, (s.season - 1) * 10 + s.population * 6 + (s.milestones || []).length * 40 +
    s.skills.length * 2 + (s.status === 'won' ? 400 : 0) + (st.cleanDisasters || 0) * 8);
}

function milestoneProgress(s) {
  return MILESTONES.map(m => ({
    id: m.id, title: m.title, desc: m.desc,
    reward: effectText(m.reward || {}), done: (s.milestones || []).indexOf(m.id) !== -1
  }));
}

function catalog() {
  const regions = {};
  Object.keys(REGIONS).forEach(id => {
    regions[id] = { name: REGIONS[id].name, desc: REGIONS[id].desc, unlock: REGIONS[id].unlock };
  });
  return {
    buildings: BUILDINGS,
    skills: SKILLS,
    skillBranches: SKILL_BRANCHES,
    terrainLabels: TERRAIN_LABEL,
    featureLabels: FEATURE_LABEL,
    regions: regions,
    resources: RESOURCES,
    yearSeasons: YEAR_SEASONS,
    startSize: START_SIZE,
    maxSize: MAX_SIZE,
    expandCost: EXPAND_COST,
    tradeLimit: TRADE_LIMIT,
    victorySeason: VICTORY_SEASON,
    winPopulation: WIN_POPULATION,
    exchangeCoinsPerXp: EXCHANGE_COINS_PER_XP,
    exchangeDailyXpCap: EXCHANGE_DAILY_XP_CAP,
    festivalCooldown: FESTIVAL_COOLDOWN,
    marketBase: MARKET_BASE,
    wonders: WONDERS,
    wonderPoints: WONDER_POINTS,
    routeUpgradeBaseCost: ROUTE_UPGRADE_BASE_COST,
    routeUpgradeExpansionDiscount: ROUTE_UPGRADE_EXPANSION_DISCOUNT,
    routeUpgradeMaxExpansionDiscount: ROUTE_UPGRADE_MAX_EXPANSION_DISCOUNT
  };
}

export {
  GameError,
  START_SIZE,
  MAX_SIZE,
  VICTORY_SEASON,
  WIN_POPULATION,
  EXCHANGE_COINS_PER_XP,
  EXCHANGE_DAILY_XP_CAP,
  threatStep,
  statusForSeason,
  seasonInfo,
  normalizeState,
  routeUpgradeLevel,
  routeUpgradeCost,
  buildingCost,
  buildingMaterials,
  expansionCost,
  prepareCost,
  housingCapacity,
  storageCaps,
  marketDepth,
  marketRemaining,
  caravanCapacity,
  caravanSlots,
  flushInfo,
  publicForecast,
  eventView,
  milestoneProgress,
  scoreOf,
  createGame,
  build,
  demolish,
  learn,
  upgradeRoutes,
  expand,
  trade,
  exchange,
  prepare,
  choose,
  flush,
  canal,
  excavate,
  festival,
  festivalReady,
  sendCaravan,
  endSeason,
  marketPrices,
  describeForecast,
  production,
  thirst,
  shadeCover,
  catalog,
  effectivePressure,
  goEndless,
  archive
};
