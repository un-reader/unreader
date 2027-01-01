'use strict';

/*
 * Oasis Steward content tables.
 *
 * Pure data plus a few pure check functions. The engine (oasis-engine.js)
 * reads these tables, so adding a building, skill, event card, milestone, or
 * region mostly means adding an entry here.
 */

export const RESOURCES = ['food', 'water', 'materials', 'goods'];

export const TERRAIN_LABEL = {
  core: 'Oasis core',
  wetland: 'Wetland edge',
  fertile: 'Fertile soil',
  sand: 'Sand',
  rock: 'Rock'
};

export const FEATURE_LABEL = {
  spring: 'Hidden spring',
  ruin: 'Buried ruin',
  grove: 'Wild date grove'
};

export const YEAR_SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

// Disaster likelihood by time of year. Higher is more likely.
export const SEASON_WEIGHTS = {
  Spring: { flash_flood: 3, sandstorm: 1, drought: 0.5, locust: 1, heat: 0.3 },
  Summer: { flash_flood: 0.3, sandstorm: 1, drought: 2.5, locust: 1, heat: 3 },
  Autumn: { flash_flood: 1, sandstorm: 1.5, drought: 1, locust: 3, heat: 0.5 },
  Winter: { flash_flood: 1, sandstorm: 3, drought: 0.7, locust: 0.3, heat: 0 }
};

// Crop output and water use change with the time of year.
export const SEASON_FOOD = { Spring: 1, Summer: 0.9, Autumn: 1.25, Winter: 0.75 };
export const SEASON_THIRST = { Spring: 1, Summer: 1.25, Autumn: 1, Winter: 1 };

export const DISASTER_NAMES = {
  sandstorm: 'Sandstorm',
  drought: 'Drought',
  flash_flood: 'Flash flood',
  locust: 'Locust swarm',
  heat: 'Heat wave'
};

export const BUILDINGS = {
  well: {
    name: 'Well', cost: 15, materials: 3, terrain: ['core', 'wetland'], skill: null,
    desc: 'Draws 4 water each season. Salty ground lowers the yield.'
  },
  cistern: {
    name: 'Cistern', cost: 10, materials: 2, terrain: ['rock', 'sand'], skill: 'hyd_cistern',
    desc: 'Adds 2 water each season, stores 10 more water, and softens drought. Reservoir lining adds 1 more water.'
  },
  aqueduct: {
    name: 'Aqueduct', cost: 12, materials: 2, terrain: ['rock', 'sand'], skill: 'hyd_aqueduct',
    desc: 'Adds 2 water each season when connected to a well, cistern, or another aqueduct.'
  },
  irrigation: {
    name: 'Irrigation', cost: 6, materials: 1, terrain: ['fertile', 'wetland'], skill: 'hyd_drip',
    desc: 'Gardens beside it yield +1 food when it is connected to a well, cistern, or aqueduct.'
  },
  garden: {
    name: 'Garden', cost: 8, materials: 0, terrain: ['fertile', 'wetland'], skill: null,
    desc: 'Yields 3 food. Wears down soil quickly.'
  },
  palm: {
    name: 'Date palm', cost: 6, materials: 0, terrain: ['fertile', 'sand'], skill: null,
    desc: 'Yields 2 food and gives shade. Gentle on soil.'
  },
  windbreak: {
    name: 'Windbreak', cost: 8, materials: 1, terrain: ['sand', 'rock'], skill: 'eco_windbreak',
    desc: 'Shelters the tiles east of it in its row from sandstorms.'
  },
  roost: {
    name: 'Bird roost', cost: 6, materials: 0, terrain: ['fertile', 'sand'], skill: 'eco_roost',
    desc: 'Birds keep locusts off crops on adjacent tiles.'
  },
  granary: {
    name: 'Granary', cost: 12, materials: 3, terrain: ['rock', 'fertile', 'sand'], skill: 'com_granary',
    desc: 'Stores 20 more food and protects food from locusts and floods.'
  },
  house: {
    name: 'House', cost: 10, materials: 2, terrain: ['fertile', 'sand', 'rock'], skill: null,
    desc: 'Shelters 4 people. Shade from a date palm next door keeps them cooler.'
  },
  quarry: {
    name: 'Quarry', cost: 8, materials: 0, terrain: ['rock'], skill: null,
    desc: 'Cuts 2 materials each season.'
  },
  workshop: {
    name: 'Workshop', cost: 14, materials: 4, terrain: ['rock', 'sand', 'fertile'], skill: 'eng_workshop',
    desc: 'Turns 2 materials into 2 goods each season.'
  },
  press: {
    name: 'Date press', cost: 12, materials: 2, terrain: ['fertile', 'sand'], skill: 'agr_press',
    desc: 'Presses 4 food into 2 goods of date syrup each season.'
  },
  clinic: {
    name: 'Clinic', cost: 14, materials: 4, terrain: ['rock', 'sand', 'fertile'], skill: 'civ_clinic',
    desc: 'Keeps fever away and steadies morale each season.'
  },
  plaza: {
    name: 'Plaza', cost: 16, materials: 4, terrain: ['fertile', 'sand', 'rock'], skill: 'civ_plaza',
    desc: 'A gathering place. Needed to hold a festival.'
  },
  watchtower: {
    name: 'Watchtower', cost: 10, materials: 4, terrain: ['rock', 'sand'], skill: 'eco_weather',
    desc: 'Weather watchers make forecasts exact and reveal a second danger early.'
  },
  caravanserai: {
    name: 'Caravanserai', cost: 16, materials: 6, terrain: ['sand', 'rock'], skill: 'com_hospitality',
    desc: 'Travelers stop here more often, and their stories lift morale.'
  }
};

