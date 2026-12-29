'use strict';

/*
 * Oasis Steward: pure game rules.
 *
 * Nothing here touches the network, the disk, or the database. Every action
 * takes a state and returns a new state (the input is never mutated) plus the
 * changes it made, so db.js can persist just the diff.
 */

const START_SIZE = 7;
const MAX_SIZE = 16;
const EXPAND_COST = 40;
const TRADE_LIMIT = 20;
const VICTORY_SEASON = 50;
const ROUTE_UPGRADE_BASE_COST = 3;
const ROUTE_UPGRADE_EXPANSION_DISCOUNT = 2;
const ROUTE_UPGRADE_MAX_EXPANSION_DISCOUNT = 20;

function threatStep(season) {
  return Math.min(4, Math.max(0, Math.floor((Number(season) - 1) / 10)));
}

function statusForSeason(status, season) {
  return status === 'active' && Number(season) > VICTORY_SEASON ? 'won' : status;
}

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

const TERRAIN_LABEL = {
  core: 'Oasis core',
  wetland: 'Wetland edge',
  fertile: 'Fertile soil',
  sand: 'Sand',
  rock: 'Rock'
};

const BUILDINGS = {
  well: {
    name: 'Well', cost: 15, terrain: ['core', 'wetland'], skill: null,
    desc: 'Draws 4 water each season.'
  },
  cistern: {
    name: 'Cistern', cost: 10, terrain: ['rock', 'sand'], skill: 'hyd_cistern',
    desc: 'Adds 2 water each season and softens drought. Reservoir lining adds 1 more water.'
  },
  aqueduct: {
    name: 'Aqueduct', cost: 12, terrain: ['rock', 'sand'], skill: 'hyd_aqueduct',
    desc: 'Adds 2 water each season when connected to a well, cistern, or another aqueduct.'
  },
  irrigation: {
    name: 'Irrigation', cost: 6, terrain: ['fertile', 'wetland'], skill: 'hyd_drip',
    desc: 'Gardens beside it yield +1 food when the irrigation is connected to a well, cistern, or aqueduct.'
  },
  garden: {
    name: 'Garden', cost: 8, terrain: ['fertile', 'wetland'], skill: null,
    desc: 'Yields 3 food. Wears down soil quickly.'
  },
  palm: {
    name: 'Date palm', cost: 6, terrain: ['fertile', 'sand'], skill: null,
    desc: 'Yields 2 food. Gentle on soil.'
  },
  windbreak: {
    name: 'Windbreak', cost: 8, terrain: ['sand', 'rock'], skill: 'eco_windbreak',
    desc: 'Shelters the tiles east of it in its row from sandstorms.'
  },
  roost: {
    name: 'Bird roost', cost: 6, terrain: ['fertile', 'sand'], skill: 'eco_roost',
    desc: 'Birds keep locusts off crops on adjacent tiles.'
  },
  granary: {
    name: 'Granary', cost: 12, terrain: ['rock', 'fertile', 'sand'], skill: 'com_granary',
    desc: 'Protects up to 3 food per granary from locusts.'
  }
};

