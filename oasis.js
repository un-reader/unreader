// Oasis Steward: HTTP routes and Postgres persistence.
//
// The rules live in oasis-engine.js and are pure. This module loads a game,
// runs one action through the engine, and writes the resulting diff inside a
// single transaction. Each turn locks the game row with SELECT ... FOR UPDATE,
// so two tabs acting on the same oasis run one after the other.
//
// Every query goes through the app's shared db object. That keeps the writes
// inside the Neon/Layerbase replication path (see hosting.md).

import express from 'express';
import { randomUUID, randomInt } from 'node:crypto';
import * as engine from './oasis-engine.js';
import { WONDERS, WONDER_POINTS } from './oasis-content.js';

const MAX_GAMES_PER_USER = 10;
const ID_RE = /^[0-9a-f-]{36}$/;
const BASE = '/api/oasis';
const jsonBody = express.json({ limit: '16kb' });

const OFFER_AMOUNT_LIMIT = 20;
const OFFER_XP_LIMIT = 20;
const XP_BALANCE_LIMIT = 2147483647;
const XP_DAILY_TRANSFER_LIMIT = 20;
const AID_UNIT_LIMIT = 10;
const AID_DAILY_UNIT_LIMIT = 20;
const WONDER_DAILY_POINT_LIMIT = 30;
const LEADERBOARD_LIMIT = 20;
// Version 3 games use the owner's site-wide XP wallet; legacy purses are migrated once.
const STATE_VERSION = 3;
const WONDER_MIN_SHARE = WONDERS.great_cistern.minShare;
const STATIC_CATALOG = engine.catalog();
const ONLINE_STATUS = {
  available: true,
  message: 'Online offers are sent to oases whose owners have opened them for trade.'
};

function notFound() {
  return Object.assign(new Error('No such oasis.'), { notFound: true });
}

// Runs fn inside BEGIN/COMMIT on one connection. Same pattern as index.js.
async function withTransaction(db, fn) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.release();
  }
}

// Loads a game, its tiles, its skills, and any community-wonder perks in a single SQL round trip.
// Pass owner = null to load someone else's game (used for aid). Optionally returns whether
// the game is listed for online trade. Works with the shared db object or a transaction client.
async function loadState(q, id, owner, lockRow, includeListing) {
  const listingCol = includeListing
    ? `, EXISTS (SELECT 1 FROM oasis_trade_listings l WHERE l.game_id = g.id) AS is_listed`
    : '';
  const lockClause = lockRow ? ' FOR UPDATE OF g' : '';
  const ownerClause = owner === null ? '' : ' AND g.owner = $2';
  const params = owner === null ? [id] : [id, owner];
  const g = await q.query(
    `SELECT g.*,
       COALESCE(
         (SELECT json_agg(json_build_object(
           'x', t.x, 'y', t.y, 'terrain', t.terrain, 'building', t.building, 'soil', t.soil, 'feature', t.feature
         ) ORDER BY t.y, t.x) FROM oasis_tiles t WHERE t.game_id = g.id),
         '[]'::json
       ) AS tiles_json,
       COALESCE(
         (SELECT json_agg(s.skill_id) FROM oasis_skills s WHERE s.game_id = g.id),
         '[]'::json
       ) AS skills_json,
       COALESCE(
         (SELECT json_agg(w.id) FROM oasis_wonders w
          WHERE w.completed_at IS NOT NULL
            AND COALESCE((SELECT SUM(c.points) FROM oasis_wonder_contrib c
                          WHERE c.wonder_id = w.id AND c.owner = g.owner), 0) >= ${WONDER_MIN_SHARE}),
         '[]'::json
       ) AS wonders_json${listingCol}
     FROM oasis_games g
     WHERE g.id = $1${ownerClause}${lockClause};`,
    params
  );
  if (!g.rows[0]) return null;
  const row = g.rows[0];
  const statsForStatus = (row.extra && row.extra.stats) || {};
  const status = engine.statusForSeason(row.status, row.season, !!statsForStatus.endless);
  const extra = row.extra && typeof row.extra === 'object' ? row.extra : {};
  const legacy = !(Number(extra.v) >= STATE_VERSION);
  const perks = (Array.isArray(row.wonders_json) ? row.wonders_json : [])
    .map(wonderId => WONDERS[wonderId] && WONDERS[wonderId].perk)
    .filter(Boolean);
  const state = engine.normalizeState({
    id: row.id,
    name: row.name,
    seed: row.seed,
    season: row.season,
    width: row.width,
    height: row.height,
    food: row.food,
    water: row.water,
    materials: legacy && !row.materials ? 8 : row.materials,
    goods: row.goods,
    morale: row.morale,
    population: row.population,
    skillPoints: row.skill_points,
    forecast: status === 'active' ? (row.forecast || null) : null,
    lastDisaster: row.last_disaster,
    status,
    firstBoard: !!row.first_board,
    wasPrimary: !!row.was_primary,
    archivedAt: row.archived_at,
    skills: Array.isArray(row.skills_json) ? row.skills_json : [],
    tiles: Array.isArray(row.tiles_json) ? row.tiles_json : [],
    region: extra.region,
    salinity: extra.salinity,
    modifiers: extra.modifiers,
    milestones: extra.milestones,
    pendingEvent: extra.pendingEvent,
    caravans: extra.caravans,
    prepared: extra.prepared,
    stats: extra.stats,
    marketSold: extra.marketSold,
    marketBought: extra.marketBought,
    tents: extra.tents,
    perks
  });
  state.owner = row.owner;
  if (includeListing) {
    state._listed = !!row.is_listed;
  }
  return state;
}

async function saveTiles(client, gameId, tiles) {
  if (!tiles.length) return;
  const values = [gameId];
  const rows = tiles.map((tile, index) => {
    const offset = 2 + index * 6;
    values.push(tile.x, tile.y, tile.terrain, tile.building, tile.soil, tile.feature || null);
    return `($1, $${offset}, $${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5})`;
  });
  await client.query(
    `INSERT INTO oasis_tiles (game_id, x, y, terrain, building, soil, feature)
     VALUES ${rows.join(', ')}
     ON CONFLICT (game_id, x, y) DO UPDATE
       SET terrain = EXCLUDED.terrain, building = EXCLUDED.building, soil = EXCLUDED.soil,
           feature = EXCLUDED.feature;`,
    values
  );
}

