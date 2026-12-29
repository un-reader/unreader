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

const MAX_GAMES_PER_USER = 10;
const ID_RE = /^[0-9a-f-]{36}$/;
const BASE = '/api/oasis';
const jsonBody = express.json({ limit: '16kb' });

const OFFER_AMOUNT_LIMIT = 20;
const OFFER_XP_LIMIT = 20;
const XP_BALANCE_LIMIT = 2147483647;
const XP_DAILY_TRANSFER_LIMIT = 20;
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

// Loads a game, its tiles, and its skills in a single SQL round trip.
// Optionally returns whether the game is listed for online trade.
// Works with either the shared db object or a transaction client.
async function loadState(q, id, owner, lockRow, includeListing) {
  const listingCol = includeListing
    ? `, EXISTS (SELECT 1 FROM oasis_trade_listings l WHERE l.game_id = g.id) AS is_listed`
    : '';
  const lockClause = lockRow ? ' FOR UPDATE OF g' : '';
  const g = await q.query(
    `SELECT g.*,
       COALESCE(
         (SELECT json_agg(json_build_object(
           'x', t.x, 'y', t.y, 'terrain', t.terrain, 'building', t.building, 'soil', t.soil
         ) ORDER BY t.y, t.x) FROM oasis_tiles t WHERE t.game_id = g.id),
         '[]'::json
       ) AS tiles_json,
       COALESCE(
         (SELECT json_agg(s.skill_id) FROM oasis_skills s WHERE s.game_id = g.id),
         '[]'::json
       ) AS skills_json${listingCol}
     FROM oasis_games g
     WHERE g.id = $1 AND g.owner = $2${lockClause};`,
    [id, owner]
  );
  if (!g.rows[0]) return null;
  const row = g.rows[0];
  const status = engine.statusForSeason(row.status, row.season);
  const state = {
    id: row.id,
    name: row.name,
    seed: row.seed,
    season: row.season,
    width: row.width,
    height: row.height,
    food: row.food,
    water: row.water,
    coins: row.coins,
    morale: row.morale,
    population: row.population,
    skillPoints: row.skill_points,
    forecast: status === 'active' ? (row.forecast || null) : null,
    lastDisaster: row.last_disaster,
    status,
    firstBoard: !!row.first_board,
    skills: Array.isArray(row.skills_json) ? row.skills_json : [],
    tiles: Array.isArray(row.tiles_json) ? row.tiles_json : []
  };
  if (includeListing) {
    state._listed = !!row.is_listed;
  }
  return state;
}