const SKILLS = {
  hyd_cistern: { name: 'Cisterns', branch: 'Hydrology', cost: 2, requires: [], desc: 'Unlocks cisterns.' },
  hyd_drip: { name: 'Drip irrigation', branch: 'Hydrology', cost: 3, requires: ['hyd_cistern'], desc: 'Unlocks irrigation.' },
  hyd_reservoir: { name: 'Reservoir lining', branch: 'Hydrology', cost: 4, requires: ['hyd_drip'], desc: 'Cisterns produce 1 extra water each season.' },
  hyd_conserve: { name: 'Water conservation', branch: 'Hydrology', cost: 5, requires: ['hyd_reservoir'], desc: 'The oasis uses 1 less water for people each season.' },
  hyd_aqueduct: { name: 'Stone aqueducts', branch: 'Hydrology', cost: 5, requires: ['hyd_reservoir', 'eng_masonry'], desc: 'Unlocks aqueducts, which extend waterworks through connected tiles.' },
  hyd_reclaim: { name: 'Water reclamation', branch: 'Hydrology', cost: 6, requires: ['hyd_aqueduct', 'civ_sanitation'], desc: 'Aqueducts produce 1 extra water each season.' },

  eco_windbreak: { name: 'Windbreaks', branch: 'Ecology', cost: 2, requires: [], desc: 'Unlocks windbreaks.' },
  eco_roost: { name: 'Bird roosts', branch: 'Ecology', cost: 2, requires: ['eco_windbreak'], desc: 'Unlocks bird roosts.' },
  eco_cover: { name: 'Cover crops', branch: 'Ecology', cost: 3, requires: ['eco_roost'], desc: 'Empty land recovers soil three times faster.' },
  eco_soilcare: { name: 'Soil stewardship', branch: 'Ecology', cost: 4, requires: ['eco_cover'], desc: 'Gardens wear down soil more slowly.' },
  eco_seedbank: { name: 'Community seed bank', branch: 'Ecology', cost: 5, requires: ['eco_soilcare', 'agr_rotation'], desc: 'Empty fertile and wetland tiles recover soil faster.' },
  eco_pollinators: { name: 'Pollinator corridors', branch: 'Ecology', cost: 5, requires: ['eco_roost', 'agr_selective'], desc: 'Gardens and date palms produce 1 extra food.' },

  com_caravan: { name: 'Caravan routes', branch: 'Commerce', cost: 2, requires: [], desc: 'Improves resource sale prices and opens new land.' },
  com_granary: { name: 'Granaries', branch: 'Commerce', cost: 3, requires: ['com_caravan'], desc: 'Unlocks granaries.' },
  com_storehouse: { name: 'Storehouse craft', branch: 'Commerce', cost: 4, requires: ['com_granary', 'eng_masonry'], desc: 'Each granary protects 2 more food from locusts.' },
  com_market: { name: 'Market charter', branch: 'Commerce', cost: 5, requires: ['com_storehouse'], desc: 'Improves sale rates by another 10%.' },
  com_ledger: { name: 'Trade ledger', branch: 'Commerce', cost: 5, requires: ['com_market', 'eng_tools'], desc: 'Careful purchasing reduces each unit price by 1 XP (minimum 1).' },

  eng_masonry: { name: 'Stone masonry', branch: 'Engineering', cost: 3, requires: ['hyd_cistern', 'com_caravan'], desc: 'Skilled builders reduce the cost of cisterns, aqueducts, and granaries by 2 XP.' },
  eng_tools: { name: 'Workshop tools', branch: 'Engineering', cost: 4, requires: ['eng_masonry', 'eco_cover'], desc: 'Better tools make gardens and date palms produce 1 extra food.' },
  eng_floodworks: { name: 'Floodworks', branch: 'Engineering', cost: 5, requires: ['eng_masonry', 'hyd_reservoir'], desc: 'Drainage cuts flash-flood building damage by 20 percentage points.' },
  eng_maintenance: { name: 'Preventive maintenance', branch: 'Engineering', cost: 6, requires: ['eng_tools', 'eng_floodworks'], desc: 'Prepared structures are less likely to be lost in storms and floods.' },
  eng_machinery: { name: 'Water-lifting machinery', branch: 'Engineering', cost: 7, requires: ['hyd_aqueduct', 'eng_maintenance'], desc: 'Connected aqueducts produce 1 additional water.' },

  agr_rotation: { name: 'Crop rotation', branch: 'Agriculture', cost: 3, requires: ['eco_cover'], desc: 'Gardens use 1 less soil each season.' },
  agr_seed: { name: 'Selective seed saving', branch: 'Agriculture', cost: 4, requires: ['agr_rotation', 'eco_soilcare'], desc: 'Fertile soil sustains full crop yields down to 20 soil.' },
  agr_selective: { name: 'Desert-adapted cultivars', branch: 'Agriculture', cost: 5, requires: ['agr_seed', 'eng_tools'], desc: 'Date palms use less soil and handle poor ground better.' },
  agr_horticulture: { name: 'Intensive horticulture', branch: 'Agriculture', cost: 6, requires: ['agr_selective', 'hyd_drip'], desc: 'Irrigated gardens gain another food per harvest.' },
  agr_compost: { name: 'Compost practice', branch: 'Agriculture', cost: 6, requires: ['agr_rotation', 'com_storehouse'], desc: 'Unbuilt fertile, wetland, and sand tiles recover soil faster.' },

  civ_sanitation: { name: 'Clean water standards', branch: 'Civic life', cost: 4, requires: ['hyd_conserve', 'eng_masonry'], desc: 'Reliable water and clean storage restore 1 extra morale in calm seasons.' },
  civ_school: { name: 'Stewardship school', branch: 'Civic life', cost: 5, requires: ['com_ledger', 'agr_selective'], desc: 'Training earns 1 extra skill point each season.' },
  civ_clinic: { name: 'Field clinic', branch: 'Civic life', cost: 6, requires: ['civ_sanitation', 'eco_pollinators'], desc: 'A food or water shortage costs 3 morale instead of 6.' },
  civ_council: { name: 'Settlement council', branch: 'Civic life', cost: 7, requires: ['civ_school', 'civ_clinic'], desc: 'The oasis can grow to 16 people instead of 12.' }
};