export const SKILL_BRANCHES = ['Hydrology', 'Ecology', 'Commerce', 'Engineering', 'Agriculture', 'Civic life'];

export const SKILLS = {
  hyd_cistern: { name: 'Cisterns', branch: 'Hydrology', cost: 2, requires: [], desc: 'Unlocks cisterns.' },
  hyd_drip: { name: 'Drip irrigation', branch: 'Hydrology', cost: 3, requires: ['hyd_cistern'], desc: 'Unlocks irrigation.' },
  hyd_flush: { name: 'Flushing channels', branch: 'Hydrology', cost: 3, requires: ['hyd_cistern'], desc: 'Flushing salty wells costs half as much and removes more salt.' },
  hyd_reservoir: { name: 'Reservoir lining', branch: 'Hydrology', cost: 4, requires: ['hyd_drip'], desc: 'Cisterns produce 1 extra water each season.' },
  hyd_canal: { name: 'Canal digging', branch: 'Hydrology', cost: 5, requires: ['hyd_drip'], excludes: ['hyd_deepwells'], desc: 'Lets you turn sand beside waterworks into fertile soil. Excludes Deep wells.' },
  hyd_deepwells: { name: 'Deep wells', branch: 'Hydrology', cost: 5, requires: ['hyd_drip'], excludes: ['hyd_canal'], desc: 'Wells give 2 extra water but turn salty faster. Excludes Canal digging.' },
  hyd_conserve: { name: 'Water conservation', branch: 'Hydrology', cost: 5, requires: ['hyd_reservoir'], desc: 'The oasis uses 1 less water for people each season.' },
  hyd_aqueduct: { name: 'Stone aqueducts', branch: 'Hydrology', cost: 5, requires: ['hyd_reservoir', 'eng_masonry'], desc: 'Unlocks aqueducts, which extend waterworks through connected tiles.' },
  hyd_reclaim: { name: 'Water reclamation', branch: 'Hydrology', cost: 6, requires: ['hyd_aqueduct', 'civ_sanitation'], desc: 'Aqueducts produce 1 extra water each season.' },

  eco_windbreak: { name: 'Windbreaks', branch: 'Ecology', cost: 2, requires: [], desc: 'Unlocks windbreaks.' },
  eco_roost: { name: 'Bird roosts', branch: 'Ecology', cost: 2, requires: ['eco_windbreak'], desc: 'Unlocks bird roosts.' },
  eco_weather: { name: 'Weather lore', branch: 'Ecology', cost: 4, requires: ['eco_windbreak'], desc: 'Unlocks watchtowers. Forecasts become exact and reveal a second danger.' },
  eco_shade: { name: 'Shade gardens', branch: 'Ecology', cost: 3, requires: ['eco_roost'], desc: 'Each date palm shades twice as many people, and heat waves hurt morale less.' },
  eco_cover: { name: 'Cover crops', branch: 'Ecology', cost: 3, requires: ['eco_roost'], desc: 'Empty land recovers soil three times faster.' },
  eco_soilcare: { name: 'Soil stewardship', branch: 'Ecology', cost: 4, requires: ['eco_cover'], desc: 'Gardens wear down soil more slowly.' },
  eco_seedbank: { name: 'Community seed bank', branch: 'Ecology', cost: 5, requires: ['eco_soilcare', 'agr_rotation'], desc: 'Empty fertile and wetland tiles recover soil faster.' },
  eco_pollinators: { name: 'Pollinator corridors', branch: 'Ecology', cost: 5, requires: ['eco_roost', 'agr_selective'], desc: 'Gardens and date palms produce 1 extra food.' },

  com_caravan: { name: 'Caravan routes', branch: 'Commerce', cost: 2, requires: [], desc: 'Improves sale prices, lets you send caravans, and opens new land.' },
  com_granary: { name: 'Granaries', branch: 'Commerce', cost: 3, requires: ['com_caravan'], desc: 'Unlocks granaries.' },
  com_roads: { name: 'Paved roads', branch: 'Commerce', cost: 4, requires: ['com_caravan'], desc: 'Caravans return a season sooner and can carry more.' },
  com_storehouse: { name: 'Storehouse craft', branch: 'Commerce', cost: 4, requires: ['com_granary', 'eng_masonry'], desc: 'Each granary protects 2 more food from locusts.' },
  com_market: { name: 'Market charter', branch: 'Commerce', cost: 5, requires: ['com_storehouse'], desc: 'Improves sale rates by another 10%.' },
  com_merchant: { name: 'Merchant guild', branch: 'Commerce', cost: 5, requires: ['com_market'], excludes: ['com_hospitality'], desc: 'Sell prices rise 15% and Dunehold takes more goods. Excludes Hospitality.' },
  com_hospitality: { name: 'Hospitality', branch: 'Commerce', cost: 5, requires: ['com_market'], excludes: ['com_merchant'], desc: 'Unlocks caravanserai. Friendly visitors bring more good news. Excludes Merchant guild.' },
  com_ledger: { name: 'Trade ledger', branch: 'Commerce', cost: 5, requires: ['com_market', 'eng_tools'], desc: 'Careful purchasing reduces each unit price by 1 coin (minimum 1).' },

  eng_masonry: { name: 'Stone masonry', branch: 'Engineering', cost: 3, requires: ['hyd_cistern', 'com_caravan'], desc: 'Skilled builders reduce the cost of cisterns, aqueducts, and granaries by 2 coins.' },
  eng_workshop: { name: 'Workshop craft', branch: 'Engineering', cost: 4, requires: ['eng_masonry'], desc: 'Unlocks workshops, which turn materials into goods.' },
  eng_tools: { name: 'Workshop tools', branch: 'Engineering', cost: 4, requires: ['eng_masonry', 'eco_cover'], desc: 'Better tools make gardens and date palms produce 1 extra food, and quarries yield 1 more.' },
  eng_floodworks: { name: 'Floodworks', branch: 'Engineering', cost: 5, requires: ['eng_masonry', 'hyd_reservoir'], desc: 'Drainage cuts flash-flood building damage by 20 percentage points.' },
  eng_maintenance: { name: 'Preventive maintenance', branch: 'Engineering', cost: 6, requires: ['eng_tools', 'eng_floodworks'], desc: 'Prepared structures are less likely to be lost, and preparing costs less.' },
  eng_machinery: { name: 'Water-lifting machinery', branch: 'Engineering', cost: 7, requires: ['hyd_aqueduct', 'eng_maintenance'], desc: 'Connected aqueducts produce 1 additional water.' },

  agr_rotation: { name: 'Crop rotation', branch: 'Agriculture', cost: 3, requires: ['eco_cover'], desc: 'Gardens use 1 less soil each season.' },
  agr_press: { name: 'Date pressing', branch: 'Agriculture', cost: 4, requires: ['agr_rotation'], desc: 'Unlocks date presses, which turn spare food into goods.' },
  agr_seed: { name: 'Selective seed saving', branch: 'Agriculture', cost: 4, requires: ['agr_rotation', 'eco_soilcare'], desc: 'Fertile soil sustains full crop yields down to 20 soil.' },
  agr_selective: { name: 'Desert-adapted cultivars', branch: 'Agriculture', cost: 5, requires: ['agr_seed', 'eng_tools'], desc: 'Date palms use less soil and handle poor ground better.' },
  agr_horticulture: { name: 'Intensive horticulture', branch: 'Agriculture', cost: 6, requires: ['agr_selective', 'hyd_drip'], desc: 'Irrigated gardens gain another food per harvest.' },
  agr_compost: { name: 'Compost practice', branch: 'Agriculture', cost: 6, requires: ['agr_rotation', 'com_storehouse'], desc: 'Unbuilt fertile, wetland, and sand tiles recover soil faster.' },

  civ_sanitation: { name: 'Clean water standards', branch: 'Civic life', cost: 4, requires: ['hyd_conserve', 'eng_masonry'], desc: 'Reliable water and clean storage restore 1 extra morale in calm seasons.' },
  civ_mudbrick: { name: 'Mudbrick building', branch: 'Civic life', cost: 5, requires: ['eng_masonry'], desc: 'Houses shelter 2 more people.' },
  civ_archive: { name: 'Stewards\u2019 archive', branch: 'Civic life', cost: 4, requires: ['com_caravan'], desc: 'Lets you excavate buried ruins for treasure and knowledge.' },
  civ_plaza: { name: 'Public plaza', branch: 'Civic life', cost: 4, requires: ['civ_sanitation'], desc: 'Unlocks plazas, where the settlement holds festivals.' },
  civ_school: { name: 'Stewardship school', branch: 'Civic life', cost: 5, requires: ['com_ledger', 'agr_selective'], desc: 'Training earns 1 extra skill point each season.' },
  civ_clinic: { name: 'Field clinic', branch: 'Civic life', cost: 6, requires: ['civ_sanitation', 'eco_pollinators'], desc: 'Unlocks clinics. A shortage costs 3 morale instead of 6.' },
  civ_council: { name: 'Settlement council', branch: 'Civic life', cost: 7, requires: ['civ_school', 'civ_clinic'], desc: 'Tents and houses shelter 4 more people overall.' }
};