async function saveTiles(client, gameId, tiles) {
  if (!tiles.length) return;
  const values = [gameId];
  const rows = tiles.map((tile, index) => {
    const offset = 2 + index * 5;
    values.push(tile.x, tile.y, tile.terrain, tile.building, tile.soil);
    return `($1, $${offset}, $${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`;
  });
  await client.query(
    `INSERT INTO oasis_tiles (game_id, x, y, terrain, building, soil)
     VALUES ${rows.join(', ')}
     ON CONFLICT (game_id, x, y) DO UPDATE
       SET terrain = EXCLUDED.terrain, building = EXCLUDED.building, soil = EXCLUDED.soil;`,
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

// Writes one engine result. Runs inside the caller's transaction.
async function saveResult(client, result) {
  const a = result.state;
  await client.query(
    `UPDATE oasis_games SET season = $2, width = $3, height = $4, food = $5, water = $6, coins = 0,
       morale = $7, population = $8, skill_points = $9, forecast = $10, last_disaster = $11,
       status = $12, updated_at = $13
     WHERE id = $1;`,
    [a.id, a.season, a.width, a.height, a.food, a.water, a.morale, a.population,
      a.skillPoints, a.forecast ? JSON.stringify(a.forecast) : null, a.lastDisaster, a.status, Date.now()]
  );
  await saveTiles(client, a.id, result.changedTiles);
  await insertRows(client, 'oasis_skills', ['game_id', 'skill_id'],
    result.newSkills.map(skillId => [a.id, skillId]));
  await insertRows(client, 'oasis_events', ['game_id', 'season', 'kind', 'message'],
    result.events.map(event => [a.id, event.season, event.kind, event.message]));
  await insertRows(client, 'oasis_trades', ['game_id', 'season', 'action', 'resource', 'amount', 'coins'],
    result.tradeLog.map(trade => [a.id, trade.season, trade.action, trade.resource, trade.amount, trade.coins]));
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
    case 'end_season':
      return engine.endSeason(state);
    default:
      throw new engine.GameError('UNKNOWN_ACTION', 'That action does not exist.');
  }
}

function gameSummaryOf(state) {
  const status = engine.statusForSeason(state.status, state.season);
  const buildingCosts = {};
  Object.keys(engine.catalog().buildings).forEach(id => {
    buildingCosts[id] = engine.buildingCost(state, id);
  });
  return {
    id: state.id,
    name: state.name,
    season: state.season,
    width: state.width,
    height: state.height,
    food: state.food,
    water: state.water,
    xp: state.coins,
    morale: state.morale,
    population: state.population,
    skillPoints: state.skillPoints,
    skills: state.skills,
    buildingCosts,
    forecast: state.forecast,
    forecastText: engine.describeForecast(state.forecast),
    lastDisaster: state.lastDisaster,
    status: status,
    firstBoard: !!state.firstBoard,
    seasonsSurvived: Math.min(engine.VICTORY_SEASON, Math.max(0, state.season - 1)),
    seasonGoal: engine.VICTORY_SEASON,
    threatStage: engine.threatStep(state.season) + 1,
    routeLevel: engine.routeUpgradeLevel(state),
    routeUpgradeCost: engine.routeUpgradeCost(state),
    expandCost: engine.expansionCost(state)
  };
}

function buildViewPayload(state, events, listed) {
  const visibleEvents = events.slice();
  if (engine.statusForSeason(state.status, state.season) === 'won' &&
      !visibleEvents.some(event => event.kind === 'victory')) {
    visibleEvents.push({
      season: engine.VICTORY_SEASON,
      kind: 'victory',
      message: 'This oasis had already survived beyond the 50-season milestone.'
    });
  }
  return {
    game: gameSummaryOf(state),
    tiles: state.tiles,
    events: visibleEvents.slice(-30),
    market: engine.marketPrices(state),
    catalog: STATIC_CATALOG,
    online: Object.assign({}, ONLINE_STATUS, { listed: !!listed })
  };
}

function buildCompactActionPayload(result, listed) {
  const state = result.state;
  return {
    compact: true,
    game: gameSummaryOf(state),
    changedTiles: result.changedTiles,
    newEvents: result.events,
    market: engine.marketPrices(state),
    online: Object.assign({}, ONLINE_STATUS, { listed: !!listed })
  };
}

// What the client receives: the game, its map, the event log, and the catalog.
async function viewOf(db, state, knownListed) {
  if (knownListed !== undefined) {
    const events = await db.query(
      'SELECT season, kind, message FROM oasis_events WHERE game_id = $1 ORDER BY id DESC LIMIT 30;',
      [state.id]
    );
    return buildViewPayload(state, events.rows.reverse(), knownListed);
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
  return buildViewPayload(state, events, row ? row.is_listed : false);
}

async function fetchOffersForGame(db, gameId, username) {
  const game = await db.query(
    `SELECT g.id,
       COALESCE(
         (SELECT json_agg(row_to_json(o_row)) FROM (
           SELECT o.id, o.sender_game_id, sg.name AS sender_name,
                  o.recipient_game_id, rg.name AS recipient_name,
                  o.resource, o.amount, o.coins AS xp, o.status, o.created_at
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
  await ensureXpAccount(owner);
  const outcome = await withTransaction(db, async (client) => {
    const before = await loadState(client, gameId, owner, true, true);
    if (!before) throw notFound();
    const listed = before._listed;
    const wallet = await lockXpWallet(client, owner);
    before.coins = wallet.balance;
    const result = applyAction(before, body || {});
    const xpDelta = result.state.coins - before.coins;
    const timestamp = Date.now();
    let updatedWallet = wallet;
    if (xpDelta !== 0) {
      const kind = xpDelta < 0 ? 'oasis_spend' :
        body && body.type === 'trade' && body.action === 'sell' ? 'oasis_sale' : 'oasis_refund';
      updatedWallet = await changeXp(
        client,
        owner,
        wallet,
        xpDelta,
        kind,
        result.events.map(event => event.message).join(' '),
        timestamp
      );
    }
    result.state.coins = 0;
    await saveResult(client, result);
    result.state.coins = updatedWallet.balance;
    if (compact) return { compact: true, result, listed };
    const events = await client.query(
      'SELECT season, kind, message FROM oasis_events WHERE game_id = $1 ORDER BY id DESC LIMIT 30;',
      [result.state.id]
    );
    return { compact: false, state: result.state, events: events.rows.reverse(), listed };
  });
  return outcome.compact
    ? buildCompactActionPayload(outcome.result, outcome.listed)
    : buildViewPayload(outcome.state, outcome.events, outcome.listed);
}

export function registerOasisRoutes(app, { db, authenticateToken, log, ensureXpAccount }) {
  app.get(BASE + '/games', authenticateToken, async (req, res) => {
    try {
      const r = await db.query(
        `SELECT id, name, season,
                CASE WHEN status = 'active' AND season > $2 THEN 'won' ELSE status END AS status
         FROM oasis_games WHERE owner = $1 ORDER BY updated_at DESC LIMIT 50;`,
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
      const state = engine.createGame(name, randomInt(1, 2147483647));
      state.id = randomUUID();
      const startEvent = {
        season: 1,
        kind: 'start',
        message: 'The spring still runs. Season 1 is calm. Survive 50 seasons; disasters grow stronger every 10 seasons.'
      };
      await withTransaction(db, async (client) => {
        const wallet = await lockXpWallet(client, owner);
        // The wallet row serializes concurrent creations from this owner.
        const count = await client.query('SELECT COUNT(*)::int AS n FROM oasis_games WHERE owner = $1;', [owner]);
        if (count.rows[0].n >= MAX_GAMES_PER_USER) {
          throw new engine.GameError('GAME_LIMIT', 'You can keep up to ' + MAX_GAMES_PER_USER + ' oases. Delete one first.');
        }
        const firstBoard = Number(count.rows[0].n) === 0;
        state.firstBoard = firstBoard;
        state.coins = wallet.balance;
        await client.query(
          `INSERT INTO oasis_games (id, owner, name, seed, season, width, height, food, water, coins, morale,
             population, skill_points, forecast, last_disaster, status, first_board, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18);`,
          [state.id, owner, state.name, state.seed, state.season, state.width, state.height, state.food,
            state.water, 0, state.morale, state.population, state.skillPoints, null, null,
            state.status, firstBoard, Date.now()]
        );
        await saveTiles(client, state.id, state.tiles);
        await client.query(
          'INSERT INTO oasis_events (game_id, season, kind, message) VALUES ($1, $2, $3, $4);',
          [state.id, startEvent.season, startEvent.kind, startEvent.message]
        );
        if (firstBoard) {
          await client.query(
            'INSERT INTO oasis_trade_listings (game_id, created_at) VALUES ($1, $2) ON CONFLICT (game_id) DO NOTHING;',
            [state.id, Date.now()]
          );
        }
      });
      res.status(201).json(buildViewPayload(state, [startEvent], !!state.firstBoard));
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
      const wallet = await db.query('SELECT balance FROM xp_wallets WHERE username = $1;', [req.user.username]);
      state.coins = Number(wallet.rows[0].balance);
      res.json(await viewOf(db, state, state._listed));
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
          'SELECT first_board FROM oasis_games WHERE id = $1 AND owner = $2 FOR UPDATE;',
          [req.params.id, owner]
        );
        if (!current.rows[0]) throw notFound();
        const wasFirstBoard = !!current.rows[0].first_board;
        await client.query('DELETE FROM oasis_games WHERE id = $1 AND owner = $2;', [req.params.id, owner]);
        if (wasFirstBoard) {
          const replacement = await client.query(
            `SELECT g.id
             FROM oasis_games g
             LEFT JOIN LATERAL (
               SELECT MIN(e.id) AS started_at
               FROM oasis_events e
               WHERE e.game_id = g.id AND e.kind = 'start'
             ) started ON true
             WHERE g.owner = $1
             ORDER BY started.started_at NULLS LAST, g.updated_at, g.id
             LIMIT 1 FOR UPDATE OF g;`,
            [owner]
          );
          if (replacement.rows[0]) {
            const promotedId = replacement.rows[0].id;
            const timestamp = Date.now();
            await client.query('UPDATE oasis_games SET first_board = true WHERE id = $1;', [promotedId]);
            await client.query(
              'INSERT INTO oasis_trade_listings (game_id, created_at) VALUES ($1, $2) ON CONFLICT (game_id) DO NOTHING;',
              [promotedId, timestamp]
            );
          }
        }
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
                      o.resource, o.amount, o.coins AS xp, o.status, o.created_at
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
          'SELECT status, season, first_board FROM oasis_games WHERE id = $1 AND owner = $2 FOR UPDATE;',
          [gameId, req.user.username]
        );
        if (!result.rows[0]) throw notFound();
        if (result.rows[0].first_board && !body.open) {
          throw new engine.GameError('FIRST_BOARD_PUBLIC', 'Your first Oasis board is always public.');
        }
        if (body.open && engine.statusForSeason(result.rows[0].status, result.rows[0].season) !== 'active') {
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
          `SELECT g.id, g.owner, g.name, g.status, g.season, g.food, g.water, g.coins,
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
        if (engine.statusForSeason(sender.status, sender.season) !== 'active' ||
            engine.statusForSeason(recipient.status, recipient.season) !== 'active') {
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
             (id, sender_game_id, recipient_game_id, resource, amount, coins, currency, status, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'xp', 'pending', $7)
           RETURNING id, sender_game_id, recipient_game_id, resource, amount, coins AS xp, status, created_at;`,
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
          'SELECT id, owner, name, season, status, food, water, coins FROM oasis_games WHERE id = ANY($1::text[]) ORDER BY id FOR UPDATE;',
          [ids]
        );
        const lockedOffer = await client.query('SELECT * FROM oasis_trade_offers WHERE id = $1 FOR UPDATE;', [offerId]);
        const offer = lockedOffer.rows[0];
        if (!offer || offer.recipient_game_id !== gameId) throw notFound();
        if (offer.status !== 'pending') throw new engine.GameError('OFFER_CLOSED', 'This offer is no longer pending.');
        const sender = games.rows.find(g => g.id === offer.sender_game_id);
        const recipient = games.rows.find(g => g.id === offer.recipient_game_id);
        if (!sender || !recipient || recipient.owner !== req.user.username) throw notFound();
        if (engine.statusForSeason(sender.status, sender.season) !== 'active' ||
            engine.statusForSeason(recipient.status, recipient.season) !== 'active') {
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
        if (available < Number(offer.coins)) {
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
        if (Number(sentToday.rows[0].sent) + Number(offer.coins) > XP_DAILY_TRANSFER_LIMIT) {
          throw new engine.GameError('TRADE_XP_LIMIT', 'Accepting this trade would pass the daily limit of ' + XP_DAILY_TRANSFER_LIMIT + ' XP sent.');
        }
        if (recipientWallet.balance + Number(offer.coins) > XP_BALANCE_LIMIT) {
          throw new engine.GameError('XP_BALANCE_LIMIT', 'The seller’s XP wallet is full, so this offer cannot be accepted.');
        }
        // resourceColumn comes from a fixed allow-list, never from the database row.
        const resourceColumn = offer.resource === 'food' ? 'food' : 'water';
        const timestamp = Date.now();
        const offerXp = Number(offer.coins);
        const senderEvent = 'Received ' + offer.amount + ' ' + resourceColumn + ' from ' + recipient.name + ' for ' + offerXp + ' XP.';
        const recipientEvent = 'Sold ' + offer.amount + ' ' + resourceColumn + ' to ' + sender.name + ' for ' + offerXp + ' XP.';
        await client.query(
          `UPDATE oasis_games
           SET coins = 0,
               ${resourceColumn} = CASE WHEN id = $1 THEN ${resourceColumn} + $3::int ELSE ${resourceColumn} - $3::int END,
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