class GameError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'GameError';
    this.code = code;
  }
}

/* ---------- helpers ---------- */

function own(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function ev(kind, message) {
  return { kind: kind, message: message };
}

function clone(state) {
  return JSON.parse(JSON.stringify(state));
}

function tileAt(state, x, y) {
  return state.tiles.find(t => t.x === x && t.y === y) || null;
}

function neighbors(state, x, y) {
  return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
    .map(p => tileAt(state, p[0], p[1]))
    .filter(t => t !== null);
}

function known(state, skillId) {
  return state.skills.indexOf(skillId) !== -1;
}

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

function fed(state, tile, connectedAqueductsCache) {
  const connected = connectedAqueductsCache || connectedAqueducts(state);
  return neighbors(state, tile.x, tile.y).some(n => n.building === 'well' || n.building === 'cistern' ||
    (n.building === 'aqueduct' && connected[n.x + ',' + n.y]));
}

function assertActive(state) {
  if (state.status !== 'active') {
    throw new GameError('GAME_OVER', 'The oasis has fallen. Start a new game.');
  }
}

function startSoil(terrain) {
  if (terrain === 'fertile' || terrain === 'wetland') return 80;
  if (terrain === 'sand') return 40;
  return 0;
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

// Builds the result object every action returns. changedTiles is a diff so
// the database only writes what moved.
function finish(before, after, events, extra) {
  const replaceTiles = !!(extra && extra.replaceTiles);
  const changedTiles = replaceTiles ? after.tiles : after.tiles.filter(t => {
    const o = tileAt(before, t.x, t.y);
    return !o || o.terrain !== t.terrain || o.building !== t.building || o.soil !== t.soil;
  });
  const newSkills = after.skills.filter(id => before.skills.indexOf(id) === -1);
  const tagged = events.map(e => ({ season: before.season, kind: e.kind, message: e.message }));
  const resultExtra = extra ? Object.assign({}, extra) : {};
  delete resultExtra.replaceTiles;
  return Object.assign({ state: after, events: tagged, changedTiles: changedTiles, newSkills: newSkills, tradeLog: [] }, resultExtra);
}

/* ---------- map and game creation ---------- */

function pickTerrain(rand, dist) {
  if (dist === 0) return 'core';
  if (dist < 2) return rand() < 0.5 ? 'wetland' : 'fertile';
  const r = rand();
  if (r < 0.45) return 'fertile';
  if (r < 0.8) return 'sand';
  return 'rock';
}

function createGame(name, seed) {
  const rand = mulberry32(seed);
  const c = (START_SIZE - 1) / 2;
  const tiles = [];
  for (let y = 0; y < START_SIZE; y++) {
    for (let x = 0; x < START_SIZE; x++) {
      const dist = Math.max(Math.abs(x - c), Math.abs(y - c));
      const terrain = pickTerrain(rand, dist);
      tiles.push({ x: x, y: y, terrain: terrain, building: null, soil: startSoil(terrain) });
    }
  }
  const state = {
    id: null, name: name, seed: seed, season: 1,
    width: START_SIZE, height: START_SIZE,
    food: 16, water: 20, coins: 0, morale: 70, population: 6,
    skillPoints: 0, skills: [], forecast: null, lastDisaster: null,
    status: 'active', version: 0, tiles: tiles
  };
  // Season 1 is calm. The spring well is free.
  state.tiles.find(t => t.terrain === 'core').building = 'well';
  return state;
}

/* ---------- production and market ---------- */

function production(s) {
  let food = 0;
  let water = 0;
  const waterworks = connectedAqueducts(s);
  s.tiles.forEach(t => {
    if (t.building === 'well') water += 4;
    if (t.building === 'cistern') water += known(s, 'hyd_reservoir') ? 3 : 2;
    if (t.building === 'aqueduct' && waterworks[t.x + ',' + t.y]) {
      water += 2 + (known(s, 'hyd_reclaim') ? 1 : 0) + (known(s, 'eng_machinery') ? 1 : 0);
    }
    const poorSoilLimit = (t.building === 'palm' && known(s, 'agr_selective')) ||
      (t.building === 'garden' && known(s, 'agr_seed')) ? 20 : 30;
    const factor = t.soil < poorSoilLimit ? 0.5 : 1;
    if (t.building === 'garden') {
      let yieldFood = 3 + (known(s, 'eng_tools') ? 1 : 0) + (known(s, 'eco_pollinators') ? 1 : 0);
      if (neighbors(s, t.x, t.y).some(n => n.building === 'irrigation' && fed(s, n, waterworks))) yieldFood += 1;
      if (known(s, 'agr_horticulture') && neighbors(s, t.x, t.y).some(n => n.building === 'irrigation' && fed(s, n, waterworks))) yieldFood += 1;
      food += Math.round(yieldFood * factor);
    }
    if (t.building === 'palm') food += Math.round((2 + (known(s, 'eng_tools') ? 1 : 0) +
      (known(s, 'eco_pollinators') ? 1 : 0) + (known(s, 'agr_selective') ? 1 : 0)) * factor);
  });
  return { food: food, water: water };
}

function marketPrices(state) {
  const base = { food: 3, water: 4 };
  const out = {};
  ['food', 'water'].forEach(r => {
    // A disaster that hit a resource makes the partner pay more and charge more for it.
    const scarce = (r === 'food' && state.lastDisaster === 'locust') ||
                   (r === 'water' && state.lastDisaster === 'drought');
    const buy = Math.round(base[r] * (scarce ? 1.5 : 1));
    let sell = Math.max(1, Math.floor(buy * 0.7));
    // Round upward so the skill has a visible benefit at the small prices used here.
    if (known(state, 'com_caravan')) {
      sell = Math.ceil(sell * (1.2 + routeUpgradeLevel(state) * 0.05) * (known(state, 'com_market') ? 1.1 : 1));
    }
    if (known(state, 'com_ledger')) out[r] = { buy: Math.max(1, buy - 1), sell: sell };
    else out[r] = { buy: buy, sell: sell };
  });
  return out;
}

/* ---------- forecast ---------- */

function describeForecast(f) {
  if (!f) return 'Calm skies expected.';
  if (f.kind === 'sandstorm') {
    return 'Sandstorm forecast along row ' + (f.row + 1) + '. Windbreaks shelter the tiles east of them in that row.';
  }
  if (f.kind === 'drought') return 'Drought forecast. Water will fall short unless cisterns are ready.';
  if (f.kind === 'flash_flood') return 'Flash flood forecast. Buildings on or beside wetland are at risk.';
  if (f.kind === 'locust') {
    return 'Locust swarm gathering near column ' + (f.start.x + 1) + ', row ' + (f.start.y + 1) +
      '. Bird roosts beside crops keep it off, and granaries protect stored food.';
  }
  return 'Unknown weather.';
}

function rollForecast(rand, season, width, height) {
  const calmChance = Math.max(0.13, 0.25 - threatStep(season) * 0.03);
  if (season < 3 || rand() < calmChance) return null;
  const kinds = ['sandstorm', 'drought', 'flash_flood', 'locust'];
  const kind = kinds[randInt(rand, kinds.length)];
  if (kind === 'sandstorm') return { kind: kind, row: randInt(rand, height) };
  if (kind === 'locust') {
    return { kind: kind, start: { x: randInt(rand, width), y: randInt(rand, height) } };
  }
  return { kind: kind };
}

/* ---------- disasters ---------- */

function resolveDisaster(s, f, rand, season) {
  const events = [];
  let lost = 0;
  const pressure = threatStep(season);
  const label = b => BUILDINGS[b].name;

  if (f.kind === 'sandstorm') {
    events.push(ev('disaster', 'Sandstorm swept row ' + (f.row + 1) + '.'));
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
      const stormRisk = 0.3 + pressure * 0.05 - (known(s, 'eng_maintenance') ? 0.1 : 0);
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
    const cisterns = s.tiles.filter(t => t.building === 'cistern').length;
    const loss = Math.max(0, 6 + pressure * 2 - 2 * cisterns);
    s.water -= loss;
    events.push(ev('disaster', cisterns
      ? 'Drought dried up ' + loss + ' water. Cisterns softened the blow.'
      : 'Drought dried up ' + loss + ' water.'));
  } else if (f.kind === 'flash_flood') {
    events.push(ev('disaster', 'Flash flood ran across the low ground near the wetland.'));
    s.tiles.forEach(t => {
      if (!t.building || t.building === 'well') return;
      const low = t.terrain === 'wetland' || neighbors(s, t.x, t.y).some(n => n.terrain === 'wetland');
      let floodRisk = 0.5 + pressure * 0.05;
      if (known(s, 'eng_floodworks')) floodRisk -= 0.2;
      if (known(s, 'eng_maintenance')) floodRisk -= 0.1;
      if (low && rand() < Math.min(0.7, Math.max(0.05, floodRisk))) {
        events.push(ev('disaster', 'Flood washed away the ' + label(t.building) + ' at column ' + (t.x + 1) + ', row ' + (t.y + 1) + '.'));
        t.building = null;
        lost++;
      }
    });
  } else if (f.kind === 'locust') {
    // The swarm spreads tile to tile from its origin.
    const swarm = [];
    const seen = {};
    const frontier = [];
    const origin = tileAt(s, f.start.x, f.start.y);
    if (origin) frontier.push(origin);
    const target = 2 + randInt(rand, 4) + pressure;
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
      if (t.building !== 'garden' && t.building !== 'palm') return;
      if (neighbors(s, t.x, t.y).some(n => n.building === 'roost')) {
        roosted++;
        return;
      }
      eaten += t.building === 'garden' ? 3 : 2;
      if (rand() < 0.25 + pressure * 0.04) {
        events.push(ev('disaster', 'Locusts stripped the ' + label(t.building) + ' at column ' + (t.x + 1) + ', row ' + (t.y + 1) + '.'));
        t.building = null;
        lost++;
      }
    });
    const granaries = s.tiles.filter(t => t.building === 'granary').length;
    const savedPerGranary = known(s, 'com_storehouse') ? 5 : 3;
    const saved = Math.min(eaten, granaries * savedPerGranary);
    s.food -= eaten - saved;
    events.push(ev('disaster', 'Locusts ate ' + (eaten - saved) + ' food. Birds saved ' + roosted + ' crops. Granaries kept ' + saved + '.'));
  }

  return { lost: lost, events: events };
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
  if (def.terrain.indexOf(t.terrain) === -1) {
    throw new GameError('WRONG_TERRAIN', def.name + ' needs ' + def.terrain.map(k => TERRAIN_LABEL[k]).join(' or ') + ' ground.');
  }
  if (def.skill && !known(s, def.skill)) {
    throw new GameError('LOCKED', def.name + ' needs the ' + SKILLS[def.skill].name + ' skill.');
  }
  const cost = buildingCost(s, id);
  if (s.coins < cost) throw new GameError('INSUFFICIENT_XP', def.name + ' costs ' + cost + ' XP.');
  s.coins -= cost;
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
  if (state.coins < cost) throw new GameError('INSUFFICIENT_XP', 'Expanding costs ' + cost + ' XP.');

  const s = clone(state);
  s.coins -= cost;
  const directionSalt = { north: 1, east: 2, south: 3, west: 4 }[direction];
  const rand = rngFor(s, 3 + s.width * 31 + s.height * 127 + directionSalt);
  const fresh = () => {
    const r = rand();
    const terrain = r < 0.5 ? 'fertile' : (r < 0.85 ? 'sand' : 'rock');
    return { terrain: terrain, building: null, soil: startSoil(terrain) };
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
  } else {
    s.tiles.forEach(t => { t.y += 1; });
    for (let x = 0; x < s.width; x++) s.tiles.push(Object.assign({ x: x, y: 0 }, fresh()));
    s.height += 1;
  }
  if (s.forecast && direction === 'north' && s.forecast.kind === 'sandstorm') {
    s.forecast.row += 1;
  } else if (s.forecast && s.forecast.kind === 'locust') {
    if (direction === 'west') s.forecast.start.x += 1;
    if (direction === 'north') s.forecast.start.y += 1;
  }
  return finish(state, s, [ev('grow', 'New land opened to the ' + direction + '. The map is now ' + s.width + ' by ' + s.height + '.')], { replaceTiles: true });
}