export const REGIONS = {
  springs: {
    name: 'Green springs',
    desc: 'A balanced oasis with a few hidden treasures. A good place to learn.',
    unlock: false,
    weights: { fertile: 0.45, sand: 0.35, rock: 0.2 },
    features: { spring: 1, grove: 2, ruin: 1 },
    start: { food: 20, water: 20, coins: 60, materials: 8, salinity: 0 },
    disaster: {}
  },
  saltflat: {
    name: 'Salt flat',
    desc: 'Rocky and rich in building stone, but the wells start salty and droughts bite harder.',
    unlock: true,
    weights: { fertile: 0.25, sand: 0.25, rock: 0.5 },
    features: { spring: 1, grove: 1, ruin: 1 },
    start: { food: 18, water: 20, coins: 60, materials: 14, salinity: 28 },
    disaster: { drought: 1.5, heat: 1.2 }
  },
  dunes: {
    name: 'Dune sea',
    desc: 'Sand almost everywhere. Sandstorms and heat come more often, but ruins hide treasure.',
    unlock: true,
    weights: { fertile: 0.25, sand: 0.6, rock: 0.15 },
    features: { spring: 1, grove: 1, ruin: 3 },
    start: { food: 18, water: 18, coins: 70, materials: 8, salinity: 0 },
    disaster: { sandstorm: 2, locust: 0.7, heat: 2.5, drought: 2.2 }
  },
  canyon: {
    name: 'Canyon spring',
    desc: 'Rock walls blunt sandstorms, but flash floods run fierce. A deep spring feeds the core.',
    unlock: true,
    weights: { fertile: 0.3, sand: 0.2, rock: 0.5 },
    features: { spring: 2, grove: 1, ruin: 1 },
    start: { food: 18, water: 26, coins: 60, materials: 10, salinity: 0 },
    disaster: { flash_flood: 1.8, sandstorm: 0.4 }
  }
};

