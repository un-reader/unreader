import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import express from 'express';
import { createDatabase } from '../database.js';
import { registerOasisRoutes } from '../oasis.js';
import * as engine from '../oasis-engine.js';

// Runs against a real PostgreSQL database. Set OASIS_TEST_DB_URL to enable.
const DB_URL = process.env.OASIS_TEST_DB_URL;

function testAuth(req, res, next) {
  const username = req.headers['x-test-user'];
  if (!username) return res.status(401).json({ error: 'Unauthorized' });
  req.user = { username: String(username) };
  next();
}

async function startApp(db) {
  const app = express();
  registerOasisRoutes(app, {
    db,
    authenticateToken: testAuth,
    log: () => {},
    ensureXpAccount: async (username) => {
      await db.query(
        'INSERT INTO xp_wallets (username, balance, starter_locked, starter_unlock_at, updated_at) VALUES ($1, 100, 0, 0, $2) ON CONFLICT (username) DO NOTHING;',
        [username, Date.now()]
      );
    }
  });
  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = 'http://127.0.0.1:' + server.address().port + '/api/oasis';
  return { base, close: () => new Promise(r => server.close(r)) };
}

async function call(base, user, method, path, body) {
  const res = await fetch(base + path, {
    method: method,
    headers: { 'Content-Type': 'application/json', 'x-test-user': user },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data: data };
}

// Jumps a board straight to a won (or lost) state without simulating 50 seasons over HTTP.
// This tests the server's handling of a completed board, not the engine's win condition,
// which already has its own thorough coverage in oasis-engine.new.test.js.
async function forceStatus(db, gameId, status, extra) {
  await db.query(
    `UPDATE oasis_games SET status = $2, season = $3,
       extra = extra || jsonb_build_object('stats', COALESCE(extra->'stats', '{}'::jsonb) || $4::jsonb)
     WHERE id = $1;`,
    [gameId, status, engine.VICTORY_SEASON + 1, JSON.stringify(Object.assign({ wonOnce: status === 'won' }, extra || {}))]
  );
}

test('oasis routes: economy, trading, and ownership', { skip: !DB_URL, timeout: 120000 }, async (t) => {
  const db = createDatabase({ env: { NEON_DB_URL: DB_URL } });
  await db.initialize();
  const suffix = randomBytes(4).toString('hex');
  const alice = 'oasis_alice_' + suffix;
  const bob = 'oasis_bob_' + suffix;
  await db.query('INSERT INTO users (username, password_hash) VALUES ($1, $2), ($3, $2);', [alice, 'x', bob]);
  const app = await startApp(db);

  try {
    await t.test('create, list, and read a game', async () => {
      const created = await call(app.base, alice, 'POST', '/games', { name: 'Dune Rest' });
      assert.equal(created.status, 201);
      assert.equal(created.data.game.name, 'Dune Rest');
      assert.equal(created.data.game.season, 1);
      assert.equal(created.data.tiles.length, 49);
      assert.equal(created.data.events[0].kind, 'start');
      assert.equal(created.data.game.xp, 100, 'the site XP wallet starts separate from in-game coins');
      assert.ok(created.data.game.coins > 0, 'in-game coins are their own currency');
      assert.equal(created.data.game.firstBoard, true, 'the first oasis ever made claims the primary slot');
      assert.equal(created.data.game.wasPrimary, true);

      const list = await call(app.base, alice, 'GET', '/games');
      assert.equal(list.data.games.length, 1);
      assert.equal(list.data.games[0].isPrimary, true);

      const read = await call(app.base, alice, 'GET', '/games/' + created.data.game.id);
      assert.equal(read.status, 200);
      assert.equal(read.data.game.id, created.data.game.id);
    });

    await t.test('building and trading spend in-game coins, never the XP wallet', async () => {
      const id = (await call(app.base, alice, 'GET', '/games')).data.games[0].id;
      const before = await call(app.base, alice, 'GET', '/games/' + id);
      const fertile = before.data.tiles.find(x => x.terrain === 'fertile' && !x.building);
      const built = await call(app.base, alice, 'POST', '/games/' + id + '/actions',
        { type: 'build', x: fertile.x, y: fertile.y, building: 'garden' });
      assert.equal(built.status, 200);
      assert.equal(built.data.tiles.find(x => x.x === fertile.x && x.y === fertile.y).building, 'garden');
      assert.equal(built.data.game.coins, before.data.game.coins - before.data.game.buildingCosts.garden);
      // The XP wallet balance is only returned on a full load or after an 'exchange' action
      // (an extra wallet query on every ordinary action would be wasted work), so check it by
      // re-reading the game rather than from the action response.
      const afterBuildRead = await call(app.base, alice, 'GET', '/games/' + id);
      assert.equal(afterBuildRead.data.game.xp, before.data.game.xp, 'building does not touch the XP wallet');

      const ended = await call(app.base, alice, 'POST', '/games/' + id + '/actions', { type: 'end_season' });
      assert.equal(ended.status, 200);
      assert.equal(ended.data.game.season, 2);
      assert.ok(ended.data.events.some(e => e.kind === 'harvest'));
    });

    await t.test('selling resources earns in-game coins, and the exchange action is the only XP bridge', async () => {
      const id = (await call(app.base, alice, 'GET', '/games')).data.games[0].id;
      const before = await call(app.base, alice, 'GET', '/games/' + id);
      const sold = await call(app.base, alice, 'POST', '/games/' + id + '/actions',
        { type: 'trade', action: 'sell', resource: 'food', amount: 2 });
      assert.equal(sold.status, 200);
      assert.equal(sold.data.game.coins, before.data.game.coins + 2 * before.data.market.food.sell);
      const afterSale = await call(app.base, alice, 'GET', '/games/' + id);
      assert.equal(afterSale.data.game.xp, before.data.game.xp, 'selling in-game resources does not touch the XP wallet');
      const exchanged = await call(app.base, alice, 'POST', '/games/' + id + '/actions', { type: 'exchange', xp: 2 });
      assert.equal(exchanged.status, 200);
      assert.equal(exchanged.data.game.xp, afterSale.data.game.xp + 2);
      assert.equal(exchanged.data.game.coins, afterSale.data.game.coins - 2 * engine.EXCHANGE_COINS_PER_XP);
      const ledger = await db.query(
        "SELECT delta FROM xp_ledger WHERE username = $1 AND kind = 'oasis_exchange' ORDER BY id DESC LIMIT 1;",
        [alice]
      );
      assert.equal(ledger.rows[0].delta, 2);

      // 2 of the daily cap were already spent above; make sure coins are not the bottleneck so
      // this specifically exercises the daily XP limit rather than an unrelated coin shortage.
      await db.query('UPDATE oasis_games SET coins = 1000 WHERE id = $1;', [id]);
      const over = await call(app.base, alice, 'POST', '/games/' + id + '/actions',
        { type: 'exchange', xp: engine.EXCHANGE_DAILY_XP_CAP - 2 + 1 });
      assert.equal(over.status, 400);
      assert.equal(over.data.error, 'EXCHANGE_LIMIT', 'the daily exchange cap is enforced by the server, not just the engine');
    });

    await t.test('other users cannot see, act on, or delete the game', async () => {
      const id = (await call(app.base, alice, 'GET', '/games')).data.games[0].id;
      assert.equal((await call(app.base, bob, 'GET', '/games/' + id)).status, 404);
      assert.equal((await call(app.base, bob, 'POST', '/games/' + id + '/actions', { type: 'end_season' })).status, 404);
      assert.equal((await call(app.base, bob, 'DELETE', '/games/' + id)).status, 404);
      assert.equal((await call(app.base, bob, 'GET', '/games')).data.games.length, 0);
    });

    await t.test('rule violations return 400 with a code', async () => {
      const id = (await call(app.base, alice, 'GET', '/games')).data.games[0].id;
      const r = await call(app.base, alice, 'POST', '/games/' + id + '/actions', { type: 'learn', skill: 'hyd_drip' });
      assert.equal(r.status, 400);
      assert.equal(r.data.error, 'LOCKED');
      const bad = await call(app.base, alice, 'POST', '/games/' + id + '/actions', { type: 'nope' });
      assert.equal(bad.data.error, 'UNKNOWN_ACTION');
    });

    await t.test('concurrent turns on one game are serialized by the row lock', async () => {
      const id = (await call(app.base, alice, 'GET', '/games')).data.games[0].id;
      const start = (await call(app.base, alice, 'GET', '/games/' + id)).data.game.season;
      const results = await Promise.all([
        call(app.base, alice, 'POST', '/games/' + id + '/actions', { type: 'end_season' }),
        call(app.base, alice, 'POST', '/games/' + id + '/actions', { type: 'end_season' })
      ]);
      assert.ok(results.every(r => r.status === 200));
      const end = (await call(app.base, alice, 'GET', '/games/' + id)).data.game.season;
      assert.equal(end, start + 2, 'both turns applied, one after the other');
    });

    await t.test('a new owner\u2019s primary board is auto-listed; a second board is practice and stays private', async () => {
      const home = await call(app.base, bob, 'POST', '/games', { name: 'Home Oasis' });
      assert.equal(home.status, 201);
      assert.equal(home.data.game.firstBoard, true);
      const homeVisible = await call(app.base, alice, 'GET', '/online/games');
      assert.equal(homeVisible.data.games.some(g => g.id === home.data.game.id), true);

      const second = await call(app.base, bob, 'POST', '/games', { name: 'Second Oasis' });
      assert.equal(second.status, 201);
      assert.equal(second.data.game.firstBoard, false, 'a second board never claims the primary slot');
      assert.equal(second.data.game.wasPrimary, false);
      assert.ok(/practice oasis/i.test(second.data.events[0].message));

      const hidden = await call(app.base, alice, 'GET', '/online/games');
      assert.equal(hidden.data.games.some(g => g.id === second.data.game.id), false);

      const tryOpen = await call(app.base, bob, 'POST', '/online/listings', { gameId: second.data.game.id, open: true });
      assert.equal(tryOpen.status, 400);
      assert.equal(tryOpen.data.error, 'NOT_PRIMARY', 'a practice board can never be listed, no matter what');

      const tryClose = await call(app.base, bob, 'POST', '/online/listings', { gameId: home.data.game.id, open: false });
      assert.equal(tryClose.status, 400);
      assert.equal(tryClose.data.error, 'FIRST_BOARD_PUBLIC');
    });

    await t.test('online offers between two primary boards settle atomically, in site XP', async () => {
      // Both sides here are each owner's primary board: the only kind an offer can touch now
      // that a practice board can never be listed.
      const buyerId = (await call(app.base, alice, 'GET', '/games')).data.games.find(g => g.isPrimary).id;
      const sellerId = (await call(app.base, bob, 'GET', '/games')).data.games.find(g => g.isPrimary).id;

      const buyerBefore = await call(app.base, alice, 'GET', '/games/' + buyerId);
      const sellerBefore = await call(app.base, bob, 'GET', '/games/' + sellerId);

      const offer = await call(app.base, alice, 'POST', '/online/offers', {
        gameId: buyerId, recipientGameId: sellerId, resource: 'food', amount: 2, xp: 3
      });
      assert.equal(offer.status, 201);
      assert.equal(offer.data.offer.status, 'pending');

      const inbox = await call(app.base, bob, 'GET', '/online/offers?gameId=' + sellerId);
      assert.equal(inbox.data.offers.length, 1);
      assert.equal(inbox.data.offers[0].id, offer.data.offer.id);

      const accepted = await call(app.base, bob, 'POST', '/online/offers/' + offer.data.offer.id + '/respond',
        { gameId: sellerId, action: 'accept' });
      assert.equal(accepted.status, 200);
      assert.equal(accepted.data.status, 'accepted');

      const buyerAfter = await call(app.base, alice, 'GET', '/games/' + buyerId);
      const sellerAfter = await call(app.base, bob, 'GET', '/games/' + sellerId);
      assert.equal(buyerAfter.data.game.food, buyerBefore.data.game.food + 2);
      assert.equal(buyerAfter.data.game.xp, buyerBefore.data.game.xp - 3);
      assert.equal(sellerAfter.data.game.food, sellerBefore.data.game.food - 2);
      assert.equal(sellerAfter.data.game.xp, sellerBefore.data.game.xp + 3);

      assert.equal((await call(app.base, bob, 'POST', '/online/offers/' + offer.data.offer.id + '/respond',
        { gameId: sellerId, action: 'accept' })).data.error, 'OFFER_CLOSED');

      const declinedOffer = await call(app.base, alice, 'POST', '/online/offers', {
        gameId: buyerId, recipientGameId: sellerId, resource: 'water', amount: 1, xp: 1
      });
      const declineResult = await call(app.base, bob, 'POST', '/online/offers/' + declinedOffer.data.offer.id + '/respond',
        { gameId: sellerId, action: 'decline' });
      assert.equal(declineResult.data.status, 'declined');

      const cancelled = await call(app.base, alice, 'POST', '/online/offers', {
        gameId: buyerId, recipientGameId: sellerId, resource: 'water', amount: 1, xp: 1
      });
      const cancelResult = await call(app.base, alice, 'POST', '/online/offers/' + cancelled.data.offer.id + '/cancel',
        { gameId: buyerId });
      assert.equal(cancelResult.data.cancelled, true);
    });

    await t.test('deleting a game removes its tiles and events', async () => {
      // A practice board can be deleted freely; the active primary cannot (see the lifecycle tests).
      const made = await call(app.base, alice, 'POST', '/games', { name: 'Disposable' });
      const id = made.data.game.id;
      assert.equal(made.data.game.firstBoard, false);
      const del = await call(app.base, alice, 'DELETE', '/games/' + id);
      assert.equal(del.status, 200);
      const left = await db.query('SELECT COUNT(*)::int AS n FROM oasis_tiles WHERE game_id = $1;', [id]);
      assert.equal(left.rows[0].n, 0);
    });
  } finally {
    await app.close();
    await db.query('DELETE FROM users WHERE username = $1 OR username = $2;', [alice, bob]);
    await db.end();
  }
});

test('oasis routes: the primary board lifecycle (practice forever, archive, endless)', { skip: !DB_URL, timeout: 120000 }, async (t) => {
  const db = createDatabase({ env: { NEON_DB_URL: DB_URL } });
  await db.initialize();
  const suffix = randomBytes(4).toString('hex');
  const amir = 'oasis_amir_' + suffix;
  const neighbor = 'oasis_neighbor_' + suffix;
  await db.query('INSERT INTO users (username, password_hash) VALUES ($1, $2), ($3, $2);', [amir, 'x', neighbor]);
  const app = await startApp(db);

  try {
    let primary;
    let practice;

    await t.test('the first board is primary; every later board is practice, forever', async () => {
      primary = (await call(app.base, amir, 'POST', '/games', { name: 'Primary' })).data.game;
      practice = (await call(app.base, amir, 'POST', '/games', { name: 'Practice One' })).data.game;
      assert.equal(primary.firstBoard, true);
      assert.equal(practice.firstBoard, false);
      assert.equal(practice.wasPrimary, false);
    });

    await t.test('a practice board cannot send or receive aid, or give to the wonder', async () => {
      const neighborPrimary = (await call(app.base, neighbor, 'POST', '/games', { name: 'Neighbor Home' })).data.game;
      await call(app.base, neighbor, 'POST', '/online/listings', { gameId: neighborPrimary.id, open: true });

      const fromPractice = await call(app.base, amir, 'POST', '/games/' + practice.id + '/aid',
        { toGameId: neighborPrimary.id, resource: 'food', amount: 1 });
      assert.equal(fromPractice.status, 400);
      assert.equal(fromPractice.data.error, 'NOT_PRIMARY');

      const toPractice = await call(app.base, neighbor, 'POST', '/games/' + neighborPrimary.id + '/aid',
        { toGameId: practice.id, resource: 'food', amount: 1 });
      assert.equal(toPractice.status, 400, 'a practice board is never a valid aid target either');

      const wonderTry = await call(app.base, amir, 'POST', '/games/' + practice.id + '/wonder',
        { resource: 'materials', amount: 1 });
      assert.equal(wonderTry.status, 400);
      assert.equal(wonderTry.data.error, 'NOT_PRIMARY');
    });

    await t.test('a practice board never appears on the public leaderboard', async () => {
      await db.query('UPDATE oasis_games SET score = 99999 WHERE id = $1;', [practice.id]);
      const board = await call(app.base, amir, 'GET', '/leaderboard');
      assert.equal(board.data.entries.some(e => e.name === 'Practice One'), false);
    });

    await t.test('archive and endless are refused on a practice board, and on a board still in play', async () => {
      const onPractice = await call(app.base, amir, 'POST', '/games/' + practice.id + '/actions', { type: 'archive' });
      assert.equal(onPractice.status, 400);
      assert.equal(onPractice.data.error, 'NOT_PRIMARY');

      const tooSoon = await call(app.base, amir, 'POST', '/games/' + primary.id + '/actions', { type: 'archive' });
      assert.equal(tooSoon.status, 400);
      assert.equal(tooSoon.data.error, 'NOT_OVER');

      const tooSoonEndless = await call(app.base, amir, 'POST', '/games/' + primary.id + '/actions', { type: 'endless' });
      assert.equal(tooSoonEndless.status, 400);
      assert.equal(tooSoonEndless.data.error, 'NOT_WON');
    });

    await t.test('a primary still in play cannot be deleted, so the slot is only released by completing and archiving it', async () => {
      const del = await call(app.base, amir, 'DELETE', '/games/' + primary.id);
      assert.equal(del.status, 400);
      assert.equal(del.data.error, 'PRIMARY_IN_PLAY');
      const still = await call(app.base, amir, 'GET', '/games/' + primary.id);
      assert.equal(still.status, 200, 'the board is untouched');
    });

    await t.test('deleting the primary frees nothing automatically: no practice board is ever promoted', async () => {
      await forceStatus(db, primary.id, 'lost');
      const del = await call(app.base, amir, 'DELETE', '/games/' + primary.id);
      assert.equal(del.status, 200);

      const list = await call(app.base, amir, 'GET', '/games');
      assert.equal(list.data.games.every(g => !g.isPrimary), true, 'the slot stays empty; the surviving practice board did not inherit it');

      const createdNext = await call(app.base, amir, 'POST', '/games', { name: 'Reclaimed' });
      assert.equal(createdNext.data.game.firstBoard, true, 'the next created board claims the now-open slot');
      primary = createdNext.data.game;
    });

    await t.test('archiving a won primary releases the slot for a game created afterward, and only afterward', async () => {
      await forceStatus(db, primary.id, 'won');
      const beforeArchive = await call(app.base, amir, 'POST', '/games', { name: 'Too Early' });
      assert.equal(beforeArchive.data.game.firstBoard, false, 'created before the archive succeeds, so it stays practice forever');
      const tooEarlyId = beforeArchive.data.game.id;

      const archived = await call(app.base, amir, 'POST', '/games/' + primary.id + '/actions', { type: 'archive' });
      assert.equal(archived.status, 200);
      assert.equal(archived.data.game.status, 'archived');
      assert.equal(archived.data.game.firstBoard, false, 'archiving releases the slot');
      assert.equal(archived.data.game.wasPrimary, true, 'but the historical record is permanent');

      const stillArchived = await call(app.base, amir, 'POST', '/games/' + primary.id + '/actions', { type: 'end_season' });
      assert.equal(stillArchived.status, 400);
      assert.equal(stillArchived.data.error, 'GAME_OVER');

      const afterArchive = await call(app.base, amir, 'POST', '/games', { name: 'New Primary' });
      assert.equal(afterArchive.data.game.firstBoard, true, 'created after the archive, so it claims the now-open slot');

      const stillPracticeCheck = await call(app.base, amir, 'GET', '/games/' + tooEarlyId);
      assert.equal(stillPracticeCheck.data.game.firstBoard, false, 'the earlier board never retroactively becomes primary');
    });

    await t.test('going endless keeps the board primary and stops the old victory line from firing again', async () => {
      const newPrimaryId = (await call(app.base, amir, 'GET', '/games')).data.games.find(g => g.isPrimary).id;
      await forceStatus(db, newPrimaryId, 'won');
      const endless = await call(app.base, amir, 'POST', '/games/' + newPrimaryId + '/actions', { type: 'endless' });
      assert.equal(endless.status, 200);
      assert.equal(endless.data.game.status, 'active');
      assert.equal(endless.data.game.firstBoard, true, 'endless play stays the primary board');

      const keepsPlaying = await call(app.base, amir, 'POST', '/games/' + newPrimaryId + '/actions', { type: 'end_season' });
      assert.equal(keepsPlaying.status, 200);
      assert.notEqual(keepsPlaying.data.game.status, 'won', 'it must not immediately re-win at the old cutoff');

      // An endless board is just an ongoing primary board again: it cannot be archived while
      // still active, same as any other board in play. Only once it eventually ends (here,
      // simulated by a later collapse) does archiving become available once more.
      const tooSoonAgain = await call(app.base, amir, 'POST', '/games/' + newPrimaryId + '/actions', { type: 'archive' });
      assert.equal(tooSoonAgain.status, 400);
      assert.equal(tooSoonAgain.data.error, 'NOT_OVER');
      await forceStatus(db, newPrimaryId, 'lost', { endless: true });
      const canArchiveNow = await call(app.base, amir, 'POST', '/games/' + newPrimaryId + '/actions', { type: 'archive' });
      assert.equal(canArchiveNow.status, 200, 'once an endless run finally ends, it can be archived like any other finished board');
    });
  } finally {
    await app.close();
    await db.query('DELETE FROM users WHERE username = $1 OR username = $2;', [amir, neighbor]);
    await db.end();
  }
});