function trade(state, action, resource, amount) {
  assertActive(state);
  if (resource !== 'food' && resource !== 'water') {
    throw new GameError('BAD_RESOURCE', 'Only food and water can be traded.');
  }
  if (action !== 'buy' && action !== 'sell') throw new GameError('BAD_ACTION', 'Choose buy or sell.');
  const n = Math.floor(Number(amount));
  if (!(n >= 1 && n <= TRADE_LIMIT)) {
    throw new GameError('BAD_AMOUNT', 'Trade between 1 and ' + TRADE_LIMIT + ' at a time.');
  }
  const s = clone(state);
  const price = marketPrices(s)[resource];
  let coins;
  let message;
  if (action === 'buy') {
    coins = price.buy * n;
    if (s.coins < coins) throw new GameError('INSUFFICIENT_XP', 'That costs ' + coins + ' XP. You have ' + s.coins + '.');
    s.coins -= coins;
    s[resource] += n;
    message = 'Bought ' + n + ' ' + resource + ' from Dunehold for ' + coins + ' XP.';
  } else {
    if (s[resource] < n) throw new GameError('INSUFFICIENT_STOCK', 'You only have ' + s[resource] + ' ' + resource + '.');
    coins = price.sell * n;
    s[resource] -= n;
    s.coins += coins;
    message = 'Sold ' + n + ' ' + resource + ' to Dunehold for ' + coins + ' XP.';
  }
  return finish(state, s, [ev('trade', message)], {
    tradeLog: [{ season: state.season, action: action, resource: resource, amount: n, coins: coins }]
  });
}