export const FAMILY_NAMES = [
  'Amari', 'Basra', 'Cadiz', 'Dara', 'Esen', 'Farid', 'Ghazal', 'Hadi', 'Idris', 'Jalila',
  'Karim', 'Layla', 'Mansur', 'Nadia', 'Omar', 'Pari', 'Qasim', 'Rania', 'Samir', 'Tahir',
  'Umar', 'Vesna', 'Walid', 'Yasmin', 'Zahra', 'Anwar', 'Bashir', 'Dalia', 'Emir', 'Fadia'
];

/*
 * Event cards. A card is drawn at the end of a season and waits for the
 * player. Each option may have a cost (paid first) and effects. An option
 * with a chance rolls win or lose effects. Ignoring the card applies its
 * "ignore" effects.
 *
 * Effect keys: food, water, coins, materials, goods, morale, population,
 * skillPoints, salinity, modifier { id, seasons }, clearModifier, spawn.
 */
export const CARDS = [
  {
    id: 'settlers', title: 'Settlers at the edge', weight: 3, minSeason: 2,
    text: 'The {name} family has walked far and asks to settle at the oasis.',
    need: s => s.population + 2 <= s._capacity,
    options: [
      { label: 'Welcome them', cost: { food: 4 }, effects: { population: 3, morale: 2 }, note: 'Three new people join you.' },
      { label: 'Share supplies and send them on', cost: { food: 6 }, effects: { morale: 3 } }
    ],
    ignore: { morale: -1 }
  },
  {
    id: 'seed_trader', title: 'A seed trader', weight: 2, minSeason: 3,
    text: '{name}, a trader, carries drought-hardy seeds and wants to sell.',
    options: [
      { label: 'Buy the seeds', cost: { coins: 12 }, effects: { modifier: { id: 'rich_seeds', seasons: 6 } }, note: 'Gardens yield 1 more food for 6 seasons.' },
      { label: 'Barter food for a handful', cost: { food: 6 }, effects: { modifier: { id: 'rich_seeds', seasons: 3 } }, note: 'Gardens yield 1 more food for 3 seasons.' }
    ],
    ignore: {}
  },
  {
    id: 'brackish', title: 'The water tastes bitter', weight: 2, minSeason: 4,
    text: 'Children grimace at the well water. Salt is creeping into the wells.',
    need: s => s.tiles.some(t => t.building === 'well'),
    options: [
      { label: 'Flush the wells', cost: { water: 6 }, effects: { salinity: -15, morale: 1 } },
      { label: 'Pay a diviner', cost: { coins: 10 }, chance: 0.7, win: { salinity: -25, morale: 2 }, lose: { morale: -1 }, note: 'The diviner may or may not find the clean vein.' },
      { label: 'Drink it anyway', effects: { salinity: 8, morale: -2 } }
    ],
    ignore: { salinity: 10, morale: -1 }
  },
  {
    id: 'festival_request', title: 'A harvest festival', weight: 2, minSeason: 3,
    text: '{name} suggests a festival to lift everyone\u2019s spirits.',
    options: [
      { label: 'Host it', cost: { food: 6, goods: 1 }, effects: { morale: 12, modifier: { id: 'festival_glow', seasons: 3 } }, note: 'Morale rises now and for three seasons.' },
      { label: 'Postpone', effects: { morale: -2 } }
    ],
    ignore: { morale: -3 }
  },
  {
    id: 'fever', title: 'Fever in the tents', weight: 2, minSeason: 4,
    text: 'A fever spreads among the people.',
    need: s => !s.tiles.some(t => t.building === 'clinic'),
    options: [
      { label: 'Quarantine the sick', cost: { food: 4, water: 2 }, effects: { morale: -2 } },
      { label: 'Buy medicine', cost: { coins: 15 }, effects: { morale: 3 } },
      { label: 'Tend them openly', effects: { morale: 2, modifier: { id: 'fever', seasons: 4 } }, note: 'Risky. Fever drains morale for 4 seasons.' }
    ],
    ignore: { modifier: { id: 'fever', seasons: 4 } }
  },
  {
    id: 'caravan_passes', title: 'A caravan camps nearby', weight: 3, minSeason: 2,
    text: 'A caravan led by {name} camps beside the oasis.',
    options: [
      { label: 'Trade goods with them', cost: { goods: 3 }, effects: { coins: 40 }, note: 'A fair price for three goods.' },
      { label: 'Offer hospitality', cost: { food: 4 }, effects: { morale: 4, skillPoints: 1 }, note: 'Their stories are worth a skill point.' },
      { label: 'Let them pass', effects: {} }
    ],
    ignore: {}
  },
  {
    id: 'stranded', title: 'Travelers stranded by a storm', weight: 2, minSeason: 3,
    text: '{name} and companions arrive weary and ask for shelter.',
    options: [
      { label: 'Shelter them', cost: { food: 3, water: 3 }, effects: { morale: 5, coins: 10 }, note: 'They pay what they can when they leave.' },
      { label: 'Send them to the next oasis', effects: { morale: -2 } }
    ],
    ignore: { morale: -2 }
  },
  {
    id: 'old_well', title: 'An old well beneath the sand', weight: 1.5, minSeason: 5,
    text: 'Herders swear an old well lies buried near the dunes.',
    options: [
      { label: 'Dig for it', cost: { coins: 10, materials: 3 }, effects: { spawn: 'spring' }, note: 'A hidden spring appears on an empty tile.' },
      { label: 'Ignore the rumor', effects: {} }
    ],
    ignore: {}
  },
  {
    id: 'water_dispute', title: 'A quarrel over water', weight: 2, minSeason: 4,
    text: 'Two families argue about whose turn it is at the well.',
    options: [
      { label: 'Ration fairly', cost: { water: 4 }, effects: { morale: 4 } },
      { label: 'Side with the elders', effects: { morale: -3, coins: 8 } },
      { label: 'Let them settle it', chance: 0.5, win: { morale: 2 }, lose: { morale: -5 } }
    ],
    ignore: { morale: -3 }
  },
  {
    id: 'stonemason', title: 'A stonemason offers lessons', weight: 1.5, minSeason: 4,
    text: '{name}, a mason, offers to teach the craft.',
    options: [
      { label: 'Pay for lessons', cost: { coins: 12 }, effects: { skillPoints: 2 } },
      { label: 'Share a meal for a lesson', cost: { food: 5 }, effects: { skillPoints: 1 } }
    ],
    ignore: {}
  },
  {
    id: 'good_rains', title: 'Rain in the far hills', weight: 1.5, minSeason: 3, when: ['Spring', 'Autumn'],
    text: 'Distant rain fills the dry riverbeds.',
    options: [
      { label: 'Dig channels', cost: { coins: 4 }, effects: { modifier: { id: 'good_rains', seasons: 3 } }, note: 'Extra water and crops for 3 seasons.' },
      { label: 'Let it run', effects: { modifier: { id: 'good_rains', seasons: 1 } } }
    ],
    ignore: { modifier: { id: 'good_rains', seasons: 1 } }
  },
  {
    id: 'date_glut', title: 'A bumper date harvest', weight: 1.5, minSeason: 4, when: ['Autumn'],
    text: 'The palms are heavy with fruit.',
    need: s => s.tiles.some(t => t.building === 'palm'),
    options: [
      { label: 'Dry and store the dates', cost: { materials: 2 }, effects: { food: 10, goods: 2 } },
      { label: 'Share with everyone', effects: { morale: 5 } }
    ],
    ignore: {}
  },
  {
    id: 'scholar', title: 'A wandering scholar', weight: 1.5, minSeason: 5,
    text: '{name} offers to teach the young and the curious.',
    options: [
      { label: 'Host lessons', cost: { food: 4 }, effects: { skillPoints: 2 } },
      { label: 'Politely decline', effects: {} }
    ],
    ignore: {}
  },
  {
    id: 'rats', title: 'Rats in the stores', weight: 1.5, minSeason: 5,
    text: 'Rats have found the grain.',
    need: s => s.food >= 12,
    options: [
      { label: 'Seal the stores', cost: { materials: 3 }, effects: {} },
      { label: 'Set cats to guard it', cost: { food: 2 }, effects: { food: -3 } }
    ],
    ignore: { food: -8 }
  },
  {
    id: 'shepherd', title: 'A shepherd with goats', weight: 1.5, minSeason: 5,
    text: '{name} offers a small herd of goats.',
    options: [
      { label: 'Buy the goats', cost: { coins: 14 }, effects: { modifier: { id: 'goat_milk', seasons: 8 } }, note: 'Milk adds 2 food each season for 8 seasons.' },
      { label: 'Trade water for two goats', cost: { water: 6 }, effects: { modifier: { id: 'goat_milk', seasons: 4 } } }
    ],
    ignore: {}
  },
  {
    id: 'salt_merchant', title: 'A salt merchant', weight: 1.5, minSeason: 4,
    text: '{name} has salt blocks to trade for finished goods.',
    options: [
      { label: 'Trade two goods for stone and coin', cost: { goods: 2 }, effects: { materials: 6, coins: 10 } },
      { label: 'Decline', effects: {} }
    ],
    ignore: {}
  },
  {
    id: 'stargazers', title: 'The stargazers', weight: 1.5, minSeason: 6,
    text: 'Old stargazers offer to read the sky for you.',
    options: [
      { label: 'Feed them and listen', cost: { food: 3 }, effects: { modifier: { id: 'clear_sight', seasons: 2 } }, note: 'Your next forecast will be exact.' },
      { label: 'Trust your own eyes', effects: {} }
    ],
    ignore: {}
  },
  {
    id: 'newborn', title: 'A child is born', weight: 1.5, minSeason: 3,
    text: 'The {name} family welcomes a new baby.',
    need: s => s.population + 1 <= s._capacity,
    options: [
      { label: 'Celebrate together', cost: { food: 2 }, effects: { population: 1, morale: 6 } },
      { label: 'Give quiet congratulations', effects: { population: 1, morale: 2 } }
    ],
    ignore: { population: 1 }
  },
  {
    id: 'carved_stone', title: 'A carved stone in the sand', weight: 1.5, minSeason: 5,
    text: 'The wind uncovers a carved stone older than anyone\u2019s memory.',
    options: [
      { label: 'Study the carvings', effects: { skillPoints: 1, morale: 2 } },
      { label: 'Sell it to a collector', effects: { coins: 20 } }
    ],
    ignore: {}
  },
  {
    id: 'neighbors_plea', title: 'A neighbor in need', weight: 1.5, minSeason: 4,
    text: 'Riders from a struggling oasis ask for a little water.',
    options: [
      { label: 'Share some water', cost: { water: 6 }, effects: { morale: 5, coins: 6 }, note: 'Goodwill returns in time.' },
      { label: 'Turn them away', effects: { morale: -2 } }
    ],
    ignore: { morale: -2 }
  },
  {
    id: 'heat_shimmer', title: 'Heat shimmers over the tents', weight: 2, minSeason: 3, when: ['Summer'],
    text: 'The days are growing cruel.',
    options: [
      { label: 'Rig shade cloths', cost: { materials: 3 }, effects: { modifier: { id: 'shade_cloth', seasons: 3 } }, note: 'Heat waves cannot hurt morale for 3 seasons.' },
      { label: 'Wait it out', effects: {} }
    ],
    ignore: {}
  },
  {
    id: 'trade_boom', title: 'Dunehold is bustling', weight: 1.5, minSeason: 4,
    text: 'Word comes that Dunehold\u2019s markets are paying well.',
    options: [
      { label: 'Rush goods to market', cost: { goods: 2 }, effects: { coins: 30 } },
      { label: 'Wait for better prices', effects: { modifier: { id: 'trade_boom', seasons: 2 } }, note: 'Sale prices rise for 2 seasons.' }
    ],
    ignore: {}
  },
  {
    id: 'pilgrims', title: 'Pilgrims at the spring', weight: 1.5, minSeason: 6,
    text: 'Pilgrims have come to see the oasis.',
    options: [
      { label: 'Welcome and feed them', cost: { food: 5, water: 3 }, effects: { morale: 6, coins: 14 } },
      { label: 'Let them rest and leave', effects: { morale: 1 } }
    ],
    ignore: {}
  }
];