async function insertRows(client, table, columns, rows) {
  if (!rows.length) return;
  const values = [];
  const placeholders = rows.map((row) => {
    const offset = values.length;
    values.push(...row);
    return '(' + row.map((_, index) => '$' + (offset + index + 1)).join(', ') + ')';
  });
  await client.query(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${placeholders.join(', ')};`,
    values
  );
}

async function lockXpWallet(client, username) {
  const result = await client.query(
    'SELECT balance, starter_locked FROM xp_wallets WHERE username = $1 FOR UPDATE;',
    [username]
  );
  const wallet = result.rows[0];
  if (!wallet) throw new Error('XP wallet was not initialized for ' + username + '.');
  return { balance: Number(wallet.balance), starterLocked: Number(wallet.starter_locked) };
}

async function changeXp(client, username, wallet, delta, kind, note, timestamp) {
  if (!Number.isSafeInteger(delta) || !delta) return wallet;
  const balance = wallet.balance + delta;
  if (balance < 0) {
    throw new engine.GameError('INSUFFICIENT_XP', 'You do not have enough XP for this action.');
  }
  if (balance > XP_BALANCE_LIMIT) {
    throw new engine.GameError('XP_BALANCE_LIMIT', 'Your XP wallet is full.');
  }
  let starterSpent = 0;
  if (delta < 0) {
    const unlocked = Math.max(0, wallet.balance - wallet.starterLocked);
    starterSpent = Math.max(0, Math.min(wallet.starterLocked, -delta - unlocked));
  }
  await client.query(
    `UPDATE xp_wallets
     SET balance = $2, starter_locked = starter_locked - $3, updated_at = $4
     WHERE username = $1;`,
    [username, balance, starterSpent, timestamp]
  );
  await client.query(
    'INSERT INTO xp_ledger (username, delta, kind, note, created_at) VALUES ($1, $2, $3, $4, $5);',
    [username, delta, kind, String(note || '').slice(0, 140), timestamp]
  );
  return { balance, starterLocked: wallet.starterLocked - starterSpent };
}

// Everything the engine tracks that does not have its own column.
function extraOf(a) {
  return {
    v: STATE_VERSION,
    region: a.region,
    salinity: a.salinity,
    modifiers: a.modifiers,
    milestones: a.milestones,
    pendingEvent: a.pendingEvent,
    caravans: a.caravans,
    prepared: a.prepared,
    stats: a.stats,
    marketSold: a.marketSold,
    marketBought: a.marketBought,
    tents: a.tents
  };
}

// Writes one engine result. Runs inside the caller's transaction.
async function saveResult(client, result) {
  const a = result.state;
  await client.query(
    `UPDATE oasis_games SET season = $2, width = $3, height = $4, food = $5, water = $6,
       materials = $7, goods = $8, morale = $9, population = $10, skill_points = $11, forecast = $12,
       last_disaster = $13, status = $14, score = $15, extra = $16, updated_at = $17
     WHERE id = $1;`,
    [a.id, a.season, a.width, a.height, a.food, a.water, a.materials, a.goods, a.morale,
      a.population, a.skillPoints, a.forecast ? JSON.stringify(a.forecast) : null, a.lastDisaster,
      a.status, engine.scoreOf(a), JSON.stringify(extraOf(a)), Date.now()]
  );
  await saveTiles(client, a.id, result.changedTiles);
  await insertRows(client, 'oasis_skills', ['game_id', 'skill_id'],
    result.newSkills.map(skillId => [a.id, skillId]));
  await insertRows(client, 'oasis_events', ['game_id', 'season', 'kind', 'message'],
    result.events.map(event => [a.id, event.season, event.kind, event.message]));
  await insertRows(client, 'oasis_trades', ['game_id', 'season', 'action', 'resource', 'amount', 'xp'],
    result.tradeLog.map(trade => [a.id, trade.season, trade.action, trade.resource, trade.amount, trade.xp]));
}

async function walletInfo(q, owner) {
  const w = await q.query('SELECT balance FROM xp_wallets WHERE username = $1;', [owner]);
  return { xp: w.rows[0] ? Number(w.rows[0].balance) : 0 };
}

function applyAction(state, body) {
  switch (body.type) {
    case 'build':
      return engine.build(state, Number(body.x), Number(body.y), String(body.building));
    case 'demolish':
      return engine.demolish(state, Number(body.x), Number(body.y));
    case 'learn':
      return engine.learn(state, String(body.skill));
    case 'upgrade_routes':
      return engine.upgradeRoutes(state);
    case 'expand':
      return engine.expand(state, String(body.direction));
    case 'trade':
      return engine.trade(state, String(body.action), String(body.resource), body.amount);
    case 'prepare':
      return engine.prepare(state, body.kind === undefined ? undefined : String(body.kind));
    case 'choose':
      return engine.choose(state, Number(body.option));
    case 'flush':
      return engine.flush(state);
    case 'canal':
      return engine.canal(state, Number(body.x), Number(body.y));
    case 'excavate':
      return engine.excavate(state, Number(body.x), Number(body.y));
    case 'festival':
      return engine.festival(state);
    case 'send_caravan':
      return engine.sendCaravan(state, String(body.resource), body.amount);
    case 'endless':
      return engine.goEndless(state);
    case 'archive':
      return engine.archive(state);
    case 'end_season':
      return engine.endSeason(state);
    default:
      throw new engine.GameError('UNKNOWN_ACTION', 'That action does not exist.');
  }
}

function gameSummaryOf(state, info) {
  const status = engine.statusForSeason(state.status, state.season, !!state.stats.endless);
  const buildingCosts = {};
  const buildingMaterials = {};
  Object.keys(STATIC_CATALOG.buildings).forEach(id => {
    buildingCosts[id] = engine.buildingCost(state, id);
    buildingMaterials[id] = engine.buildingMaterials(id);
  });
  const forecast = engine.publicForecast(state);
  const when = engine.seasonInfo(state.season);
  const stats = state.stats || {};
  return {
    id: state.id,
    name: state.name,
    season: state.season,
    seasonName: when.name,
    year: when.year,
    width: state.width,
    height: state.height,
    food: state.food,
    water: state.water,
    materials: state.materials,
    goods: state.goods,
    xp: info && info.xp !== undefined ? info.xp : (Number(state.xp) || 0),
    morale: state.morale,
    population: state.population,
    capacity: engine.housingCapacity(state),
    skillPoints: state.skillPoints,
    skills: state.skills,
    buildingCosts,
    buildingMaterials,
    forecast,
    forecastText: engine.describeForecast(forecast),
    prepared: state.prepared,
    prepareCost: engine.prepareCost(state),
    lastDisaster: state.lastDisaster,
    status: status,
    firstBoard: !!state.firstBoard,
    wasPrimary: !!state.wasPrimary,
    archived: status === 'archived',
    archivedAt: state.archivedAt || null,
    // These only ever make sense for the one board holding the primary slot; a practice board
    // simply has nothing to archive or carry on, since it was never the primary to begin with.
    canGoEndless: !!state.firstBoard && status === 'won',
    canArchive: !!state.firstBoard && (status === 'won' || status === 'lost'),
    seasonsSurvived: Math.min(engine.VICTORY_SEASON, Math.max(0, state.season - 1)),
    seasonGoal: engine.VICTORY_SEASON,
    winPopulation: engine.WIN_POPULATION,
    peakPopulation: stats.peakPopulation || state.population,
    threatStage: engine.threatStep(state.season) + 1,
    routeLevel: engine.routeUpgradeLevel(state),
    routeUpgradeCost: engine.routeUpgradeCost(state),
    expandCost: engine.expansionCost(state),
    region: state.region,
    salinity: state.salinity,
    caps: engine.storageCaps(state),
    harvest: engine.production(state),
    upkeep: { food: state.population, water: engine.thirst(state) },
    shade: engine.shadeCover(state),
    event: engine.eventView(state),
    milestones: engine.milestoneProgress(state),
    modifiers: state.modifiers.filter(m => m.until >= state.season),
    caravans: state.caravans,
    caravanCapacity: engine.caravanCapacity(state),
    caravanSlots: engine.caravanSlots(state),
    marketRemaining: engine.marketRemaining(state),
    flush: engine.flushInfo(state),
    score: engine.scoreOf(state),
    perks: state.perks,
    festivalReady: engine.festivalReady(state),
    legacyReady: status === 'won' && !stats.legacyClaimed
  };
}

function buildViewPayload(state, events, listed, info) {
  const visibleEvents = events.slice();
  if (engine.statusForSeason(state.status, state.season, !!state.stats.endless) === 'won' &&
      !visibleEvents.some(event => event.kind === 'victory')) {
    visibleEvents.push({
      season: engine.VICTORY_SEASON,
      kind: 'victory',
      message: 'This oasis had already survived beyond the 50-season milestone.'
    });
  }
  return {
    game: gameSummaryOf(state, info),
    tiles: state.tiles,
    events: visibleEvents.slice(-30),
    market: engine.marketPrices(state),
    catalog: STATIC_CATALOG,
    online: Object.assign({}, ONLINE_STATUS, { listed: !!listed })
  };
}

function buildCompactActionPayload(result, listed, info) {
  const state = result.state;
  return {
    compact: true,
    game: gameSummaryOf(state, info),
    changedTiles: result.changedTiles,
    newEvents: result.events,
    market: engine.marketPrices(state),
    online: Object.assign({}, ONLINE_STATUS, { listed: !!listed })
  };
}

// What the client receives: the game, its map, the event log, and the catalog.
async function viewOf(db, state, knownListed, info) {
  if (knownListed !== undefined) {
    const events = await db.query(
      'SELECT season, kind, message FROM oasis_events WHERE game_id = $1 ORDER BY id DESC LIMIT 30;',
      [state.id]
    );
    return buildViewPayload(state, events.rows.reverse(), knownListed, info);
  }
  const r = await db.query(
    `SELECT
       COALESCE(
         (SELECT json_agg(ev ORDER BY ev.id ASC) FROM (
           SELECT id, season, kind, message FROM oasis_events
           WHERE game_id = $1 ORDER BY id DESC LIMIT 30
         ) ev),
         '[]'::json
       ) AS events_json,
       EXISTS (SELECT 1 FROM oasis_trade_listings WHERE game_id = $1) AS is_listed;`,
    [state.id]
  );
  const row = r.rows[0];
  const events = (row && Array.isArray(row.events_json) ? row.events_json : [])
    .map(ev => ({ season: ev.season, kind: ev.kind, message: ev.message }));
  return buildViewPayload(state, events, row ? row.is_listed : false, info);
}

async function fetchOffersForGame(db, gameId, username) {
  const game = await db.query(
    `SELECT g.id,
       COALESCE(
         (SELECT json_agg(row_to_json(o_row)) FROM (
           SELECT o.id, o.sender_game_id, sg.name AS sender_name,
                  o.recipient_game_id, rg.name AS recipient_name,
                  o.resource, o.amount, o.xp, o.status, o.created_at
           FROM oasis_trade_offers o
           JOIN oasis_games sg ON sg.id = o.sender_game_id
           JOIN oasis_games rg ON rg.id = o.recipient_game_id
           WHERE (o.sender_game_id = g.id OR o.recipient_game_id = g.id)
             AND o.currency = 'xp'
           ORDER BY o.created_at DESC
           LIMIT 50
         ) o_row),
         '[]'::json
       ) AS offers_json
     FROM oasis_games g
     WHERE g.id = $1 AND g.owner = $2;`,
    [gameId, username]
  );
  if (!game.rows[0]) return null;
  return Array.isArray(game.rows[0].offers_json) ? game.rows[0].offers_json : [];
}

function handleError(res, err, log) {
  if (err instanceof engine.GameError && err.code === 'GAME_LIMIT') {
    return res.status(409).json({ error: err.code, message: err.message });
  }
  if (err instanceof engine.GameError) {
    return res.status(400).json({ error: err.code, message: err.message });
  }
  if (err && err.notFound) {
    return res.status(404).json({ error: 'NOT_FOUND', message: err.message });
  }
  log('Oasis failure:', err && err.message);
  return res.status(500).json({ error: 'SERVER_ERROR', message: 'Something went wrong on the server.' });
}

// Shared by the HTTP route and the authenticated WebSocket action channel.
// The transaction and all game rules stay identical whichever transport is used.
export async function performOasisAction({ db, ensureXpAccount, owner, gameId, body, compact = true }) {
  if (!ID_RE.test(gameId)) throw notFound();
  const action = body || {};
  const archiving = action.type === 'archive';
  await ensureXpAccount(owner);
  const outcome = await withTransaction(db, async (client) => {
    const wallet = await lockXpWallet(client, owner);
    const before = await loadState(client, gameId, owner, true, true);
    if (!before) throw notFound();
    before.xp = wallet.balance;
    const listed = before._listed;
    let result;
    let info;
    if (archiving && !before.firstBoard) {
      // Archiving only means something for the board currently holding the primary slot: that
      // is the one action that releases it so a later-created game can take it over. A practice
      // board has nothing to release, so there is nothing for this action to do to it.
      throw new engine.GameError('NOT_PRIMARY', 'Only your primary oasis can be archived.');
    }
    result = applyAction(before, action);
    const xpDelta = Number(result.state.xp) - wallet.balance;
    if (xpDelta !== 0) {
      const kind = action.type === 'trade'
        ? 'oasis_market'
        : (xpDelta > 0 ? 'oasis_reward' : 'oasis_spend');
      const updated = await changeXp(
        client,
        owner,
        wallet,
        xpDelta,
        kind,
        result.events.map(event => event.message).join(' '),
        Date.now()
      );
      result.state.xp = updated.balance;
      info = { xp: updated.balance };
    } else {
      info = { xp: wallet.balance };
    }
    await saveResult(client, result);
    if (archiving) {
      // Release the primary slot and the forced public listing that comes with it. The board
      // keeps was_primary = true forever, which is the historical record that it once held the
      // slot; first_board flips to false, which is what actually frees the slot for a new game.
      const archivedAt = Date.now();
      await client.query(
        'UPDATE oasis_games SET first_board = false, archived_at = $2 WHERE id = $1;',
        [result.state.id, archivedAt]
      );
      await client.query('DELETE FROM oasis_trade_listings WHERE game_id = $1;', [result.state.id]);
      // Keep the in-memory state (used to build the response below) in step with the two
      // columns we just updated directly, so the reply reflects the released slot right away.
      result.state.firstBoard = false;
      result.state.archivedAt = archivedAt;
    }
    if (compact) return { compact: true, result, listed, info };
    const events = await client.query(
      'SELECT season, kind, message FROM oasis_events WHERE game_id = $1 ORDER BY id DESC LIMIT 30;',
      [result.state.id]
    );
    return { compact: false, state: result.state, events: events.rows.reverse(), listed, info };
  });
  return outcome.compact
    ? buildCompactActionPayload(outcome.result, outcome.listed, outcome.info)
    : buildViewPayload(outcome.state, outcome.events, outcome.listed, outcome.info);
}


const OASIS_CURRENCY_MIGRATION = 'oasis_coins_to_xp_v1';

async function migrateLegacyOasisCurrency(db, ensureXpAccount, log) {
  const legacyOwners = await db.query(
    "SELECT DISTINCT owner FROM oasis_games " +
    "WHERE legacy_coins > 0 " +
    "AND CASE WHEN COALESCE(extra->>'v', '') ~ '^[0-9]+
  app.get(BASE + '/games', authenticateToken, async (req, res) => {
    try {
      const r = await db.query(
        `SELECT id, name, season, first_board AS "isPrimary", was_primary AS "wasPrimary",
                archived_at IS NOT NULL AS archived,
                CASE
                  WHEN status = 'active' AND season > $2
                    AND COALESCE((extra->'stats'->>'endless')::boolean, false) = false
                  THEN 'won'
                  ELSE status
                END AS status
         FROM oasis_games WHERE owner = $1 ORDER BY first_board DESC, updated_at DESC LIMIT 50;`,
        [req.user.username, engine.VICTORY_SEASON]
      );
      res.json({ games: r.rows });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/games', authenticateToken, jsonBody, async (req, res) => {
    try {
      const owner = req.user.username;
      const body = req.body || {};
      const name = String(body.name || '').replace(/[<>]/g, '').trim().slice(0, 40) || 'Unnamed oasis';
      await ensureXpAccount(owner);
      const regionId = Object.prototype.hasOwnProperty.call(STATIC_CATALOG.regions, body.region) ? body.region : 'springs';
      let state;
      let startEvent;
      await withTransaction(db, async (client) => {
        const wallet = await lockXpWallet(client, owner);
        // The wallet row serializes concurrent creations from this owner, so this check and the
        // insert below are effectively atomic: two simultaneous creations cannot both claim primary.
        const count = await client.query('SELECT COUNT(*)::int AS n FROM oasis_games WHERE owner = $1;', [owner]);
        if (count.rows[0].n >= MAX_GAMES_PER_USER) {
          throw new engine.GameError('GAME_LIMIT', 'You can keep up to ' + MAX_GAMES_PER_USER + ' oases. Delete one first.');
        }
        // The primary slot is open only when no current board holds it. The very first oasis an
        // owner ever makes claims it; after that, a slot opens again only once its holder is
        // archived (see the /archive action). A board that starts as practice never becomes
        // primary later by any other path (not by winning, not by the primary's being deleted).
        const primaryHeld = await client.query('SELECT 1 FROM oasis_games WHERE owner = $1 AND first_board LIMIT 1;', [owner]);
        const claimsPrimary = !primaryHeld.rows[0];
        // New regions open once a board that was (or is) your primary has won once, even if it
        // was later archived or carried on as endless.
        if (STATIC_CATALOG.regions[regionId].unlock) {
          const won = await client.query(
            `SELECT 1 FROM oasis_games WHERE owner = $1 AND was_primary AND (extra->'stats'->>'wonOnce') = 'true' LIMIT 1;`,
            [owner]
          );
          if (!won.rows[0]) {
            throw new engine.GameError('REGION_LOCKED', 'Win a game to open this region.');
          }
        }
        // A board that was (or is) your primary and has won can send one skill ahead to a
        // daughter oasis, once. Practice boards never qualify, even if they happened to win.
        let legacySkill = null;
        if (body.legacyFrom) {
          if (!ID_RE.test(String(body.legacyFrom))) throw new engine.GameError('BAD_LEGACY', 'Choose one of your primary oases that has won.');
          const source = await loadState(client, String(body.legacyFrom), owner, true, false);
          const eligible = source && source.wasPrimary && source.stats.wonOnce;
          if (!eligible) throw new engine.GameError('BAD_LEGACY', 'Only a primary oasis that has won can pass on a legacy.');
          if (source.stats.legacyClaimed) throw new engine.GameError('BAD_LEGACY', 'That oasis has already passed on its legacy.');
          const skill = String(body.legacySkill || '');
          if (source.skills.indexOf(skill) === -1 || !Object.prototype.hasOwnProperty.call(STATIC_CATALOG.skills, skill)) {
            throw new engine.GameError('BAD_LEGACY', 'Choose a skill that oasis had learned.');
          }
          legacySkill = skill;
          await client.query(
            `UPDATE oasis_games
             SET extra = extra || jsonb_build_object('stats', COALESCE(extra->'stats', '{}'::jsonb) || jsonb_build_object('legacyClaimed', true))
             WHERE id = $1;`,
            [source.id]
          );
        }
        state = engine.createGame(name, randomInt(1, 2147483647), { region: regionId, legacySkill });
        if (state.xp > 0) {
          const bonus = Math.min(Number(state.xp), Math.max(0, XP_BALANCE_LIMIT - wallet.balance));
          if (bonus > 0) {
            await changeXp(client, owner, wallet, bonus, 'oasis_reward', 'Inherited Oasis skill bonus', Date.now());
          }
        }
        state.id = randomUUID();
        state.firstBoard = claimsPrimary;
        state.wasPrimary = claimsPrimary;
        startEvent = {
          season: 1,
          kind: 'start',
          message: (claimsPrimary
            ? 'The spring still runs in the '
            : 'This is a practice oasis, offline and just for you, in the ') +
            STATIC_CATALOG.regions[regionId].name.toLowerCase() +
            '. Season 1 is calm. Survive ' + engine.VICTORY_SEASON + ' seasons and grow to at least ' +
            engine.WIN_POPULATION + ' people.' + (legacySkill ? ' Your ancestors\u2019 skill, ' +
            STATIC_CATALOG.skills[legacySkill].name + ', comes with you.' : '') +
            (claimsPrimary ? '' : ' A practice oasis never becomes your primary board and stays off the community directory, aid, the leaderboard, and the wonder.')
        };
        await client.query(
          `INSERT INTO oasis_games (id, owner, name, seed, season, width, height, food, water, materials,
             goods, morale, population, skill_points, forecast, last_disaster, status, first_board, was_primary,
             score, extra, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22);`,
          [state.id, owner, state.name, state.seed, state.season, state.width, state.height, state.food,
            state.water, state.materials, state.goods, state.morale, state.population,
            state.skillPoints, null, null, state.status, claimsPrimary, claimsPrimary,
            engine.scoreOf(state), JSON.stringify(extraOf(state)), Date.now()]
        );
        await saveTiles(client, state.id, state.tiles);
        if (legacySkill) {
          await client.query('INSERT INTO oasis_skills (game_id, skill_id) VALUES ($1, $2);', [state.id, legacySkill]);
        }
        await client.query(
          'INSERT INTO oasis_events (game_id, season, kind, message) VALUES ($1, $2, $3, $4);',
          [state.id, startEvent.season, startEvent.kind, startEvent.message]
        );
        if (claimsPrimary) {
          await client.query(
            'INSERT INTO oasis_trade_listings (game_id, created_at) VALUES ($1, $2) ON CONFLICT (game_id) DO NOTHING;',
            [state.id, Date.now()]
          );
        }
      });
      res.status(201).json(buildViewPayload(state, [startEvent], !!state.firstBoard, await walletInfo(db, owner)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.get(BASE + '/games/:id', authenticateToken, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      await ensureXpAccount(req.user.username);
      const state = await loadState(db, req.params.id, req.user.username, false, true);
      if (!state) throw notFound();
      res.json(await viewOf(db, state, state._listed, await walletInfo(db, req.user.username)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/games/:id/actions', authenticateToken, jsonBody, async (req, res) => {
    try {
      const data = await performOasisAction({
        db,
        ensureXpAccount,
        owner: req.user.username,
        gameId: req.params.id,
        body: req.body || {},
        compact: req.query.compact === '1'
      });
      res.json(data);
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.delete(BASE + '/games/:id', authenticateToken, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      const owner = req.user.username;
      await ensureXpAccount(owner);
      await withTransaction(db, async (client) => {
        await lockXpWallet(client, owner);
        const current = await client.query(
          `SELECT first_board, status, season, COALESCE((extra->'stats'->>'endless')::boolean, false) AS endless
           FROM oasis_games WHERE id = $1 AND owner = $2 FOR UPDATE;`,
          [req.params.id, owner]
        );
        if (!current.rows[0]) throw notFound();
        // The primary slot is released only by finishing the board (then archiving it), never by
        // dropping it mid-run. Deleting a running primary would silently discard its legacy.
        const row = current.rows[0];
        if (row.first_board && engine.statusForSeason(row.status, row.season, row.endless) === 'active') {
          throw new engine.GameError('PRIMARY_IN_PLAY', 'Your primary oasis is still in play. Finish it, then archive it, before deleting.');
        }
        // Deleting a board never promotes another one to primary: only a game created after
        // the primary is explicitly archived can claim that slot (see POST /games and /archive).
        // If the deleted board held the slot, the slot is simply empty until that happens.
        await client.query('DELETE FROM oasis_games WHERE id = $1 AND owner = $2;', [req.params.id, owner]);
      });
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Combined trade board endpoint: returns listed games and offers in 1 HTTP call.
  app.get(BASE + '/online/board', authenticateToken, async (req, res) => {
    try {
      const gameId = String(req.query.gameId || '');
      if (!ID_RE.test(gameId)) throw notFound();
      const r = await db.query(
        `SELECT g.id,
           COALESCE(
             (SELECT json_agg(row_to_json(lg)) FROM (
               SELECT g2.id, g2.name, g2.season, g2.owner
               FROM oasis_trade_listings l
               JOIN oasis_games g2 ON g2.id = l.game_id
               WHERE g2.owner <> $2 AND g2.status = 'active' AND g2.season <= ${engine.VICTORY_SEASON}
               ORDER BY l.created_at DESC
               LIMIT 100
             ) lg),
             '[]'::json
           ) AS games_json,
           COALESCE(
             (SELECT json_agg(row_to_json(o_row)) FROM (
               SELECT o.id, o.sender_game_id, sg.name AS sender_name,
                      o.recipient_game_id, rg.name AS recipient_name,
                      o.resource, o.amount, o.xp, o.status, o.created_at
               FROM oasis_trade_offers o
               JOIN oasis_games sg ON sg.id = o.sender_game_id
               JOIN oasis_games rg ON rg.id = o.recipient_game_id
               WHERE (o.sender_game_id = g.id OR o.recipient_game_id = g.id)
                 AND o.currency = 'xp'
               ORDER BY o.created_at DESC
               LIMIT 50
             ) o_row),
             '[]'::json
           ) AS offers_json
         FROM oasis_games g
         WHERE g.id = $1 AND g.owner = $2;`,
        [gameId, req.user.username]
      );
      if (!r.rows[0]) throw notFound();
      res.json({
        games: Array.isArray(r.rows[0].games_json) ? r.rows[0].games_json : [],
        offers: Array.isArray(r.rows[0].offers_json) ? r.rows[0].offers_json : []
      });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Best scores across the site. Resilience counts, not wealth.
  app.get(BASE + '/leaderboard', authenticateToken, async (req, res) => {
    try {
      const r = await db.query(
        `SELECT g.name, g.owner, g.score, g.season,
                CASE
                  WHEN g.status = 'active' AND g.season > $1
                    AND COALESCE((g.extra->'stats'->>'endless')::boolean, false) = false
                  THEN 'won'
                  ELSE g.status
                END AS status,
                g.extra->>'region' AS region
         FROM oasis_games g
         -- Practice oases are offline: they never appear on the public leaderboard, even if
         -- they happened to win or score well. Only a board that was (or is) a primary counts.
         WHERE g.score > 0 AND g.was_primary
         ORDER BY g.score DESC, g.id
         LIMIT ${LEADERBOARD_LIMIT};`,
        [engine.VICTORY_SEASON]
      );
      res.json({ me: req.user.username, entries: r.rows });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Neighbors can send food, water, or materials to another player's open oasis.
  app.post(BASE + '/games/:id/aid', authenticateToken, jsonBody, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      const owner = req.user.username;
      const body = req.body || {};
      const toId = String(body.toGameId || '');
      if (!ID_RE.test(toId)) throw new engine.GameError('BAD_TARGET', 'Choose an oasis to help.');
      if (toId === req.params.id) throw new engine.GameError('BAD_TARGET', 'Choose a neighbor, not your own oasis.');
      const resource = String(body.resource);
      if (['food', 'water', 'materials'].indexOf(resource) === -1) {
        throw new engine.GameError('BAD_RESOURCE', 'You can send food, water, or materials.');
      }
      const amount = Math.floor(Number(body.amount));
      if (!(amount >= 1 && amount <= AID_UNIT_LIMIT)) {
        throw new engine.GameError('BAD_AMOUNT', 'Send between 1 and ' + AID_UNIT_LIMIT + ' units at a time.');
      }
      const sender = await withTransaction(db, async (client) => {
        // Lock both oases in a fixed order so two neighbors helping each other cannot deadlock.
        const locked = await client.query(
          'SELECT id FROM oasis_games WHERE id = ANY($1::text[]) ORDER BY id FOR UPDATE;',
          [[req.params.id, toId]]
        );
        if (locked.rows.length !== 2) throw notFound();
        const from = await loadState(client, req.params.id, owner, false, false);
        if (!from) throw notFound();
        if (!from.firstBoard) {
          throw new engine.GameError('NOT_PRIMARY', 'Practice oases are offline and cannot send aid. Use your primary oasis.');
        }
        const to = await loadState(client, toId, null, false, true);
        if (!to || !to._listed || !to.firstBoard) throw new engine.GameError('NOT_OPEN', 'That oasis is not open for trade.');
        if (to.owner === owner) throw new engine.GameError('BAD_TARGET', 'Choose another player\u2019s oasis.');
        if (from.status !== 'active' || to.status !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Aid can only travel between oases that are still standing.');
        }
        const sentToday = await client.query(
          'SELECT COALESCE(SUM(amount), 0)::int AS sent FROM oasis_aid WHERE from_owner = $1 AND created_at >= $2;',
          [owner, utcDayStart()]
        );
        if (Number(sentToday.rows[0].sent) + amount > AID_DAILY_UNIT_LIMIT) {
          throw new engine.GameError('AID_LIMIT', 'You can send up to ' + AID_DAILY_UNIT_LIMIT + ' units of aid a day.');
        }
        if (from[resource] < amount) {
          throw new engine.GameError('INSUFFICIENT_STOCK', 'You only have ' + from[resource] + ' ' + resource + '.');
        }
        const room = engine.storageCaps(to)[resource] - to[resource];
        const given = Math.min(amount, room);
        if (given < 1) throw new engine.GameError('RECIPIENT_FULL', 'That oasis has no room for more ' + resource + '.');
        from[resource] -= given;
        to[resource] += given;
        from.stats.aids = (from.stats.aids || 0) + 1;
        from.morale = Math.min(100, from.morale + 2);
        to.morale = Math.min(100, to.morale + 2);
        await saveResult(client, {
          state: from, changedTiles: [], newSkills: [], tradeLog: [],
          events: [{ season: from.season, kind: 'aid', message: 'Sent ' + given + ' ' + resource + ' to ' + to.name + '. Goodwill lifted morale.' }]
        });
        await saveResult(client, {
          state: to, changedTiles: [], newSkills: [], tradeLog: [],
          events: [{ season: to.season, kind: 'aid', message: 'A neighbor, ' + from.name + ', sent ' + given + ' ' + resource + '. Morale lifted.' }]
        });
        await client.query(
          'INSERT INTO oasis_aid (from_game_id, to_game_id, from_owner, resource, amount, created_at) VALUES ($1, $2, $3, $4, $5, $6);',
          [from.id, to.id, owner, resource, given, Date.now()]
        );
        return from;
      });
      res.json(await viewOf(db, sender, undefined, await walletInfo(db, owner)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // The community wonder: everyone's materials and goods build it together.
  app.get(BASE + '/wonder', authenticateToken, async (req, res) => {
    try {
      const owner = req.user.username;
      const rows = await db.query(
        `SELECT w.id, w.name, w.goal, w.progress, w.completed_at,
                COALESCE((SELECT SUM(c.points) FROM oasis_wonder_contrib c WHERE c.wonder_id = w.id AND c.owner = $1), 0)::int AS mine,
                (SELECT COUNT(DISTINCT c.owner) FROM oasis_wonder_contrib c WHERE c.wonder_id = w.id)::int AS builders
         FROM oasis_wonders w ORDER BY w.id;`,
        [owner]
      );
      const today = await db.query(
        'SELECT COALESCE(SUM(points), 0)::int AS p FROM oasis_wonder_contrib WHERE owner = $1 AND created_at >= $2;',
        [owner, utcDayStart()]
      );
      res.json({
        wonders: rows.rows.filter(row => WONDERS[row.id]).map(row => ({
          id: row.id,
          name: row.name,
          desc: WONDERS[row.id].desc,
          perkDesc: WONDERS[row.id].perkDesc,
          minShare: WONDERS[row.id].minShare,
          goal: row.goal,
          progress: row.progress,
          completed: row.completed_at !== null,
          mine: row.mine,
          builders: row.builders
        })),
        todayPoints: Number(today.rows[0].p),
        dailyLimit: WONDER_DAILY_POINT_LIMIT,
        pointValues: WONDER_POINTS
      });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/games/:id/wonder', authenticateToken, jsonBody, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      const owner = req.user.username;
      const body = req.body || {};
      const wonderId = String(body.wonder || 'great_cistern');
      const resource = String(body.resource);
      const unitPoints = Object.prototype.hasOwnProperty.call(WONDER_POINTS, resource) ? WONDER_POINTS[resource] : 0;
      if (!Object.prototype.hasOwnProperty.call(WONDERS, wonderId)) throw new engine.GameError('BAD_WONDER', 'That wonder does not exist.');
      if (!unitPoints) throw new engine.GameError('BAD_RESOURCE', 'The wonder is built from materials and goods.');
      const amount = Math.floor(Number(body.amount));
      if (!(amount >= 1 && amount <= 20)) throw new engine.GameError('BAD_AMOUNT', 'Contribute between 1 and 20 units at a time.');
      const state = await withTransaction(db, async (client) => {
        const game = await loadState(client, req.params.id, owner, true, false);
        if (!game) throw notFound();
        if (!game.firstBoard) {
          throw new engine.GameError('NOT_PRIMARY', 'Practice oases are offline and cannot give to the community wonder. Use your primary oasis.');
        }
        if (game.status !== 'active') throw new engine.GameError('GAME_OVER', 'Only a standing oasis can contribute.');
        const wonder = await client.query('SELECT id, goal, progress, completed_at FROM oasis_wonders WHERE id = $1 FOR UPDATE;', [wonderId]);
        const row = wonder.rows[0];
        if (!row) throw new engine.GameError('BAD_WONDER', 'That wonder does not exist.');
        if (row.completed_at !== null) throw new engine.GameError('WONDER_DONE', 'This wonder is already complete.');
        const today = await client.query(
          'SELECT COALESCE(SUM(points), 0)::int AS p FROM oasis_wonder_contrib WHERE owner = $1 AND created_at >= $2;',
          [owner, utcDayStart()]
        );
        const remaining = WONDER_DAILY_POINT_LIMIT - Number(today.rows[0].p);
        const byLimit = Math.floor(remaining / unitPoints);
        const byGoal = Math.ceil((row.goal - row.progress) / unitPoints);
        const units = Math.min(amount, byLimit, byGoal, game[resource]);
        if (units < 1) {
          throw new engine.GameError(byLimit < 1 ? 'WONDER_LIMIT' : 'INSUFFICIENT_STOCK',
            byLimit < 1 ? 'You have given all you can to the wonder today.' : 'You only have ' + game[resource] + ' ' + resource + '.');
        }
        const points = units * unitPoints;
        const finished = row.progress + points >= row.goal;
        const now = Date.now();
        game[resource] -= units;
        game.stats.wonderPoints = (game.stats.wonderPoints || 0) + points;
        await client.query(
          'UPDATE oasis_wonders SET progress = LEAST(goal, progress + $2), completed_at = CASE WHEN progress + $2 >= goal THEN $3 ELSE completed_at END WHERE id = $1;',
          [wonderId, points, now]
        );
        await client.query(
          'INSERT INTO oasis_wonder_contrib (wonder_id, owner, points, created_at) VALUES ($1, $2, $3, $4);',
          [wonderId, owner, points, now]
        );
        await saveResult(client, {
          state: game, changedTiles: [], newSkills: [], tradeLog: [],
          events: [{
            season: game.season, kind: 'wonder',
            message: 'Gave ' + units + ' ' + resource + ' (' + points + ' points) to ' + WONDERS[wonderId].name + '.' +
              (finished ? ' The wonder is complete!' : '')
          }]
        });
        return game;
      });
      res.json(await viewOf(db, state, undefined, await walletInfo(db, owner)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.get(BASE + '/online/games', authenticateToken, async (req, res) => {
    try {
      const viewer = req.user && req.user.username ? req.user.username : null;
      const result = await db.query(
        `SELECT g.id, g.name, g.season, g.owner
         FROM oasis_trade_listings l
         JOIN oasis_games g ON g.id = l.game_id
         WHERE ($1::text IS NULL OR g.owner <> $1::text)
           AND (g.status IN ('active', 'won') OR g.first_board)
         ORDER BY l.created_at DESC
         LIMIT 100;`,
        [viewer]
      );
      res.json({ games: result.rows });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Read-only visit to an oasis whose owner has opened it in the directory.
  app.get(BASE + '/online/games/:id', authenticateToken, async (req, res) => {
    try {
      const gameId = String(req.params.id || '');
      if (!ID_RE.test(gameId)) throw notFound();
      const viewer = req.user && req.user.username ? req.user.username : null;
      const listed = await db.query(
        `SELECT g.owner
         FROM oasis_trade_listings l
         JOIN oasis_games g ON g.id = l.game_id
         WHERE g.id = $1 AND (g.status IN ('active', 'won') OR g.first_board)
           AND ($2::text IS NULL OR g.owner <> $2::text)
         LIMIT 1;`,
        [gameId, viewer]
      );
      if (!listed.rows[0]) throw notFound();
      const state = await loadState(db, gameId, listed.rows[0].owner, false, false);
      if (!state) throw notFound();
      res.json({ game: gameSummaryOf(state), owner: listed.rows[0].owner, tiles: state.tiles, catalog: STATIC_CATALOG });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.get(BASE + '/online/offers', authenticateToken, async (req, res) => {
    try {
      const gameId = String(req.query.gameId || '');
      if (!ID_RE.test(gameId)) throw notFound();
      const offers = await fetchOffersForGame(db, gameId, req.user.username);
      if (offers === null) throw notFound();
      res.json({ offers });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/listings', authenticateToken, jsonBody, async (req, res) => {
    try {
      const body = req.body || {};
      const gameId = String(body.gameId || '');
      if (!ID_RE.test(gameId) || typeof body.open !== 'boolean') {
        throw new engine.GameError('INVALID_LISTING', 'Choose an oasis and whether to open or close its trade listing.');
      }
      const listed = await withTransaction(db, async (client) => {
        const result = await client.query(
          `SELECT status, season, first_board, COALESCE((extra->'stats'->>'endless')::boolean, false) AS endless
           FROM oasis_games WHERE id = $1 AND owner = $2 FOR UPDATE;`,
          [gameId, req.user.username]
        );
        if (!result.rows[0]) throw notFound();
        if (result.rows[0].first_board && !body.open) {
          throw new engine.GameError('FIRST_BOARD_PUBLIC', 'Your primary oasis is always public.');
        }
        if (body.open && !result.rows[0].first_board) {
          throw new engine.GameError('NOT_PRIMARY', 'Practice oases are offline and cannot be listed for trade. Only your primary oasis can be.');
        }
        if (body.open && engine.statusForSeason(result.rows[0].status, result.rows[0].season, result.rows[0].endless) !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Only active oases can be opened for trade.');
        }
        if (body.open) {
          await client.query(
            'INSERT INTO oasis_trade_listings (game_id, created_at) VALUES ($1, $2) ON CONFLICT (game_id) DO UPDATE SET created_at = EXCLUDED.created_at;',
            [gameId, Date.now()]
          );
        } else {
          await client.query('DELETE FROM oasis_trade_listings WHERE game_id = $1;', [gameId]);
        }
        return body.open;
      });
      res.json({ listed });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/offers', authenticateToken, jsonBody, async (req, res) => {
    try {
      const body = req.body || {};
      const senderGameId = String(body.gameId || '');
      const recipientGameId = String(body.recipientGameId || '');
      const amount = body.amount;
      const xp = body.xp;
      if (!ID_RE.test(senderGameId) || !ID_RE.test(recipientGameId) || senderGameId === recipientGameId ||
          !['food', 'water'].includes(body.resource) || !Number.isSafeInteger(amount) ||
          amount < 1 || amount > OFFER_AMOUNT_LIMIT || !Number.isSafeInteger(xp) ||
          xp < 1 || xp > OFFER_XP_LIMIT) {
        throw new engine.GameError('INVALID_OFFER', 'Choose an active trade, a resource amount from 1 to 20, and an offer of 1 to 20 XP.');
      }
      await ensureXpAccount(req.user.username);
      const offer = await withTransaction(db, async (client) => {
        const ids = [senderGameId, recipientGameId].sort();
        const games = await client.query(
          `SELECT g.id, g.owner, g.name, g.status, g.season, g.food, g.water,
                  COALESCE((g.extra->'stats'->>'endless')::boolean, false) AS endless,
                  EXISTS (SELECT 1 FROM oasis_trade_listings l WHERE l.game_id = g.id) AS is_listed
           FROM oasis_games g
           WHERE g.id = ANY($1::text[])
           ORDER BY g.id
           FOR UPDATE OF g;`,
          [ids]
        );
        const sender = games.rows.find(g => g.id === senderGameId);
        const recipient = games.rows.find(g => g.id === recipientGameId);
        if (!sender || sender.owner !== req.user.username || !recipient) throw notFound();
        if (engine.statusForSeason(sender.status, sender.season, sender.endless) !== 'active' ||
            engine.statusForSeason(recipient.status, recipient.season, recipient.endless) !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Both oases must be active to trade.');
        }
        if (!recipient.is_listed) throw new engine.GameError('NOT_LISTED', 'That oasis is not currently open for trade.');
        if (recipient[body.resource] < amount) throw new engine.GameError('INSUFFICIENT_STOCK', 'That oasis does not currently have enough of this resource.');
        const wallet = await lockXpWallet(client, req.user.username);
        const available = Math.max(0, wallet.balance - wallet.starterLocked);
        if (available < xp) {
          throw new engine.GameError('INSUFFICIENT_XP', 'Only ' + available + ' unlocked XP is available for online trades.');
        }
        const dayStart = new Date();
        dayStart.setUTCHours(0, 0, 0, 0);
        const sentToday = await client.query(
          `SELECT COALESCE(-SUM(delta), 0)::int AS sent
           FROM xp_ledger
           WHERE username = $1 AND kind = 'oasis_trade_out' AND created_at >= $2;`,
          [req.user.username, dayStart.getTime()]
        );
        if (Number(sentToday.rows[0].sent) + xp > XP_DAILY_TRANSFER_LIMIT) {
          throw new engine.GameError('TRADE_XP_LIMIT', 'Online trades are limited to ' + XP_DAILY_TRANSFER_LIMIT + ' XP sent per day.');
        }
        const createdAt = Date.now();
        const result = await client.query(
          `INSERT INTO oasis_trade_offers
             (id, sender_game_id, recipient_game_id, resource, amount, xp, currency, status, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'xp', 'pending', $7)
           RETURNING id, sender_game_id, recipient_game_id, resource, amount, xp, status, created_at;`,
          [randomUUID(), senderGameId, recipientGameId, body.resource, amount, xp, createdAt]
        );
        return Object.assign({}, result.rows[0], {
          sender_name: sender.name,
          recipient_name: recipient.name
        });
      });
      res.status(201).json({ offer });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/offers/:id/respond', authenticateToken, jsonBody, async (req, res) => {
    try {
      const offerId = String(req.params.id || '');
      const body = req.body || {};
      const gameId = String(body.gameId || '');
      if (!ID_RE.test(offerId) || !ID_RE.test(gameId) || !['accept', 'decline'].includes(body.action)) {
        throw new engine.GameError('INVALID_RESPONSE', 'Choose a valid offer response.');
      }
      if (body.action === 'accept') {
        const parties = await db.query(
          `SELECT sg.owner AS sender_owner, rg.owner AS recipient_owner
           FROM oasis_trade_offers o
           JOIN oasis_games sg ON sg.id = o.sender_game_id
           JOIN oasis_games rg ON rg.id = o.recipient_game_id
           WHERE o.id = $1 AND o.recipient_game_id = $2 AND rg.owner = $3
             AND o.currency = 'xp';`,
          [offerId, gameId, req.user.username]
        );
        if (!parties.rows[0]) throw notFound();
        await Promise.all([
          ensureXpAccount(parties.rows[0].sender_owner),
          ensureXpAccount(parties.rows[0].recipient_owner)
        ]);
      }
      const response = await withTransaction(db, async (client) => {
        if (body.action === 'decline') {
          const declined = await client.query(
            `UPDATE oasis_trade_offers o
             SET status = 'declined', responded_at = $4
             FROM oasis_games g
             WHERE o.id = $1 AND o.recipient_game_id = $2
               AND g.id = o.recipient_game_id AND g.owner = $3
               AND o.status = 'pending'
             RETURNING o.id;`,
            [offerId, gameId, req.user.username, Date.now()]
          );
          if (declined.rows[0]) return { status: 'declined' };
          const check = await client.query(
            `SELECT o.status
             FROM oasis_trade_offers o
             JOIN oasis_games g ON g.id = o.recipient_game_id
             WHERE o.id = $1 AND o.recipient_game_id = $2 AND g.owner = $3;`,
            [offerId, gameId, req.user.username]
          );
          if (!check.rows[0]) throw notFound();
          throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
        }

        const initialResult = await client.query('SELECT * FROM oasis_trade_offers WHERE id = $1;', [offerId]);
        const initialOffer = initialResult.rows[0];
        if (!initialOffer || initialOffer.recipient_game_id !== gameId || initialOffer.currency !== 'xp') throw notFound();
        if (initialOffer.status !== 'pending') throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
        const ids = [initialOffer.sender_game_id, initialOffer.recipient_game_id].sort();
        const games = await client.query(
          `SELECT id, owner, name, season, status, food, water,
                  COALESCE((extra->'stats'->>'endless')::boolean, false) AS endless
           FROM oasis_games WHERE id = ANY($1::text[]) ORDER BY id FOR UPDATE;`,
          [ids]
        );
        const lockedOffer = await client.query('SELECT * FROM oasis_trade_offers WHERE id = $1 FOR UPDATE;', [offerId]);
        const offer = lockedOffer.rows[0];
        if (!offer || offer.recipient_game_id !== gameId) throw notFound();
        if (offer.status !== 'pending') throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
        const sender = games.rows.find(g => g.id === offer.sender_game_id);
        const recipient = games.rows.find(g => g.id === offer.recipient_game_id);
        if (!sender || !recipient || recipient.owner !== req.user.username) throw notFound();
        if (engine.statusForSeason(sender.status, sender.season, sender.endless) !== 'active' ||
            engine.statusForSeason(recipient.status, recipient.season, recipient.endless) !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Both oases must still be active to complete this trade.');
        }
        if (recipient[offer.resource] < offer.amount) {
          throw new engine.GameError('INSUFFICIENT_STOCK', 'The seller no longer has enough of this resource.');
        }
        const usernames = [sender.owner, recipient.owner].sort();
        const walletResult = await client.query(
          'SELECT username, balance, starter_locked FROM xp_wallets WHERE username = ANY($1::text[]) ORDER BY username FOR UPDATE;',
          [usernames]
        );
        const wallets = new Map(walletResult.rows.map(wallet => [wallet.username, {
          balance: Number(wallet.balance),
          starterLocked: Number(wallet.starter_locked)
        }]));
        const senderWallet = wallets.get(sender.owner);
        const recipientWallet = wallets.get(recipient.owner);
        if (!senderWallet || !recipientWallet) throw new Error('XP wallet missing while accepting an Oasis offer.');
        const available = Math.max(0, senderWallet.balance - senderWallet.starterLocked);
        if (available < Number(offer.xp)) {
          throw new engine.GameError('INSUFFICIENT_XP', 'The buyer no longer has enough unlocked XP for this offer.');
        }
        const dayStart = new Date();
        dayStart.setUTCHours(0, 0, 0, 0);
        const sentToday = await client.query(
          `SELECT COALESCE(-SUM(delta), 0)::int AS sent
           FROM xp_ledger
           WHERE username = $1 AND kind = 'oasis_trade_out' AND created_at >= $2;`,
          [sender.owner, dayStart.getTime()]
        );
        if (Number(sentToday.rows[0].sent) + Number(offer.xp) > XP_DAILY_TRANSFER_LIMIT) {
          throw new engine.GameError('TRADE_XP_LIMIT', 'Accepting this trade would pass the daily limit of ' + XP_DAILY_TRANSFER_LIMIT + ' XP sent.');
        }
        if (recipientWallet.balance + Number(offer.xp) > XP_BALANCE_LIMIT) {
          throw new engine.GameError('XP_BALANCE_LIMIT', 'The seller’s XP wallet is full, so this offer cannot be accepted.');
        }
        // resourceColumn comes from a fixed allow-list, never from the database row.
        const resourceColumn = offer.resource === 'food' ? 'food' : 'water';
        const timestamp = Date.now();
        const offerXp = Number(offer.xp);
        const senderEvent = 'Received ' + offer.amount + ' ' + resourceColumn + ' from ' + recipient.name + ' for ' + offerXp + ' XP.';
        const recipientEvent = 'Sold ' + offer.amount + ' ' + resourceColumn + ' to ' + sender.name + ' for ' + offerXp + ' XP.';
        await client.query(
          `UPDATE oasis_games
           SET ${resourceColumn} = CASE WHEN id = $1 THEN ${resourceColumn} + $3::int ELSE ${resourceColumn} - $3::int END,
               updated_at = $4
           WHERE id IN ($1, $2);`,
          [sender.id, recipient.id, offer.amount, timestamp]
        );
        const txId = randomUUID();
        await client.query(
          'UPDATE xp_wallets SET balance = balance + $2, updated_at = $3 WHERE username = $1;',
          [sender.owner, -offerXp, timestamp]
        );
        await client.query(
          'UPDATE xp_wallets SET balance = balance + $2, updated_at = $3 WHERE username = $1;',
          [recipient.owner, offerXp, timestamp]
        );
        await client.query(
          `INSERT INTO xp_ledger (username, delta, kind, counterparty, note, tx_id, created_at)
           VALUES ($1, $2, 'oasis_trade_out', $3, $4, $5, $6),
                  ($3, $7, 'oasis_trade_in', $1, $4, $5, $6);`,
          [sender.owner, -offerXp, recipient.owner, 'Oasis trade: ' + offer.amount + ' ' + resourceColumn, txId, timestamp, offerXp]
        );
        await client.query(
          `INSERT INTO oasis_events (game_id, season, kind, message)
           VALUES ($1, $2, 'trade', $3), ($4, $5, 'trade', $6);`,
          [sender.id, sender.season, senderEvent, recipient.id, recipient.season, recipientEvent]
        );
        await client.query(
          `UPDATE oasis_trade_offers SET status = 'accepted', responded_at = $2 WHERE id = $1;`,
          [offerId, timestamp]
        );
        return {
          status: 'accepted',
          balances: {
            food: resourceColumn === 'food' ? recipient.food - offer.amount : recipient.food,
            water: resourceColumn === 'water' ? recipient.water - offer.amount : recipient.water,
            xp: recipientWallet.balance + offerXp
          },
          event: { season: recipient.season, kind: 'trade', message: recipientEvent }
        };
      });
      res.json(response);
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/offers/:id/cancel', authenticateToken, jsonBody, async (req, res) => {
    try {
      const offerId = String(req.params.id || '');
      const body = req.body || {};
      const gameId = String(body.gameId || '');
      if (!ID_RE.test(offerId) || !ID_RE.test(gameId)) {
        throw new engine.GameError('INVALID_OFFER', 'Choose a valid offer to cancel.');
      }
      const cancelled = await withTransaction(db, async (client) => {
        const updated = await client.query(
          `UPDATE oasis_trade_offers o
           SET status = 'cancelled', responded_at = $4
           FROM oasis_games g
           WHERE o.id = $1 AND o.sender_game_id = $2
             AND g.id = o.sender_game_id AND g.owner = $3
             AND o.status = 'pending'
           RETURNING o.id;`,
          [offerId, gameId, req.user.username, Date.now()]
        );
        if (updated.rows[0]) return true;
        const check = await client.query(
          `SELECT o.status
           FROM oasis_trade_offers o
           JOIN oasis_games g ON g.id = o.sender_game_id
           WHERE o.id = $1 AND o.sender_game_id = $2 AND g.owner = $3;`,
          [offerId, gameId, req.user.username]
        );
        if (!check.rows[0]) throw notFound();
        throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
      });
      res.json({ cancelled });
    } catch (err) {
      handleError(res, err, log);
    }
  });
}
 " +
    "THEN (extra->>'v')::int ELSE 0 END >= 2 ORDER BY owner;"
  );
  for (const row of legacyOwners.rows) await ensureXpAccount(row.owner);

  await withTransaction(db, async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1));', [OASIS_CURRENCY_MIGRATION]);
    const done = await client.query('SELECT 1 FROM app_migrations WHERE name = $1;', [OASIS_CURRENCY_MIGRATION]);
    if (done.rowCount) return;

    const balances = await client.query(
      "SELECT owner, SUM(GREATEST(legacy_coins, 0))::bigint AS amount " +
      "FROM oasis_games WHERE legacy_coins > 0 " +
      "AND CASE WHEN COALESCE(extra->>'v', '') ~ '^[0-9]+
  app.get(BASE + '/games', authenticateToken, async (req, res) => {
    try {
      const r = await db.query(
        `SELECT id, name, season, first_board AS "isPrimary", was_primary AS "wasPrimary",
                archived_at IS NOT NULL AS archived,
                CASE
                  WHEN status = 'active' AND season > $2
                    AND COALESCE((extra->'stats'->>'endless')::boolean, false) = false
                  THEN 'won'
                  ELSE status
                END AS status
         FROM oasis_games WHERE owner = $1 ORDER BY first_board DESC, updated_at DESC LIMIT 50;`,
        [req.user.username, engine.VICTORY_SEASON]
      );
      res.json({ games: r.rows });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/games', authenticateToken, jsonBody, async (req, res) => {
    try {
      const owner = req.user.username;
      const body = req.body || {};
      const name = String(body.name || '').replace(/[<>]/g, '').trim().slice(0, 40) || 'Unnamed oasis';
      await ensureXpAccount(owner);
      const regionId = Object.prototype.hasOwnProperty.call(STATIC_CATALOG.regions, body.region) ? body.region : 'springs';
      let state;
      let startEvent;
      await withTransaction(db, async (client) => {
        const wallet = await lockXpWallet(client, owner);
        // The wallet row serializes concurrent creations from this owner, so this check and the
        // insert below are effectively atomic: two simultaneous creations cannot both claim primary.
        const count = await client.query('SELECT COUNT(*)::int AS n FROM oasis_games WHERE owner = $1;', [owner]);
        if (count.rows[0].n >= MAX_GAMES_PER_USER) {
          throw new engine.GameError('GAME_LIMIT', 'You can keep up to ' + MAX_GAMES_PER_USER + ' oases. Delete one first.');
        }
        // The primary slot is open only when no current board holds it. The very first oasis an
        // owner ever makes claims it; after that, a slot opens again only once its holder is
        // archived (see the /archive action). A board that starts as practice never becomes
        // primary later by any other path (not by winning, not by the primary's being deleted).
        const primaryHeld = await client.query('SELECT 1 FROM oasis_games WHERE owner = $1 AND first_board LIMIT 1;', [owner]);
        const claimsPrimary = !primaryHeld.rows[0];
        // New regions open once a board that was (or is) your primary has won once, even if it
        // was later archived or carried on as endless.
        if (STATIC_CATALOG.regions[regionId].unlock) {
          const won = await client.query(
            `SELECT 1 FROM oasis_games WHERE owner = $1 AND was_primary AND (extra->'stats'->>'wonOnce') = 'true' LIMIT 1;`,
            [owner]
          );
          if (!won.rows[0]) {
            throw new engine.GameError('REGION_LOCKED', 'Win a game to open this region.');
          }
        }
        // A board that was (or is) your primary and has won can send one skill ahead to a
        // daughter oasis, once. Practice boards never qualify, even if they happened to win.
        let legacySkill = null;
        if (body.legacyFrom) {
          if (!ID_RE.test(String(body.legacyFrom))) throw new engine.GameError('BAD_LEGACY', 'Choose one of your primary oases that has won.');
          const source = await loadState(client, String(body.legacyFrom), owner, true, false);
          const eligible = source && source.wasPrimary && source.stats.wonOnce;
          if (!eligible) throw new engine.GameError('BAD_LEGACY', 'Only a primary oasis that has won can pass on a legacy.');
          if (source.stats.legacyClaimed) throw new engine.GameError('BAD_LEGACY', 'That oasis has already passed on its legacy.');
          const skill = String(body.legacySkill || '');
          if (source.skills.indexOf(skill) === -1 || !Object.prototype.hasOwnProperty.call(STATIC_CATALOG.skills, skill)) {
            throw new engine.GameError('BAD_LEGACY', 'Choose a skill that oasis had learned.');
          }
          legacySkill = skill;
          await client.query(
            `UPDATE oasis_games
             SET extra = extra || jsonb_build_object('stats', COALESCE(extra->'stats', '{}'::jsonb) || jsonb_build_object('legacyClaimed', true))
             WHERE id = $1;`,
            [source.id]
          );
        }
        state = engine.createGame(name, randomInt(1, 2147483647), { region: regionId, legacySkill });
        if (state.xp > 0) {
          const bonus = Math.min(Number(state.xp), Math.max(0, XP_BALANCE_LIMIT - wallet.balance));
          if (bonus > 0) {
            await changeXp(client, owner, wallet, bonus, 'oasis_reward', 'Inherited Oasis skill bonus', Date.now());
          }
        }
        state.id = randomUUID();
        state.firstBoard = claimsPrimary;
        state.wasPrimary = claimsPrimary;
        startEvent = {
          season: 1,
          kind: 'start',
          message: (claimsPrimary
            ? 'The spring still runs in the '
            : 'This is a practice oasis, offline and just for you, in the ') +
            STATIC_CATALOG.regions[regionId].name.toLowerCase() +
            '. Season 1 is calm. Survive ' + engine.VICTORY_SEASON + ' seasons and grow to at least ' +
            engine.WIN_POPULATION + ' people.' + (legacySkill ? ' Your ancestors\u2019 skill, ' +
            STATIC_CATALOG.skills[legacySkill].name + ', comes with you.' : '') +
            (claimsPrimary ? '' : ' A practice oasis never becomes your primary board and stays off the community directory, aid, the leaderboard, and the wonder.')
        };
        await client.query(
          `INSERT INTO oasis_games (id, owner, name, seed, season, width, height, food, water, materials,
             goods, morale, population, skill_points, forecast, last_disaster, status, first_board, was_primary,
             score, extra, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22);`,
          [state.id, owner, state.name, state.seed, state.season, state.width, state.height, state.food,
            state.water, state.materials, state.goods, state.morale, state.population,
            state.skillPoints, null, null, state.status, claimsPrimary, claimsPrimary,
            engine.scoreOf(state), JSON.stringify(extraOf(state)), Date.now()]
        );
        await saveTiles(client, state.id, state.tiles);
        if (legacySkill) {
          await client.query('INSERT INTO oasis_skills (game_id, skill_id) VALUES ($1, $2);', [state.id, legacySkill]);
        }
        await client.query(
          'INSERT INTO oasis_events (game_id, season, kind, message) VALUES ($1, $2, $3, $4);',
          [state.id, startEvent.season, startEvent.kind, startEvent.message]
        );
        if (claimsPrimary) {
          await client.query(
            'INSERT INTO oasis_trade_listings (game_id, created_at) VALUES ($1, $2) ON CONFLICT (game_id) DO NOTHING;',
            [state.id, Date.now()]
          );
        }
      });
      res.status(201).json(buildViewPayload(state, [startEvent], !!state.firstBoard, await walletInfo(db, owner)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.get(BASE + '/games/:id', authenticateToken, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      await ensureXpAccount(req.user.username);
      const state = await loadState(db, req.params.id, req.user.username, false, true);
      if (!state) throw notFound();
      res.json(await viewOf(db, state, state._listed, await walletInfo(db, req.user.username)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/games/:id/actions', authenticateToken, jsonBody, async (req, res) => {
    try {
      const data = await performOasisAction({
        db,
        ensureXpAccount,
        owner: req.user.username,
        gameId: req.params.id,
        body: req.body || {},
        compact: req.query.compact === '1'
      });
      res.json(data);
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.delete(BASE + '/games/:id', authenticateToken, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      const owner = req.user.username;
      await ensureXpAccount(owner);
      await withTransaction(db, async (client) => {
        await lockXpWallet(client, owner);
        const current = await client.query(
          `SELECT first_board, status, season, COALESCE((extra->'stats'->>'endless')::boolean, false) AS endless
           FROM oasis_games WHERE id = $1 AND owner = $2 FOR UPDATE;`,
          [req.params.id, owner]
        );
        if (!current.rows[0]) throw notFound();
        // The primary slot is released only by finishing the board (then archiving it), never by
        // dropping it mid-run. Deleting a running primary would silently discard its legacy.
        const row = current.rows[0];
        if (row.first_board && engine.statusForSeason(row.status, row.season, row.endless) === 'active') {
          throw new engine.GameError('PRIMARY_IN_PLAY', 'Your primary oasis is still in play. Finish it, then archive it, before deleting.');
        }
        // Deleting a board never promotes another one to primary: only a game created after
        // the primary is explicitly archived can claim that slot (see POST /games and /archive).
        // If the deleted board held the slot, the slot is simply empty until that happens.
        await client.query('DELETE FROM oasis_games WHERE id = $1 AND owner = $2;', [req.params.id, owner]);
      });
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Combined trade board endpoint: returns listed games and offers in 1 HTTP call.
  app.get(BASE + '/online/board', authenticateToken, async (req, res) => {
    try {
      const gameId = String(req.query.gameId || '');
      if (!ID_RE.test(gameId)) throw notFound();
      const r = await db.query(
        `SELECT g.id,
           COALESCE(
             (SELECT json_agg(row_to_json(lg)) FROM (
               SELECT g2.id, g2.name, g2.season, g2.owner
               FROM oasis_trade_listings l
               JOIN oasis_games g2 ON g2.id = l.game_id
               WHERE g2.owner <> $2 AND g2.status = 'active' AND g2.season <= ${engine.VICTORY_SEASON}
               ORDER BY l.created_at DESC
               LIMIT 100
             ) lg),
             '[]'::json
           ) AS games_json,
           COALESCE(
             (SELECT json_agg(row_to_json(o_row)) FROM (
               SELECT o.id, o.sender_game_id, sg.name AS sender_name,
                      o.recipient_game_id, rg.name AS recipient_name,
                      o.resource, o.amount, o.xp, o.status, o.created_at
               FROM oasis_trade_offers o
               JOIN oasis_games sg ON sg.id = o.sender_game_id
               JOIN oasis_games rg ON rg.id = o.recipient_game_id
               WHERE (o.sender_game_id = g.id OR o.recipient_game_id = g.id)
                 AND o.currency = 'xp'
               ORDER BY o.created_at DESC
               LIMIT 50
             ) o_row),
             '[]'::json
           ) AS offers_json
         FROM oasis_games g
         WHERE g.id = $1 AND g.owner = $2;`,
        [gameId, req.user.username]
      );
      if (!r.rows[0]) throw notFound();
      res.json({
        games: Array.isArray(r.rows[0].games_json) ? r.rows[0].games_json : [],
        offers: Array.isArray(r.rows[0].offers_json) ? r.rows[0].offers_json : []
      });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Best scores across the site. Resilience counts, not wealth.
  app.get(BASE + '/leaderboard', authenticateToken, async (req, res) => {
    try {
      const r = await db.query(
        `SELECT g.name, g.owner, g.score, g.season,
                CASE
                  WHEN g.status = 'active' AND g.season > $1
                    AND COALESCE((g.extra->'stats'->>'endless')::boolean, false) = false
                  THEN 'won'
                  ELSE g.status
                END AS status,
                g.extra->>'region' AS region
         FROM oasis_games g
         -- Practice oases are offline: they never appear on the public leaderboard, even if
         -- they happened to win or score well. Only a board that was (or is) a primary counts.
         WHERE g.score > 0 AND g.was_primary
         ORDER BY g.score DESC, g.id
         LIMIT ${LEADERBOARD_LIMIT};`,
        [engine.VICTORY_SEASON]
      );
      res.json({ me: req.user.username, entries: r.rows });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Neighbors can send food, water, or materials to another player's open oasis.
  app.post(BASE + '/games/:id/aid', authenticateToken, jsonBody, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      const owner = req.user.username;
      const body = req.body || {};
      const toId = String(body.toGameId || '');
      if (!ID_RE.test(toId)) throw new engine.GameError('BAD_TARGET', 'Choose an oasis to help.');
      if (toId === req.params.id) throw new engine.GameError('BAD_TARGET', 'Choose a neighbor, not your own oasis.');
      const resource = String(body.resource);
      if (['food', 'water', 'materials'].indexOf(resource) === -1) {
        throw new engine.GameError('BAD_RESOURCE', 'You can send food, water, or materials.');
      }
      const amount = Math.floor(Number(body.amount));
      if (!(amount >= 1 && amount <= AID_UNIT_LIMIT)) {
        throw new engine.GameError('BAD_AMOUNT', 'Send between 1 and ' + AID_UNIT_LIMIT + ' units at a time.');
      }
      const sender = await withTransaction(db, async (client) => {
        // Lock both oases in a fixed order so two neighbors helping each other cannot deadlock.
        const locked = await client.query(
          'SELECT id FROM oasis_games WHERE id = ANY($1::text[]) ORDER BY id FOR UPDATE;',
          [[req.params.id, toId]]
        );
        if (locked.rows.length !== 2) throw notFound();
        const from = await loadState(client, req.params.id, owner, false, false);
        if (!from) throw notFound();
        if (!from.firstBoard) {
          throw new engine.GameError('NOT_PRIMARY', 'Practice oases are offline and cannot send aid. Use your primary oasis.');
        }
        const to = await loadState(client, toId, null, false, true);
        if (!to || !to._listed || !to.firstBoard) throw new engine.GameError('NOT_OPEN', 'That oasis is not open for trade.');
        if (to.owner === owner) throw new engine.GameError('BAD_TARGET', 'Choose another player\u2019s oasis.');
        if (from.status !== 'active' || to.status !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Aid can only travel between oases that are still standing.');
        }
        const sentToday = await client.query(
          'SELECT COALESCE(SUM(amount), 0)::int AS sent FROM oasis_aid WHERE from_owner = $1 AND created_at >= $2;',
          [owner, utcDayStart()]
        );
        if (Number(sentToday.rows[0].sent) + amount > AID_DAILY_UNIT_LIMIT) {
          throw new engine.GameError('AID_LIMIT', 'You can send up to ' + AID_DAILY_UNIT_LIMIT + ' units of aid a day.');
        }
        if (from[resource] < amount) {
          throw new engine.GameError('INSUFFICIENT_STOCK', 'You only have ' + from[resource] + ' ' + resource + '.');
        }
        const room = engine.storageCaps(to)[resource] - to[resource];
        const given = Math.min(amount, room);
        if (given < 1) throw new engine.GameError('RECIPIENT_FULL', 'That oasis has no room for more ' + resource + '.');
        from[resource] -= given;
        to[resource] += given;
        from.stats.aids = (from.stats.aids || 0) + 1;
        from.morale = Math.min(100, from.morale + 2);
        to.morale = Math.min(100, to.morale + 2);
        await saveResult(client, {
          state: from, changedTiles: [], newSkills: [], tradeLog: [],
          events: [{ season: from.season, kind: 'aid', message: 'Sent ' + given + ' ' + resource + ' to ' + to.name + '. Goodwill lifted morale.' }]
        });
        await saveResult(client, {
          state: to, changedTiles: [], newSkills: [], tradeLog: [],
          events: [{ season: to.season, kind: 'aid', message: 'A neighbor, ' + from.name + ', sent ' + given + ' ' + resource + '. Morale lifted.' }]
        });
        await client.query(
          'INSERT INTO oasis_aid (from_game_id, to_game_id, from_owner, resource, amount, created_at) VALUES ($1, $2, $3, $4, $5, $6);',
          [from.id, to.id, owner, resource, given, Date.now()]
        );
        return from;
      });
      res.json(await viewOf(db, sender, undefined, await walletInfo(db, owner)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // The community wonder: everyone's materials and goods build it together.
  app.get(BASE + '/wonder', authenticateToken, async (req, res) => {
    try {
      const owner = req.user.username;
      const rows = await db.query(
        `SELECT w.id, w.name, w.goal, w.progress, w.completed_at,
                COALESCE((SELECT SUM(c.points) FROM oasis_wonder_contrib c WHERE c.wonder_id = w.id AND c.owner = $1), 0)::int AS mine,
                (SELECT COUNT(DISTINCT c.owner) FROM oasis_wonder_contrib c WHERE c.wonder_id = w.id)::int AS builders
         FROM oasis_wonders w ORDER BY w.id;`,
        [owner]
      );
      const today = await db.query(
        'SELECT COALESCE(SUM(points), 0)::int AS p FROM oasis_wonder_contrib WHERE owner = $1 AND created_at >= $2;',
        [owner, utcDayStart()]
      );
      res.json({
        wonders: rows.rows.filter(row => WONDERS[row.id]).map(row => ({
          id: row.id,
          name: row.name,
          desc: WONDERS[row.id].desc,
          perkDesc: WONDERS[row.id].perkDesc,
          minShare: WONDERS[row.id].minShare,
          goal: row.goal,
          progress: row.progress,
          completed: row.completed_at !== null,
          mine: row.mine,
          builders: row.builders
        })),
        todayPoints: Number(today.rows[0].p),
        dailyLimit: WONDER_DAILY_POINT_LIMIT,
        pointValues: WONDER_POINTS
      });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/games/:id/wonder', authenticateToken, jsonBody, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      const owner = req.user.username;
      const body = req.body || {};
      const wonderId = String(body.wonder || 'great_cistern');
      const resource = String(body.resource);
      const unitPoints = Object.prototype.hasOwnProperty.call(WONDER_POINTS, resource) ? WONDER_POINTS[resource] : 0;
      if (!Object.prototype.hasOwnProperty.call(WONDERS, wonderId)) throw new engine.GameError('BAD_WONDER', 'That wonder does not exist.');
      if (!unitPoints) throw new engine.GameError('BAD_RESOURCE', 'The wonder is built from materials and goods.');
      const amount = Math.floor(Number(body.amount));
      if (!(amount >= 1 && amount <= 20)) throw new engine.GameError('BAD_AMOUNT', 'Contribute between 1 and 20 units at a time.');
      const state = await withTransaction(db, async (client) => {
        const game = await loadState(client, req.params.id, owner, true, false);
        if (!game) throw notFound();
        if (!game.firstBoard) {
          throw new engine.GameError('NOT_PRIMARY', 'Practice oases are offline and cannot give to the community wonder. Use your primary oasis.');
        }
        if (game.status !== 'active') throw new engine.GameError('GAME_OVER', 'Only a standing oasis can contribute.');
        const wonder = await client.query('SELECT id, goal, progress, completed_at FROM oasis_wonders WHERE id = $1 FOR UPDATE;', [wonderId]);
        const row = wonder.rows[0];
        if (!row) throw new engine.GameError('BAD_WONDER', 'That wonder does not exist.');
        if (row.completed_at !== null) throw new engine.GameError('WONDER_DONE', 'This wonder is already complete.');
        const today = await client.query(
          'SELECT COALESCE(SUM(points), 0)::int AS p FROM oasis_wonder_contrib WHERE owner = $1 AND created_at >= $2;',
          [owner, utcDayStart()]
        );
        const remaining = WONDER_DAILY_POINT_LIMIT - Number(today.rows[0].p);
        const byLimit = Math.floor(remaining / unitPoints);
        const byGoal = Math.ceil((row.goal - row.progress) / unitPoints);
        const units = Math.min(amount, byLimit, byGoal, game[resource]);
        if (units < 1) {
          throw new engine.GameError(byLimit < 1 ? 'WONDER_LIMIT' : 'INSUFFICIENT_STOCK',
            byLimit < 1 ? 'You have given all you can to the wonder today.' : 'You only have ' + game[resource] + ' ' + resource + '.');
        }
        const points = units * unitPoints;
        const finished = row.progress + points >= row.goal;
        const now = Date.now();
        game[resource] -= units;
        game.stats.wonderPoints = (game.stats.wonderPoints || 0) + points;
        await client.query(
          'UPDATE oasis_wonders SET progress = LEAST(goal, progress + $2), completed_at = CASE WHEN progress + $2 >= goal THEN $3 ELSE completed_at END WHERE id = $1;',
          [wonderId, points, now]
        );
        await client.query(
          'INSERT INTO oasis_wonder_contrib (wonder_id, owner, points, created_at) VALUES ($1, $2, $3, $4);',
          [wonderId, owner, points, now]
        );
        await saveResult(client, {
          state: game, changedTiles: [], newSkills: [], tradeLog: [],
          events: [{
            season: game.season, kind: 'wonder',
            message: 'Gave ' + units + ' ' + resource + ' (' + points + ' points) to ' + WONDERS[wonderId].name + '.' +
              (finished ? ' The wonder is complete!' : '')
          }]
        });
        return game;
      });
      res.json(await viewOf(db, state, undefined, await walletInfo(db, owner)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.get(BASE + '/online/games', authenticateToken, async (req, res) => {
    try {
      const viewer = req.user && req.user.username ? req.user.username : null;
      const result = await db.query(
        `SELECT g.id, g.name, g.season, g.owner
         FROM oasis_trade_listings l
         JOIN oasis_games g ON g.id = l.game_id
         WHERE ($1::text IS NULL OR g.owner <> $1::text)
           AND (g.status IN ('active', 'won') OR g.first_board)
         ORDER BY l.created_at DESC
         LIMIT 100;`,
        [viewer]
      );
      res.json({ games: result.rows });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Read-only visit to an oasis whose owner has opened it in the directory.
  app.get(BASE + '/online/games/:id', authenticateToken, async (req, res) => {
    try {
      const gameId = String(req.params.id || '');
      if (!ID_RE.test(gameId)) throw notFound();
      const viewer = req.user && req.user.username ? req.user.username : null;
      const listed = await db.query(
        `SELECT g.owner
         FROM oasis_trade_listings l
         JOIN oasis_games g ON g.id = l.game_id
         WHERE g.id = $1 AND (g.status IN ('active', 'won') OR g.first_board)
           AND ($2::text IS NULL OR g.owner <> $2::text)
         LIMIT 1;`,
        [gameId, viewer]
      );
      if (!listed.rows[0]) throw notFound();
      const state = await loadState(db, gameId, listed.rows[0].owner, false, false);
      if (!state) throw notFound();
      res.json({ game: gameSummaryOf(state), owner: listed.rows[0].owner, tiles: state.tiles, catalog: STATIC_CATALOG });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.get(BASE + '/online/offers', authenticateToken, async (req, res) => {
    try {
      const gameId = String(req.query.gameId || '');
      if (!ID_RE.test(gameId)) throw notFound();
      const offers = await fetchOffersForGame(db, gameId, req.user.username);
      if (offers === null) throw notFound();
      res.json({ offers });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/listings', authenticateToken, jsonBody, async (req, res) => {
    try {
      const body = req.body || {};
      const gameId = String(body.gameId || '');
      if (!ID_RE.test(gameId) || typeof body.open !== 'boolean') {
        throw new engine.GameError('INVALID_LISTING', 'Choose an oasis and whether to open or close its trade listing.');
      }
      const listed = await withTransaction(db, async (client) => {
        const result = await client.query(
          `SELECT status, season, first_board, COALESCE((extra->'stats'->>'endless')::boolean, false) AS endless
           FROM oasis_games WHERE id = $1 AND owner = $2 FOR UPDATE;`,
          [gameId, req.user.username]
        );
        if (!result.rows[0]) throw notFound();
        if (result.rows[0].first_board && !body.open) {
          throw new engine.GameError('FIRST_BOARD_PUBLIC', 'Your primary oasis is always public.');
        }
        if (body.open && !result.rows[0].first_board) {
          throw new engine.GameError('NOT_PRIMARY', 'Practice oases are offline and cannot be listed for trade. Only your primary oasis can be.');
        }
        if (body.open && engine.statusForSeason(result.rows[0].status, result.rows[0].season, result.rows[0].endless) !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Only active oases can be opened for trade.');
        }
        if (body.open) {
          await client.query(
            'INSERT INTO oasis_trade_listings (game_id, created_at) VALUES ($1, $2) ON CONFLICT (game_id) DO UPDATE SET created_at = EXCLUDED.created_at;',
            [gameId, Date.now()]
          );
        } else {
          await client.query('DELETE FROM oasis_trade_listings WHERE game_id = $1;', [gameId]);
        }
        return body.open;
      });
      res.json({ listed });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/offers', authenticateToken, jsonBody, async (req, res) => {
    try {
      const body = req.body || {};
      const senderGameId = String(body.gameId || '');
      const recipientGameId = String(body.recipientGameId || '');
      const amount = body.amount;
      const xp = body.xp;
      if (!ID_RE.test(senderGameId) || !ID_RE.test(recipientGameId) || senderGameId === recipientGameId ||
          !['food', 'water'].includes(body.resource) || !Number.isSafeInteger(amount) ||
          amount < 1 || amount > OFFER_AMOUNT_LIMIT || !Number.isSafeInteger(xp) ||
          xp < 1 || xp > OFFER_XP_LIMIT) {
        throw new engine.GameError('INVALID_OFFER', 'Choose an active trade, a resource amount from 1 to 20, and an offer of 1 to 20 XP.');
      }
      await ensureXpAccount(req.user.username);
      const offer = await withTransaction(db, async (client) => {
        const ids = [senderGameId, recipientGameId].sort();
        const games = await client.query(
          `SELECT g.id, g.owner, g.name, g.status, g.season, g.food, g.water,
                  COALESCE((g.extra->'stats'->>'endless')::boolean, false) AS endless,
                  EXISTS (SELECT 1 FROM oasis_trade_listings l WHERE l.game_id = g.id) AS is_listed
           FROM oasis_games g
           WHERE g.id = ANY($1::text[])
           ORDER BY g.id
           FOR UPDATE OF g;`,
          [ids]
        );
        const sender = games.rows.find(g => g.id === senderGameId);
        const recipient = games.rows.find(g => g.id === recipientGameId);
        if (!sender || sender.owner !== req.user.username || !recipient) throw notFound();
        if (engine.statusForSeason(sender.status, sender.season, sender.endless) !== 'active' ||
            engine.statusForSeason(recipient.status, recipient.season, recipient.endless) !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Both oases must be active to trade.');
        }
        if (!recipient.is_listed) throw new engine.GameError('NOT_LISTED', 'That oasis is not currently open for trade.');
        if (recipient[body.resource] < amount) throw new engine.GameError('INSUFFICIENT_STOCK', 'That oasis does not currently have enough of this resource.');
        const wallet = await lockXpWallet(client, req.user.username);
        const available = Math.max(0, wallet.balance - wallet.starterLocked);
        if (available < xp) {
          throw new engine.GameError('INSUFFICIENT_XP', 'Only ' + available + ' unlocked XP is available for online trades.');
        }
        const dayStart = new Date();
        dayStart.setUTCHours(0, 0, 0, 0);
        const sentToday = await client.query(
          `SELECT COALESCE(-SUM(delta), 0)::int AS sent
           FROM xp_ledger
           WHERE username = $1 AND kind = 'oasis_trade_out' AND created_at >= $2;`,
          [req.user.username, dayStart.getTime()]
        );
        if (Number(sentToday.rows[0].sent) + xp > XP_DAILY_TRANSFER_LIMIT) {
          throw new engine.GameError('TRADE_XP_LIMIT', 'Online trades are limited to ' + XP_DAILY_TRANSFER_LIMIT + ' XP sent per day.');
        }
        const createdAt = Date.now();
        const result = await client.query(
          `INSERT INTO oasis_trade_offers
             (id, sender_game_id, recipient_game_id, resource, amount, xp, currency, status, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'xp', 'pending', $7)
           RETURNING id, sender_game_id, recipient_game_id, resource, amount, xp, status, created_at;`,
          [randomUUID(), senderGameId, recipientGameId, body.resource, amount, xp, createdAt]
        );
        return Object.assign({}, result.rows[0], {
          sender_name: sender.name,
          recipient_name: recipient.name
        });
      });
      res.status(201).json({ offer });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/offers/:id/respond', authenticateToken, jsonBody, async (req, res) => {
    try {
      const offerId = String(req.params.id || '');
      const body = req.body || {};
      const gameId = String(body.gameId || '');
      if (!ID_RE.test(offerId) || !ID_RE.test(gameId) || !['accept', 'decline'].includes(body.action)) {
        throw new engine.GameError('INVALID_RESPONSE', 'Choose a valid offer response.');
      }
      if (body.action === 'accept') {
        const parties = await db.query(
          `SELECT sg.owner AS sender_owner, rg.owner AS recipient_owner
           FROM oasis_trade_offers o
           JOIN oasis_games sg ON sg.id = o.sender_game_id
           JOIN oasis_games rg ON rg.id = o.recipient_game_id
           WHERE o.id = $1 AND o.recipient_game_id = $2 AND rg.owner = $3
             AND o.currency = 'xp';`,
          [offerId, gameId, req.user.username]
        );
        if (!parties.rows[0]) throw notFound();
        await Promise.all([
          ensureXpAccount(parties.rows[0].sender_owner),
          ensureXpAccount(parties.rows[0].recipient_owner)
        ]);
      }
      const response = await withTransaction(db, async (client) => {
        if (body.action === 'decline') {
          const declined = await client.query(
            `UPDATE oasis_trade_offers o
             SET status = 'declined', responded_at = $4
             FROM oasis_games g
             WHERE o.id = $1 AND o.recipient_game_id = $2
               AND g.id = o.recipient_game_id AND g.owner = $3
               AND o.status = 'pending'
             RETURNING o.id;`,
            [offerId, gameId, req.user.username, Date.now()]
          );
          if (declined.rows[0]) return { status: 'declined' };
          const check = await client.query(
            `SELECT o.status
             FROM oasis_trade_offers o
             JOIN oasis_games g ON g.id = o.recipient_game_id
             WHERE o.id = $1 AND o.recipient_game_id = $2 AND g.owner = $3;`,
            [offerId, gameId, req.user.username]
          );
          if (!check.rows[0]) throw notFound();
          throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
        }

        const initialResult = await client.query('SELECT * FROM oasis_trade_offers WHERE id = $1;', [offerId]);
        const initialOffer = initialResult.rows[0];
        if (!initialOffer || initialOffer.recipient_game_id !== gameId || initialOffer.currency !== 'xp') throw notFound();
        if (initialOffer.status !== 'pending') throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
        const ids = [initialOffer.sender_game_id, initialOffer.recipient_game_id].sort();
        const games = await client.query(
          `SELECT id, owner, name, season, status, food, water,
                  COALESCE((extra->'stats'->>'endless')::boolean, false) AS endless
           FROM oasis_games WHERE id = ANY($1::text[]) ORDER BY id FOR UPDATE;`,
          [ids]
        );
        const lockedOffer = await client.query('SELECT * FROM oasis_trade_offers WHERE id = $1 FOR UPDATE;', [offerId]);
        const offer = lockedOffer.rows[0];
        if (!offer || offer.recipient_game_id !== gameId) throw notFound();
        if (offer.status !== 'pending') throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
        const sender = games.rows.find(g => g.id === offer.sender_game_id);
        const recipient = games.rows.find(g => g.id === offer.recipient_game_id);
        if (!sender || !recipient || recipient.owner !== req.user.username) throw notFound();
        if (engine.statusForSeason(sender.status, sender.season, sender.endless) !== 'active' ||
            engine.statusForSeason(recipient.status, recipient.season, recipient.endless) !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Both oases must still be active to complete this trade.');
        }
        if (recipient[offer.resource] < offer.amount) {
          throw new engine.GameError('INSUFFICIENT_STOCK', 'The seller no longer has enough of this resource.');
        }
        const usernames = [sender.owner, recipient.owner].sort();
        const walletResult = await client.query(
          'SELECT username, balance, starter_locked FROM xp_wallets WHERE username = ANY($1::text[]) ORDER BY username FOR UPDATE;',
          [usernames]
        );
        const wallets = new Map(walletResult.rows.map(wallet => [wallet.username, {
          balance: Number(wallet.balance),
          starterLocked: Number(wallet.starter_locked)
        }]));
        const senderWallet = wallets.get(sender.owner);
        const recipientWallet = wallets.get(recipient.owner);
        if (!senderWallet || !recipientWallet) throw new Error('XP wallet missing while accepting an Oasis offer.');
        const available = Math.max(0, senderWallet.balance - senderWallet.starterLocked);
        if (available < Number(offer.xp)) {
          throw new engine.GameError('INSUFFICIENT_XP', 'The buyer no longer has enough unlocked XP for this offer.');
        }
        const dayStart = new Date();
        dayStart.setUTCHours(0, 0, 0, 0);
        const sentToday = await client.query(
          `SELECT COALESCE(-SUM(delta), 0)::int AS sent
           FROM xp_ledger
           WHERE username = $1 AND kind = 'oasis_trade_out' AND created_at >= $2;`,
          [sender.owner, dayStart.getTime()]
        );
        if (Number(sentToday.rows[0].sent) + Number(offer.xp) > XP_DAILY_TRANSFER_LIMIT) {
          throw new engine.GameError('TRADE_XP_LIMIT', 'Accepting this trade would pass the daily limit of ' + XP_DAILY_TRANSFER_LIMIT + ' XP sent.');
        }
        if (recipientWallet.balance + Number(offer.xp) > XP_BALANCE_LIMIT) {
          throw new engine.GameError('XP_BALANCE_LIMIT', 'The seller’s XP wallet is full, so this offer cannot be accepted.');
        }
        // resourceColumn comes from a fixed allow-list, never from the database row.
        const resourceColumn = offer.resource === 'food' ? 'food' : 'water';
        const timestamp = Date.now();
        const offerXp = Number(offer.xp);
        const senderEvent = 'Received ' + offer.amount + ' ' + resourceColumn + ' from ' + recipient.name + ' for ' + offerXp + ' XP.';
        const recipientEvent = 'Sold ' + offer.amount + ' ' + resourceColumn + ' to ' + sender.name + ' for ' + offerXp + ' XP.';
        await client.query(
          `UPDATE oasis_games
           SET ${resourceColumn} = CASE WHEN id = $1 THEN ${resourceColumn} + $3::int ELSE ${resourceColumn} - $3::int END,
               updated_at = $4
           WHERE id IN ($1, $2);`,
          [sender.id, recipient.id, offer.amount, timestamp]
        );
        const txId = randomUUID();
        await client.query(
          'UPDATE xp_wallets SET balance = balance + $2, updated_at = $3 WHERE username = $1;',
          [sender.owner, -offerXp, timestamp]
        );
        await client.query(
          'UPDATE xp_wallets SET balance = balance + $2, updated_at = $3 WHERE username = $1;',
          [recipient.owner, offerXp, timestamp]
        );
        await client.query(
          `INSERT INTO xp_ledger (username, delta, kind, counterparty, note, tx_id, created_at)
           VALUES ($1, $2, 'oasis_trade_out', $3, $4, $5, $6),
                  ($3, $7, 'oasis_trade_in', $1, $4, $5, $6);`,
          [sender.owner, -offerXp, recipient.owner, 'Oasis trade: ' + offer.amount + ' ' + resourceColumn, txId, timestamp, offerXp]
        );
        await client.query(
          `INSERT INTO oasis_events (game_id, season, kind, message)
           VALUES ($1, $2, 'trade', $3), ($4, $5, 'trade', $6);`,
          [sender.id, sender.season, senderEvent, recipient.id, recipient.season, recipientEvent]
        );
        await client.query(
          `UPDATE oasis_trade_offers SET status = 'accepted', responded_at = $2 WHERE id = $1;`,
          [offerId, timestamp]
        );
        return {
          status: 'accepted',
          balances: {
            food: resourceColumn === 'food' ? recipient.food - offer.amount : recipient.food,
            water: resourceColumn === 'water' ? recipient.water - offer.amount : recipient.water,
            xp: recipientWallet.balance + offerXp
          },
          event: { season: recipient.season, kind: 'trade', message: recipientEvent }
        };
      });
      res.json(response);
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/offers/:id/cancel', authenticateToken, jsonBody, async (req, res) => {
    try {
      const offerId = String(req.params.id || '');
      const body = req.body || {};
      const gameId = String(body.gameId || '');
      if (!ID_RE.test(offerId) || !ID_RE.test(gameId)) {
        throw new engine.GameError('INVALID_OFFER', 'Choose a valid offer to cancel.');
      }
      const cancelled = await withTransaction(db, async (client) => {
        const updated = await client.query(
          `UPDATE oasis_trade_offers o
           SET status = 'cancelled', responded_at = $4
           FROM oasis_games g
           WHERE o.id = $1 AND o.sender_game_id = $2
             AND g.id = o.sender_game_id AND g.owner = $3
             AND o.status = 'pending'
           RETURNING o.id;`,
          [offerId, gameId, req.user.username, Date.now()]
        );
        if (updated.rows[0]) return true;
        const check = await client.query(
          `SELECT o.status
           FROM oasis_trade_offers o
           JOIN oasis_games g ON g.id = o.sender_game_id
           WHERE o.id = $1 AND o.sender_game_id = $2 AND g.owner = $3;`,
          [offerId, gameId, req.user.username]
        );
        if (!check.rows[0]) throw notFound();
        throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
      });
      res.json({ cancelled });
    } catch (err) {
      handleError(res, err, log);
    }
  });
}
 " +
      "THEN (extra->>'v')::int ELSE 0 END >= 2 " +
      "GROUP BY owner ORDER BY owner;"
    );
    const usernames = balances.rows.map(row => row.owner);
    const locked = usernames.length
      ? await client.query(
          'SELECT username, balance FROM xp_wallets WHERE username = ANY($1::text[]) ORDER BY username FOR UPDATE;',
          [usernames]
        )
      : { rows: [] };
    const wallets = new Map(locked.rows.map(row => [row.username, Number(row.balance)]));
    const now = Date.now();

    for (const row of balances.rows) {
      const balance = wallets.get(row.owner);
      if (balance === undefined) throw new Error('XP wallet missing while migrating Oasis currency for ' + row.owner + '.');
      const amount = Math.max(0, Number(row.amount) || 0);
      const credited = Math.min(amount, Math.max(0, XP_BALANCE_LIMIT - balance));
      if (credited > 0) {
        await client.query(
          'UPDATE xp_wallets SET balance = balance + $2, updated_at = $3 WHERE username = $1;',
          [row.owner, credited, now]
        );
        await client.query(
          "INSERT INTO xp_ledger (username, delta, kind, note, created_at) " +
          "VALUES ($1, $2, 'oasis_migration', 'Converted legacy Oasis balance to site XP', $3);",
          [row.owner, credited, now]
        );
      }
      if (credited < amount && log) {
        log('Oasis XP migration reached the wallet balance cap for', row.owner, 'unconverted amount:', amount - credited);
      }
    }

    await client.query(
      "UPDATE oasis_games SET legacy_coins = 0, " +
      "extra = COALESCE(extra, '{}'::jsonb) || jsonb_build_object('v', $1);",
      [STATE_VERSION]
    );
    await client.query("UPDATE oasis_trade_offers SET currency = 'xp' WHERE currency <> 'xp';");
    await client.query('INSERT INTO app_migrations (name) VALUES ($1) ON CONFLICT DO NOTHING;', [OASIS_CURRENCY_MIGRATION]);
  });
}

export function registerOasisRoutes(app, { db, authenticateToken, log, ensureXpAccount }) {
  let currencyMigrationPromise = null;
  app.use(BASE, async (req, res, next) => {
    try {
      if (!currencyMigrationPromise) {
        currencyMigrationPromise = migrateLegacyOasisCurrency(db, ensureXpAccount, log).catch(error => {
          currencyMigrationPromise = null;
          throw error;
        });
      }
      await currencyMigrationPromise;
      next();
    } catch (error) {
      log('Oasis XP migration failed:', error.message);
      res.status(503).json({ error: 'Oasis XP wallet migration is unavailable. Please retry.' });
    }
  });
  app.get(BASE + '/games', authenticateToken, async (req, res) => {
    try {
      const r = await db.query(
        `SELECT id, name, season, first_board AS "isPrimary", was_primary AS "wasPrimary",
                archived_at IS NOT NULL AS archived,
                CASE
                  WHEN status = 'active' AND season > $2
                    AND COALESCE((extra->'stats'->>'endless')::boolean, false) = false
                  THEN 'won'
                  ELSE status
                END AS status
         FROM oasis_games WHERE owner = $1 ORDER BY first_board DESC, updated_at DESC LIMIT 50;`,
        [req.user.username, engine.VICTORY_SEASON]
      );
      res.json({ games: r.rows });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/games', authenticateToken, jsonBody, async (req, res) => {
    try {
      const owner = req.user.username;
      const body = req.body || {};
      const name = String(body.name || '').replace(/[<>]/g, '').trim().slice(0, 40) || 'Unnamed oasis';
      await ensureXpAccount(owner);
      const regionId = Object.prototype.hasOwnProperty.call(STATIC_CATALOG.regions, body.region) ? body.region : 'springs';
      let state;
      let startEvent;
      await withTransaction(db, async (client) => {
        const wallet = await lockXpWallet(client, owner);
        // The wallet row serializes concurrent creations from this owner, so this check and the
        // insert below are effectively atomic: two simultaneous creations cannot both claim primary.
        const count = await client.query('SELECT COUNT(*)::int AS n FROM oasis_games WHERE owner = $1;', [owner]);
        if (count.rows[0].n >= MAX_GAMES_PER_USER) {
          throw new engine.GameError('GAME_LIMIT', 'You can keep up to ' + MAX_GAMES_PER_USER + ' oases. Delete one first.');
        }
        // The primary slot is open only when no current board holds it. The very first oasis an
        // owner ever makes claims it; after that, a slot opens again only once its holder is
        // archived (see the /archive action). A board that starts as practice never becomes
        // primary later by any other path (not by winning, not by the primary's being deleted).
        const primaryHeld = await client.query('SELECT 1 FROM oasis_games WHERE owner = $1 AND first_board LIMIT 1;', [owner]);
        const claimsPrimary = !primaryHeld.rows[0];
        // New regions open once a board that was (or is) your primary has won once, even if it
        // was later archived or carried on as endless.
        if (STATIC_CATALOG.regions[regionId].unlock) {
          const won = await client.query(
            `SELECT 1 FROM oasis_games WHERE owner = $1 AND was_primary AND (extra->'stats'->>'wonOnce') = 'true' LIMIT 1;`,
            [owner]
          );
          if (!won.rows[0]) {
            throw new engine.GameError('REGION_LOCKED', 'Win a game to open this region.');
          }
        }
        // A board that was (or is) your primary and has won can send one skill ahead to a
        // daughter oasis, once. Practice boards never qualify, even if they happened to win.
        let legacySkill = null;
        if (body.legacyFrom) {
          if (!ID_RE.test(String(body.legacyFrom))) throw new engine.GameError('BAD_LEGACY', 'Choose one of your primary oases that has won.');
          const source = await loadState(client, String(body.legacyFrom), owner, true, false);
          const eligible = source && source.wasPrimary && source.stats.wonOnce;
          if (!eligible) throw new engine.GameError('BAD_LEGACY', 'Only a primary oasis that has won can pass on a legacy.');
          if (source.stats.legacyClaimed) throw new engine.GameError('BAD_LEGACY', 'That oasis has already passed on its legacy.');
          const skill = String(body.legacySkill || '');
          if (source.skills.indexOf(skill) === -1 || !Object.prototype.hasOwnProperty.call(STATIC_CATALOG.skills, skill)) {
            throw new engine.GameError('BAD_LEGACY', 'Choose a skill that oasis had learned.');
          }
          legacySkill = skill;
          await client.query(
            `UPDATE oasis_games
             SET extra = extra || jsonb_build_object('stats', COALESCE(extra->'stats', '{}'::jsonb) || jsonb_build_object('legacyClaimed', true))
             WHERE id = $1;`,
            [source.id]
          );
        }
        state = engine.createGame(name, randomInt(1, 2147483647), { region: regionId, legacySkill });
        if (state.xp > 0) {
          const bonus = Math.min(Number(state.xp), Math.max(0, XP_BALANCE_LIMIT - wallet.balance));
          if (bonus > 0) {
            await changeXp(client, owner, wallet, bonus, 'oasis_reward', 'Inherited Oasis skill bonus', Date.now());
          }
        }
        state.id = randomUUID();
        state.firstBoard = claimsPrimary;
        state.wasPrimary = claimsPrimary;
        startEvent = {
          season: 1,
          kind: 'start',
          message: (claimsPrimary
            ? 'The spring still runs in the '
            : 'This is a practice oasis, offline and just for you, in the ') +
            STATIC_CATALOG.regions[regionId].name.toLowerCase() +
            '. Season 1 is calm. Survive ' + engine.VICTORY_SEASON + ' seasons and grow to at least ' +
            engine.WIN_POPULATION + ' people.' + (legacySkill ? ' Your ancestors\u2019 skill, ' +
            STATIC_CATALOG.skills[legacySkill].name + ', comes with you.' : '') +
            (claimsPrimary ? '' : ' A practice oasis never becomes your primary board and stays off the community directory, aid, the leaderboard, and the wonder.')
        };
        await client.query(
          `INSERT INTO oasis_games (id, owner, name, seed, season, width, height, food, water, materials,
             goods, morale, population, skill_points, forecast, last_disaster, status, first_board, was_primary,
             score, extra, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22);`,
          [state.id, owner, state.name, state.seed, state.season, state.width, state.height, state.food,
            state.water, state.materials, state.goods, state.morale, state.population,
            state.skillPoints, null, null, state.status, claimsPrimary, claimsPrimary,
            engine.scoreOf(state), JSON.stringify(extraOf(state)), Date.now()]
        );
        await saveTiles(client, state.id, state.tiles);
        if (legacySkill) {
          await client.query('INSERT INTO oasis_skills (game_id, skill_id) VALUES ($1, $2);', [state.id, legacySkill]);
        }
        await client.query(
          'INSERT INTO oasis_events (game_id, season, kind, message) VALUES ($1, $2, $3, $4);',
          [state.id, startEvent.season, startEvent.kind, startEvent.message]
        );
        if (claimsPrimary) {
          await client.query(
            'INSERT INTO oasis_trade_listings (game_id, created_at) VALUES ($1, $2) ON CONFLICT (game_id) DO NOTHING;',
            [state.id, Date.now()]
          );
        }
      });
      res.status(201).json(buildViewPayload(state, [startEvent], !!state.firstBoard, await walletInfo(db, owner)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.get(BASE + '/games/:id', authenticateToken, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      await ensureXpAccount(req.user.username);
      const state = await loadState(db, req.params.id, req.user.username, false, true);
      if (!state) throw notFound();
      res.json(await viewOf(db, state, state._listed, await walletInfo(db, req.user.username)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/games/:id/actions', authenticateToken, jsonBody, async (req, res) => {
    try {
      const data = await performOasisAction({
        db,
        ensureXpAccount,
        owner: req.user.username,
        gameId: req.params.id,
        body: req.body || {},
        compact: req.query.compact === '1'
      });
      res.json(data);
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.delete(BASE + '/games/:id', authenticateToken, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      const owner = req.user.username;
      await ensureXpAccount(owner);
      await withTransaction(db, async (client) => {
        await lockXpWallet(client, owner);
        const current = await client.query(
          `SELECT first_board, status, season, COALESCE((extra->'stats'->>'endless')::boolean, false) AS endless
           FROM oasis_games WHERE id = $1 AND owner = $2 FOR UPDATE;`,
          [req.params.id, owner]
        );
        if (!current.rows[0]) throw notFound();
        // The primary slot is released only by finishing the board (then archiving it), never by
        // dropping it mid-run. Deleting a running primary would silently discard its legacy.
        const row = current.rows[0];
        if (row.first_board && engine.statusForSeason(row.status, row.season, row.endless) === 'active') {
          throw new engine.GameError('PRIMARY_IN_PLAY', 'Your primary oasis is still in play. Finish it, then archive it, before deleting.');
        }
        // Deleting a board never promotes another one to primary: only a game created after
        // the primary is explicitly archived can claim that slot (see POST /games and /archive).
        // If the deleted board held the slot, the slot is simply empty until that happens.
        await client.query('DELETE FROM oasis_games WHERE id = $1 AND owner = $2;', [req.params.id, owner]);
      });
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Combined trade board endpoint: returns listed games and offers in 1 HTTP call.
  app.get(BASE + '/online/board', authenticateToken, async (req, res) => {
    try {
      const gameId = String(req.query.gameId || '');
      if (!ID_RE.test(gameId)) throw notFound();
      const r = await db.query(
        `SELECT g.id,
           COALESCE(
             (SELECT json_agg(row_to_json(lg)) FROM (
               SELECT g2.id, g2.name, g2.season, g2.owner
               FROM oasis_trade_listings l
               JOIN oasis_games g2 ON g2.id = l.game_id
               WHERE g2.owner <> $2 AND g2.status = 'active' AND g2.season <= ${engine.VICTORY_SEASON}
               ORDER BY l.created_at DESC
               LIMIT 100
             ) lg),
             '[]'::json
           ) AS games_json,
           COALESCE(
             (SELECT json_agg(row_to_json(o_row)) FROM (
               SELECT o.id, o.sender_game_id, sg.name AS sender_name,
                      o.recipient_game_id, rg.name AS recipient_name,
                      o.resource, o.amount, o.xp, o.status, o.created_at
               FROM oasis_trade_offers o
               JOIN oasis_games sg ON sg.id = o.sender_game_id
               JOIN oasis_games rg ON rg.id = o.recipient_game_id
               WHERE (o.sender_game_id = g.id OR o.recipient_game_id = g.id)
                 AND o.currency = 'xp'
               ORDER BY o.created_at DESC
               LIMIT 50
             ) o_row),
             '[]'::json
           ) AS offers_json
         FROM oasis_games g
         WHERE g.id = $1 AND g.owner = $2;`,
        [gameId, req.user.username]
      );
      if (!r.rows[0]) throw notFound();
      res.json({
        games: Array.isArray(r.rows[0].games_json) ? r.rows[0].games_json : [],
        offers: Array.isArray(r.rows[0].offers_json) ? r.rows[0].offers_json : []
      });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Best scores across the site. Resilience counts, not wealth.
  app.get(BASE + '/leaderboard', authenticateToken, async (req, res) => {
    try {
      const r = await db.query(
        `SELECT g.name, g.owner, g.score, g.season,
                CASE
                  WHEN g.status = 'active' AND g.season > $1
                    AND COALESCE((g.extra->'stats'->>'endless')::boolean, false) = false
                  THEN 'won'
                  ELSE g.status
                END AS status,
                g.extra->>'region' AS region
         FROM oasis_games g
         -- Practice oases are offline: they never appear on the public leaderboard, even if
         -- they happened to win or score well. Only a board that was (or is) a primary counts.
         WHERE g.score > 0 AND g.was_primary
         ORDER BY g.score DESC, g.id
         LIMIT ${LEADERBOARD_LIMIT};`,
        [engine.VICTORY_SEASON]
      );
      res.json({ me: req.user.username, entries: r.rows });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Neighbors can send food, water, or materials to another player's open oasis.
  app.post(BASE + '/games/:id/aid', authenticateToken, jsonBody, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      const owner = req.user.username;
      const body = req.body || {};
      const toId = String(body.toGameId || '');
      if (!ID_RE.test(toId)) throw new engine.GameError('BAD_TARGET', 'Choose an oasis to help.');
      if (toId === req.params.id) throw new engine.GameError('BAD_TARGET', 'Choose a neighbor, not your own oasis.');
      const resource = String(body.resource);
      if (['food', 'water', 'materials'].indexOf(resource) === -1) {
        throw new engine.GameError('BAD_RESOURCE', 'You can send food, water, or materials.');
      }
      const amount = Math.floor(Number(body.amount));
      if (!(amount >= 1 && amount <= AID_UNIT_LIMIT)) {
        throw new engine.GameError('BAD_AMOUNT', 'Send between 1 and ' + AID_UNIT_LIMIT + ' units at a time.');
      }
      const sender = await withTransaction(db, async (client) => {
        // Lock both oases in a fixed order so two neighbors helping each other cannot deadlock.
        const locked = await client.query(
          'SELECT id FROM oasis_games WHERE id = ANY($1::text[]) ORDER BY id FOR UPDATE;',
          [[req.params.id, toId]]
        );
        if (locked.rows.length !== 2) throw notFound();
        const from = await loadState(client, req.params.id, owner, false, false);
        if (!from) throw notFound();
        if (!from.firstBoard) {
          throw new engine.GameError('NOT_PRIMARY', 'Practice oases are offline and cannot send aid. Use your primary oasis.');
        }
        const to = await loadState(client, toId, null, false, true);
        if (!to || !to._listed || !to.firstBoard) throw new engine.GameError('NOT_OPEN', 'That oasis is not open for trade.');
        if (to.owner === owner) throw new engine.GameError('BAD_TARGET', 'Choose another player\u2019s oasis.');
        if (from.status !== 'active' || to.status !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Aid can only travel between oases that are still standing.');
        }
        const sentToday = await client.query(
          'SELECT COALESCE(SUM(amount), 0)::int AS sent FROM oasis_aid WHERE from_owner = $1 AND created_at >= $2;',
          [owner, utcDayStart()]
        );
        if (Number(sentToday.rows[0].sent) + amount > AID_DAILY_UNIT_LIMIT) {
          throw new engine.GameError('AID_LIMIT', 'You can send up to ' + AID_DAILY_UNIT_LIMIT + ' units of aid a day.');
        }
        if (from[resource] < amount) {
          throw new engine.GameError('INSUFFICIENT_STOCK', 'You only have ' + from[resource] + ' ' + resource + '.');
        }
        const room = engine.storageCaps(to)[resource] - to[resource];
        const given = Math.min(amount, room);
        if (given < 1) throw new engine.GameError('RECIPIENT_FULL', 'That oasis has no room for more ' + resource + '.');
        from[resource] -= given;
        to[resource] += given;
        from.stats.aids = (from.stats.aids || 0) + 1;
        from.morale = Math.min(100, from.morale + 2);
        to.morale = Math.min(100, to.morale + 2);
        await saveResult(client, {
          state: from, changedTiles: [], newSkills: [], tradeLog: [],
          events: [{ season: from.season, kind: 'aid', message: 'Sent ' + given + ' ' + resource + ' to ' + to.name + '. Goodwill lifted morale.' }]
        });
        await saveResult(client, {
          state: to, changedTiles: [], newSkills: [], tradeLog: [],
          events: [{ season: to.season, kind: 'aid', message: 'A neighbor, ' + from.name + ', sent ' + given + ' ' + resource + '. Morale lifted.' }]
        });
        await client.query(
          'INSERT INTO oasis_aid (from_game_id, to_game_id, from_owner, resource, amount, created_at) VALUES ($1, $2, $3, $4, $5, $6);',
          [from.id, to.id, owner, resource, given, Date.now()]
        );
        return from;
      });
      res.json(await viewOf(db, sender, undefined, await walletInfo(db, owner)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // The community wonder: everyone's materials and goods build it together.
  app.get(BASE + '/wonder', authenticateToken, async (req, res) => {
    try {
      const owner = req.user.username;
      const rows = await db.query(
        `SELECT w.id, w.name, w.goal, w.progress, w.completed_at,
                COALESCE((SELECT SUM(c.points) FROM oasis_wonder_contrib c WHERE c.wonder_id = w.id AND c.owner = $1), 0)::int AS mine,
                (SELECT COUNT(DISTINCT c.owner) FROM oasis_wonder_contrib c WHERE c.wonder_id = w.id)::int AS builders
         FROM oasis_wonders w ORDER BY w.id;`,
        [owner]
      );
      const today = await db.query(
        'SELECT COALESCE(SUM(points), 0)::int AS p FROM oasis_wonder_contrib WHERE owner = $1 AND created_at >= $2;',
        [owner, utcDayStart()]
      );
      res.json({
        wonders: rows.rows.filter(row => WONDERS[row.id]).map(row => ({
          id: row.id,
          name: row.name,
          desc: WONDERS[row.id].desc,
          perkDesc: WONDERS[row.id].perkDesc,
          minShare: WONDERS[row.id].minShare,
          goal: row.goal,
          progress: row.progress,
          completed: row.completed_at !== null,
          mine: row.mine,
          builders: row.builders
        })),
        todayPoints: Number(today.rows[0].p),
        dailyLimit: WONDER_DAILY_POINT_LIMIT,
        pointValues: WONDER_POINTS
      });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/games/:id/wonder', authenticateToken, jsonBody, async (req, res) => {
    try {
      if (!ID_RE.test(req.params.id)) throw notFound();
      const owner = req.user.username;
      const body = req.body || {};
      const wonderId = String(body.wonder || 'great_cistern');
      const resource = String(body.resource);
      const unitPoints = Object.prototype.hasOwnProperty.call(WONDER_POINTS, resource) ? WONDER_POINTS[resource] : 0;
      if (!Object.prototype.hasOwnProperty.call(WONDERS, wonderId)) throw new engine.GameError('BAD_WONDER', 'That wonder does not exist.');
      if (!unitPoints) throw new engine.GameError('BAD_RESOURCE', 'The wonder is built from materials and goods.');
      const amount = Math.floor(Number(body.amount));
      if (!(amount >= 1 && amount <= 20)) throw new engine.GameError('BAD_AMOUNT', 'Contribute between 1 and 20 units at a time.');
      const state = await withTransaction(db, async (client) => {
        const game = await loadState(client, req.params.id, owner, true, false);
        if (!game) throw notFound();
        if (!game.firstBoard) {
          throw new engine.GameError('NOT_PRIMARY', 'Practice oases are offline and cannot give to the community wonder. Use your primary oasis.');
        }
        if (game.status !== 'active') throw new engine.GameError('GAME_OVER', 'Only a standing oasis can contribute.');
        const wonder = await client.query('SELECT id, goal, progress, completed_at FROM oasis_wonders WHERE id = $1 FOR UPDATE;', [wonderId]);
        const row = wonder.rows[0];
        if (!row) throw new engine.GameError('BAD_WONDER', 'That wonder does not exist.');
        if (row.completed_at !== null) throw new engine.GameError('WONDER_DONE', 'This wonder is already complete.');
        const today = await client.query(
          'SELECT COALESCE(SUM(points), 0)::int AS p FROM oasis_wonder_contrib WHERE owner = $1 AND created_at >= $2;',
          [owner, utcDayStart()]
        );
        const remaining = WONDER_DAILY_POINT_LIMIT - Number(today.rows[0].p);
        const byLimit = Math.floor(remaining / unitPoints);
        const byGoal = Math.ceil((row.goal - row.progress) / unitPoints);
        const units = Math.min(amount, byLimit, byGoal, game[resource]);
        if (units < 1) {
          throw new engine.GameError(byLimit < 1 ? 'WONDER_LIMIT' : 'INSUFFICIENT_STOCK',
            byLimit < 1 ? 'You have given all you can to the wonder today.' : 'You only have ' + game[resource] + ' ' + resource + '.');
        }
        const points = units * unitPoints;
        const finished = row.progress + points >= row.goal;
        const now = Date.now();
        game[resource] -= units;
        game.stats.wonderPoints = (game.stats.wonderPoints || 0) + points;
        await client.query(
          'UPDATE oasis_wonders SET progress = LEAST(goal, progress + $2), completed_at = CASE WHEN progress + $2 >= goal THEN $3 ELSE completed_at END WHERE id = $1;',
          [wonderId, points, now]
        );
        await client.query(
          'INSERT INTO oasis_wonder_contrib (wonder_id, owner, points, created_at) VALUES ($1, $2, $3, $4);',
          [wonderId, owner, points, now]
        );
        await saveResult(client, {
          state: game, changedTiles: [], newSkills: [], tradeLog: [],
          events: [{
            season: game.season, kind: 'wonder',
            message: 'Gave ' + units + ' ' + resource + ' (' + points + ' points) to ' + WONDERS[wonderId].name + '.' +
              (finished ? ' The wonder is complete!' : '')
          }]
        });
        return game;
      });
      res.json(await viewOf(db, state, undefined, await walletInfo(db, owner)));
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.get(BASE + '/online/games', authenticateToken, async (req, res) => {
    try {
      const viewer = req.user && req.user.username ? req.user.username : null;
      const result = await db.query(
        `SELECT g.id, g.name, g.season, g.owner
         FROM oasis_trade_listings l
         JOIN oasis_games g ON g.id = l.game_id
         WHERE ($1::text IS NULL OR g.owner <> $1::text)
           AND (g.status IN ('active', 'won') OR g.first_board)
         ORDER BY l.created_at DESC
         LIMIT 100;`,
        [viewer]
      );
      res.json({ games: result.rows });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  // Read-only visit to an oasis whose owner has opened it in the directory.
  app.get(BASE + '/online/games/:id', authenticateToken, async (req, res) => {
    try {
      const gameId = String(req.params.id || '');
      if (!ID_RE.test(gameId)) throw notFound();
      const viewer = req.user && req.user.username ? req.user.username : null;
      const listed = await db.query(
        `SELECT g.owner
         FROM oasis_trade_listings l
         JOIN oasis_games g ON g.id = l.game_id
         WHERE g.id = $1 AND (g.status IN ('active', 'won') OR g.first_board)
           AND ($2::text IS NULL OR g.owner <> $2::text)
         LIMIT 1;`,
        [gameId, viewer]
      );
      if (!listed.rows[0]) throw notFound();
      const state = await loadState(db, gameId, listed.rows[0].owner, false, false);
      if (!state) throw notFound();
      res.json({ game: gameSummaryOf(state), owner: listed.rows[0].owner, tiles: state.tiles, catalog: STATIC_CATALOG });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.get(BASE + '/online/offers', authenticateToken, async (req, res) => {
    try {
      const gameId = String(req.query.gameId || '');
      if (!ID_RE.test(gameId)) throw notFound();
      const offers = await fetchOffersForGame(db, gameId, req.user.username);
      if (offers === null) throw notFound();
      res.json({ offers });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/listings', authenticateToken, jsonBody, async (req, res) => {
    try {
      const body = req.body || {};
      const gameId = String(body.gameId || '');
      if (!ID_RE.test(gameId) || typeof body.open !== 'boolean') {
        throw new engine.GameError('INVALID_LISTING', 'Choose an oasis and whether to open or close its trade listing.');
      }
      const listed = await withTransaction(db, async (client) => {
        const result = await client.query(
          `SELECT status, season, first_board, COALESCE((extra->'stats'->>'endless')::boolean, false) AS endless
           FROM oasis_games WHERE id = $1 AND owner = $2 FOR UPDATE;`,
          [gameId, req.user.username]
        );
        if (!result.rows[0]) throw notFound();
        if (result.rows[0].first_board && !body.open) {
          throw new engine.GameError('FIRST_BOARD_PUBLIC', 'Your primary oasis is always public.');
        }
        if (body.open && !result.rows[0].first_board) {
          throw new engine.GameError('NOT_PRIMARY', 'Practice oases are offline and cannot be listed for trade. Only your primary oasis can be.');
        }
        if (body.open && engine.statusForSeason(result.rows[0].status, result.rows[0].season, result.rows[0].endless) !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Only active oases can be opened for trade.');
        }
        if (body.open) {
          await client.query(
            'INSERT INTO oasis_trade_listings (game_id, created_at) VALUES ($1, $2) ON CONFLICT (game_id) DO UPDATE SET created_at = EXCLUDED.created_at;',
            [gameId, Date.now()]
          );
        } else {
          await client.query('DELETE FROM oasis_trade_listings WHERE game_id = $1;', [gameId]);
        }
        return body.open;
      });
      res.json({ listed });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/offers', authenticateToken, jsonBody, async (req, res) => {
    try {
      const body = req.body || {};
      const senderGameId = String(body.gameId || '');
      const recipientGameId = String(body.recipientGameId || '');
      const amount = body.amount;
      const xp = body.xp;
      if (!ID_RE.test(senderGameId) || !ID_RE.test(recipientGameId) || senderGameId === recipientGameId ||
          !['food', 'water'].includes(body.resource) || !Number.isSafeInteger(amount) ||
          amount < 1 || amount > OFFER_AMOUNT_LIMIT || !Number.isSafeInteger(xp) ||
          xp < 1 || xp > OFFER_XP_LIMIT) {
        throw new engine.GameError('INVALID_OFFER', 'Choose an active trade, a resource amount from 1 to 20, and an offer of 1 to 20 XP.');
      }
      await ensureXpAccount(req.user.username);
      const offer = await withTransaction(db, async (client) => {
        const ids = [senderGameId, recipientGameId].sort();
        const games = await client.query(
          `SELECT g.id, g.owner, g.name, g.status, g.season, g.food, g.water,
                  COALESCE((g.extra->'stats'->>'endless')::boolean, false) AS endless,
                  EXISTS (SELECT 1 FROM oasis_trade_listings l WHERE l.game_id = g.id) AS is_listed
           FROM oasis_games g
           WHERE g.id = ANY($1::text[])
           ORDER BY g.id
           FOR UPDATE OF g;`,
          [ids]
        );
        const sender = games.rows.find(g => g.id === senderGameId);
        const recipient = games.rows.find(g => g.id === recipientGameId);
        if (!sender || sender.owner !== req.user.username || !recipient) throw notFound();
        if (engine.statusForSeason(sender.status, sender.season, sender.endless) !== 'active' ||
            engine.statusForSeason(recipient.status, recipient.season, recipient.endless) !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Both oases must be active to trade.');
        }
        if (!recipient.is_listed) throw new engine.GameError('NOT_LISTED', 'That oasis is not currently open for trade.');
        if (recipient[body.resource] < amount) throw new engine.GameError('INSUFFICIENT_STOCK', 'That oasis does not currently have enough of this resource.');
        const wallet = await lockXpWallet(client, req.user.username);
        const available = Math.max(0, wallet.balance - wallet.starterLocked);
        if (available < xp) {
          throw new engine.GameError('INSUFFICIENT_XP', 'Only ' + available + ' unlocked XP is available for online trades.');
        }
        const dayStart = new Date();
        dayStart.setUTCHours(0, 0, 0, 0);
        const sentToday = await client.query(
          `SELECT COALESCE(-SUM(delta), 0)::int AS sent
           FROM xp_ledger
           WHERE username = $1 AND kind = 'oasis_trade_out' AND created_at >= $2;`,
          [req.user.username, dayStart.getTime()]
        );
        if (Number(sentToday.rows[0].sent) + xp > XP_DAILY_TRANSFER_LIMIT) {
          throw new engine.GameError('TRADE_XP_LIMIT', 'Online trades are limited to ' + XP_DAILY_TRANSFER_LIMIT + ' XP sent per day.');
        }
        const createdAt = Date.now();
        const result = await client.query(
          `INSERT INTO oasis_trade_offers
             (id, sender_game_id, recipient_game_id, resource, amount, xp, currency, status, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'xp', 'pending', $7)
           RETURNING id, sender_game_id, recipient_game_id, resource, amount, xp, status, created_at;`,
          [randomUUID(), senderGameId, recipientGameId, body.resource, amount, xp, createdAt]
        );
        return Object.assign({}, result.rows[0], {
          sender_name: sender.name,
          recipient_name: recipient.name
        });
      });
      res.status(201).json({ offer });
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/offers/:id/respond', authenticateToken, jsonBody, async (req, res) => {
    try {
      const offerId = String(req.params.id || '');
      const body = req.body || {};
      const gameId = String(body.gameId || '');
      if (!ID_RE.test(offerId) || !ID_RE.test(gameId) || !['accept', 'decline'].includes(body.action)) {
        throw new engine.GameError('INVALID_RESPONSE', 'Choose a valid offer response.');
      }
      if (body.action === 'accept') {
        const parties = await db.query(
          `SELECT sg.owner AS sender_owner, rg.owner AS recipient_owner
           FROM oasis_trade_offers o
           JOIN oasis_games sg ON sg.id = o.sender_game_id
           JOIN oasis_games rg ON rg.id = o.recipient_game_id
           WHERE o.id = $1 AND o.recipient_game_id = $2 AND rg.owner = $3
             AND o.currency = 'xp';`,
          [offerId, gameId, req.user.username]
        );
        if (!parties.rows[0]) throw notFound();
        await Promise.all([
          ensureXpAccount(parties.rows[0].sender_owner),
          ensureXpAccount(parties.rows[0].recipient_owner)
        ]);
      }
      const response = await withTransaction(db, async (client) => {
        if (body.action === 'decline') {
          const declined = await client.query(
            `UPDATE oasis_trade_offers o
             SET status = 'declined', responded_at = $4
             FROM oasis_games g
             WHERE o.id = $1 AND o.recipient_game_id = $2
               AND g.id = o.recipient_game_id AND g.owner = $3
               AND o.status = 'pending'
             RETURNING o.id;`,
            [offerId, gameId, req.user.username, Date.now()]
          );
          if (declined.rows[0]) return { status: 'declined' };
          const check = await client.query(
            `SELECT o.status
             FROM oasis_trade_offers o
             JOIN oasis_games g ON g.id = o.recipient_game_id
             WHERE o.id = $1 AND o.recipient_game_id = $2 AND g.owner = $3;`,
            [offerId, gameId, req.user.username]
          );
          if (!check.rows[0]) throw notFound();
          throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
        }

        const initialResult = await client.query('SELECT * FROM oasis_trade_offers WHERE id = $1;', [offerId]);
        const initialOffer = initialResult.rows[0];
        if (!initialOffer || initialOffer.recipient_game_id !== gameId || initialOffer.currency !== 'xp') throw notFound();
        if (initialOffer.status !== 'pending') throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
        const ids = [initialOffer.sender_game_id, initialOffer.recipient_game_id].sort();
        const games = await client.query(
          `SELECT id, owner, name, season, status, food, water,
                  COALESCE((extra->'stats'->>'endless')::boolean, false) AS endless
           FROM oasis_games WHERE id = ANY($1::text[]) ORDER BY id FOR UPDATE;`,
          [ids]
        );
        const lockedOffer = await client.query('SELECT * FROM oasis_trade_offers WHERE id = $1 FOR UPDATE;', [offerId]);
        const offer = lockedOffer.rows[0];
        if (!offer || offer.recipient_game_id !== gameId) throw notFound();
        if (offer.status !== 'pending') throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
        const sender = games.rows.find(g => g.id === offer.sender_game_id);
        const recipient = games.rows.find(g => g.id === offer.recipient_game_id);
        if (!sender || !recipient || recipient.owner !== req.user.username) throw notFound();
        if (engine.statusForSeason(sender.status, sender.season, sender.endless) !== 'active' ||
            engine.statusForSeason(recipient.status, recipient.season, recipient.endless) !== 'active') {
          throw new engine.GameError('GAME_OVER', 'Both oases must still be active to complete this trade.');
        }
        if (recipient[offer.resource] < offer.amount) {
          throw new engine.GameError('INSUFFICIENT_STOCK', 'The seller no longer has enough of this resource.');
        }
        const usernames = [sender.owner, recipient.owner].sort();
        const walletResult = await client.query(
          'SELECT username, balance, starter_locked FROM xp_wallets WHERE username = ANY($1::text[]) ORDER BY username FOR UPDATE;',
          [usernames]
        );
        const wallets = new Map(walletResult.rows.map(wallet => [wallet.username, {
          balance: Number(wallet.balance),
          starterLocked: Number(wallet.starter_locked)
        }]));
        const senderWallet = wallets.get(sender.owner);
        const recipientWallet = wallets.get(recipient.owner);
        if (!senderWallet || !recipientWallet) throw new Error('XP wallet missing while accepting an Oasis offer.');
        const available = Math.max(0, senderWallet.balance - senderWallet.starterLocked);
        if (available < Number(offer.xp)) {
          throw new engine.GameError('INSUFFICIENT_XP', 'The buyer no longer has enough unlocked XP for this offer.');
        }
        const dayStart = new Date();
        dayStart.setUTCHours(0, 0, 0, 0);
        const sentToday = await client.query(
          `SELECT COALESCE(-SUM(delta), 0)::int AS sent
           FROM xp_ledger
           WHERE username = $1 AND kind = 'oasis_trade_out' AND created_at >= $2;`,
          [sender.owner, dayStart.getTime()]
        );
        if (Number(sentToday.rows[0].sent) + Number(offer.xp) > XP_DAILY_TRANSFER_LIMIT) {
          throw new engine.GameError('TRADE_XP_LIMIT', 'Accepting this trade would pass the daily limit of ' + XP_DAILY_TRANSFER_LIMIT + ' XP sent.');
        }
        if (recipientWallet.balance + Number(offer.xp) > XP_BALANCE_LIMIT) {
          throw new engine.GameError('XP_BALANCE_LIMIT', 'The seller’s XP wallet is full, so this offer cannot be accepted.');
        }
        // resourceColumn comes from a fixed allow-list, never from the database row.
        const resourceColumn = offer.resource === 'food' ? 'food' : 'water';
        const timestamp = Date.now();
        const offerXp = Number(offer.xp);
        const senderEvent = 'Received ' + offer.amount + ' ' + resourceColumn + ' from ' + recipient.name + ' for ' + offerXp + ' XP.';
        const recipientEvent = 'Sold ' + offer.amount + ' ' + resourceColumn + ' to ' + sender.name + ' for ' + offerXp + ' XP.';
        await client.query(
          `UPDATE oasis_games
           SET ${resourceColumn} = CASE WHEN id = $1 THEN ${resourceColumn} + $3::int ELSE ${resourceColumn} - $3::int END,
               updated_at = $4
           WHERE id IN ($1, $2);`,
          [sender.id, recipient.id, offer.amount, timestamp]
        );
        const txId = randomUUID();
        await client.query(
          'UPDATE xp_wallets SET balance = balance + $2, updated_at = $3 WHERE username = $1;',
          [sender.owner, -offerXp, timestamp]
        );
        await client.query(
          'UPDATE xp_wallets SET balance = balance + $2, updated_at = $3 WHERE username = $1;',
          [recipient.owner, offerXp, timestamp]
        );
        await client.query(
          `INSERT INTO xp_ledger (username, delta, kind, counterparty, note, tx_id, created_at)
           VALUES ($1, $2, 'oasis_trade_out', $3, $4, $5, $6),
                  ($3, $7, 'oasis_trade_in', $1, $4, $5, $6);`,
          [sender.owner, -offerXp, recipient.owner, 'Oasis trade: ' + offer.amount + ' ' + resourceColumn, txId, timestamp, offerXp]
        );
        await client.query(
          `INSERT INTO oasis_events (game_id, season, kind, message)
           VALUES ($1, $2, 'trade', $3), ($4, $5, 'trade', $6);`,
          [sender.id, sender.season, senderEvent, recipient.id, recipient.season, recipientEvent]
        );
        await client.query(
          `UPDATE oasis_trade_offers SET status = 'accepted', responded_at = $2 WHERE id = $1;`,
          [offerId, timestamp]
        );
        return {
          status: 'accepted',
          balances: {
            food: resourceColumn === 'food' ? recipient.food - offer.amount : recipient.food,
            water: resourceColumn === 'water' ? recipient.water - offer.amount : recipient.water,
            xp: recipientWallet.balance + offerXp
          },
          event: { season: recipient.season, kind: 'trade', message: recipientEvent }
        };
      });
      res.json(response);
    } catch (err) {
      handleError(res, err, log);
    }
  });

  app.post(BASE + '/online/offers/:id/cancel', authenticateToken, jsonBody, async (req, res) => {
    try {
      const offerId = String(req.params.id || '');
      const body = req.body || {};
      const gameId = String(body.gameId || '');
      if (!ID_RE.test(offerId) || !ID_RE.test(gameId)) {
        throw new engine.GameError('INVALID_OFFER', 'Choose a valid offer to cancel.');
      }
      const cancelled = await withTransaction(db, async (client) => {
        const updated = await client.query(
          `UPDATE oasis_trade_offers o
           SET status = 'cancelled', responded_at = $4
           FROM oasis_games g
           WHERE o.id = $1 AND o.sender_game_id = $2
             AND g.id = o.sender_game_id AND g.owner = $3
             AND o.status = 'pending'
           RETURNING o.id;`,
          [offerId, gameId, req.user.username, Date.now()]
        );
        if (updated.rows[0]) return true;
        const check = await client.query(
          `SELECT o.status
           FROM oasis_trade_offers o
           JOIN oasis_games g ON g.id = o.sender_game_id
           WHERE o.id = $1 AND o.sender_game_id = $2 AND g.owner = $3;`,
          [offerId, gameId, req.user.username]
        );
        if (!check.rows[0]) throw notFound();
        throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
      });
      res.json({ cancelled });
    } catch (err) {
      handleError(res, err, log);
    }
  });
}