function endSeason(state) {
  assertActive(state);
  const before = state;
  const s = clone(state);
  const events = [];
  const rand = rngFor(s, 1);

  // 1. Harvest.
  const harvest = production(s);
  s.food += harvest.food;
  s.water += harvest.water;
  events.push(ev('harvest', 'Harvest brought in ' + harvest.food + ' food and ' + harvest.water + ' water.'));

  // 2. The disaster the player was warned about.
  const forecast = s.forecast;
  let lost = 0;
  if (forecast) {
    const hit = resolveDisaster(s, forecast, rand, s.season);
    lost = hit.lost;
    hit.events.forEach(e => events.push(e));
  }

  // 3. Soil. Gardens wear it down, empty land recovers it.
  const recovery = known(s, 'eco_cover') ? 3 : 1;
  s.tiles.forEach(t => {
    if (t.building === 'garden') t.soil = Math.max(0, t.soil - (known(s, 'agr_rotation') ? 1 : (known(s, 'eco_soilcare') ? 2 : 4)));
    else if (t.building === 'palm') t.soil = Math.max(0, t.soil - (known(s, 'agr_selective') ? 0 : 1));
    else if (!t.building && (t.terrain === 'fertile' || t.terrain === 'wetland' || t.terrain === 'sand')) {
      const seedBonus = known(s, 'eco_seedbank') && (t.terrain === 'fertile' || t.terrain === 'wetland') ? 2 : 0;
      const compostBonus = known(s, 'agr_compost') ? 1 : 0;
      t.soil = Math.min(100, t.soil + recovery + seedBonus + compostBonus);
    }
  });

  // 4. Upkeep. People eat and drink.
  s.food -= s.population;
  s.water -= Math.max(0, Math.ceil(s.population / 2) - (known(s, 'hyd_conserve') ? 1 : 0));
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
  if (!short) s.morale = Math.min(100, s.morale + 3 + (known(s, 'civ_sanitation') && !forecast ? 1 : 0));

  // 5. Population.
  if (s.morale < 25 && s.population > 1) {
    s.population -= 1;
    events.push(ev('people', 'A family left the oasis.'));
  } else if (!short && s.morale >= 60 && s.population < (known(s, 'civ_council') ? 16 : 12) && s.food >= s.population + 4 && s.water >= s.population) {
    s.population += 1;
    events.push(ev('people', 'A family settled at the oasis.'));
  }

  // 6. Skill rewards. XP comes only from explicit resource sales.
  s.skillPoints += 1 + (forecast && lost === 0 ? 1 : 0) + (known(s, 'civ_school') ? 1 : 0);

  // 7. Game over?
  if (s.morale <= 0) {
    s.morale = 0;
    s.status = 'lost';
    events.push(ev('end', 'Morale collapsed. The oasis has fallen.'));
  }

  // 8. Next season.
  s.lastDisaster = forecast ? forecast.kind : null;
  s.season += 1;
  if (s.status === 'active' && s.season > VICTORY_SEASON) {
    s.status = 'won';
    events.push(ev('victory', 'The oasis endured 50 seasons. The spring is protected and the settlement has become a lasting home.'));
  }
  if (s.status === 'active') {
    s.forecast = rollForecast(rngFor(s, 2), s.season, s.width, s.height);
    events.push(ev('forecast', 'Next season: ' + describeForecast(s.forecast)));
  } else {
    s.forecast = null;
  }

  return finish(before, s, events);
}

/* ---------- catalog for the client ---------- */

function catalog() {
  return {
    buildings: BUILDINGS,
    skills: SKILLS,
    skillBranches: ['Hydrology', 'Ecology', 'Commerce', 'Engineering', 'Agriculture', 'Civic life'],
    terrainLabels: TERRAIN_LABEL,
    startSize: START_SIZE,
    maxSize: MAX_SIZE,
    expandCost: EXPAND_COST,
    tradeLimit: TRADE_LIMIT,
    victorySeason: VICTORY_SEASON,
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
  threatStep,
  statusForSeason,
  routeUpgradeLevel,
  routeUpgradeCost,
  buildingCost,
  expansionCost,
  createGame,
  build,
  demolish,
  learn,
  upgradeRoutes,
  expand,
  trade,
  endSeason,
  marketPrices,
  describeForecast,
  production,
  catalog,
};