/*
 * Milestones. Each is checked when a season ends. ctx describes the season:
 * { disaster, lost, shortage, savedCrops }.
 */
const count = (s, id) => s.tiles.filter(t => t.building === id).length;

export const MILESTONES = [
  { id: 'first_house', title: 'A roof of your own', desc: 'Build a house.', reward: { skillPoints: 1 },
    check: s => count(s, 'house') >= 1 },
  { id: 'pop_10', title: 'A growing village', desc: 'Reach 10 people.', reward: { skillPoints: 2 },
    check: s => s.population >= 10 },
  { id: 'pop_20', title: 'A thriving town', desc: 'Reach 20 people.', reward: { skillPoints: 3, coins: 30 },
    check: s => s.population >= 20 },
  { id: 'pop_30', title: 'A great oasis', desc: 'Reach 30 people.', reward: { skillPoints: 4, coins: 60 },
    check: s => s.population >= 30 },
  { id: 'wetland_restored', title: 'The wetland restored', desc: 'Keep 3 wetland tiles built up with soil of 50 or more.', reward: { skillPoints: 3 },
    check: s => s.tiles.filter(t => t.terrain === 'wetland' && t.building && t.soil >= 50).length >= 3 },
  { id: 'first_festival', title: 'A night of music', desc: 'Hold a festival.', reward: { skillPoints: 1, goods: 2 },
    check: s => (s.stats.festivals || 0) >= 1 },
  { id: 'drought_unharmed', title: 'Dry but whole', desc: 'Come through a drought with no shortage and no losses.', reward: { skillPoints: 2 },
    check: (s, c) => c.disaster === 'drought' && !c.shortage && c.lost === 0 },
  { id: 'flood_unharmed', title: 'High and dry', desc: 'Come through a flash flood with no losses.', reward: { skillPoints: 2 },
    check: (s, c) => c.disaster === 'flash_flood' && c.lost === 0 },
  { id: 'storm_ready', title: 'Storm ready', desc: 'Weather a sandstorm with no losses.', reward: { skillPoints: 2 },
    check: (s, c) => c.disaster === 'sandstorm' && c.lost === 0 },
  { id: 'locust_turned', title: 'The birds came', desc: 'Have roosts turn back 3 or more crops in one swarm.', reward: { skillPoints: 2 },
    check: (s, c) => c.disaster === 'locust' && c.savedCrops >= 3 },
  { id: 'caravans_home', title: 'Roads well traveled', desc: 'Bring 3 caravans home safely.', reward: { skillPoints: 2, coins: 20 },
    check: s => (s.stats.caravansHome || 0) >= 3 },
  { id: 'archaeologist', title: 'Keeper of old things', desc: 'Excavate 2 ruins.', reward: { skillPoints: 2, goods: 3 },
    check: s => (s.stats.excavated || 0) >= 2 },
  { id: 'good_neighbor', title: 'A good neighbor', desc: 'Send aid to other oases 3 times.', reward: { skillPoints: 2, morale: 8 },
    check: s => (s.stats.aids || 0) >= 3 },
  { id: 'self_sufficient', title: 'Self-sufficient', desc: 'Go 10 seasons in a row with no shortage.', reward: { skillPoints: 2 },
    check: s => (s.stats.calmStreak || 0) >= 10 },
  { id: 'wonder_builder', title: 'Wonder builder', desc: 'Contribute to the community wonder.', reward: { skillPoints: 2, morale: 5 },
    check: s => (s.stats.wonderPoints || 0) >= 1 },
  { id: 'storm_season', title: 'A full year', desc: 'Survive 12 seasons.', reward: { skillPoints: 2 },
    check: s => s.season >= 13 }
];

// Server-wide community project. Contributors share the reward once it is built.
export const WONDERS = {
  great_cistern: {
    name: 'The Great Cistern',
    desc: 'A shared reservoir that every contributing oasis can draw on.',
    goal: 1500,
    perk: 'great_cistern',
    perkDesc: 'Every season: +2 water and +1 morale.',
    minShare: 25
  }
};

export const WONDER_POINTS = { materials: 1, goods: 3 };
