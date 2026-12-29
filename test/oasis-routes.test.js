import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import express from 'express';
import { createDatabase } from '../database.js';
import { registerOasisRoutes } from '../oasis.js';

// Runs against a real PostgreSQL database. Set OASIS_TEST_DB_URL to enable.
const DB_URL = process.env.OASIS_TEST_DB_URL;

// Stand-in for authenticateToken: the test user comes from a header.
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

test('oasis routes: full game loop, ownership, validation, and concurrency', { skip: !DB_URL, timeout: 120000 }, async (t) => {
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
      assert.equal(created.data.game.xp, 100);

      const list = await call(app.base, alice, 'GET', '/games');
      assert.equal(list.data.games.length, 1);

      const read = await call(app.base, alice, 'GET', '/games/' + created.data.game.id);
      assert.equal(read.status, 200);
      assert.equal(read.data.game.id, created.data.game.id);
    });

    await t.test('actions persist across a fresh read', async () => {
      const list = await call(app.base, alice, 'GET', '/games');
      const id = list.data.games[0].id;
      const before = await call(app.base, alice, 'GET', '/games/' + id);
      const fertile = before.data.tiles.find(x => x.terrain === 'fertile' && !x.building);
      const built = await call(app.base, alice, 'POST', '/games/' + id + '/actions',
        { type: 'build', x: fertile.x, y: fertile.y, building: 'garden' });
      assert.equal(built.status, 200);
      assert.equal(built.data.tiles.find(x => x.x === fertile.x && x.y === fertile.y).building, 'garden');
      assert.equal(built.data.game.xp, before.data.game.xp - 8);

      const ended = await call(app.base, alice, 'POST', '/games/' + id + '/actions', { type: 'end_season' });
      assert.equal(ended.status, 200);
      assert.equal(ended.data.game.season, 2);
      assert.ok(ended.data.events.some(e => e.kind === 'harvest'));
    });

    await t.test('selling resources credits the site XP wallet', async () => {
      const id = (await call(app.base, alice, 'GET', '/games')).data.games[0].id;
      const before = await call(app.base, alice, 'GET', '/games/' + id);
      const sold = await call(app.base, alice, 'POST', '/games/' + id + '/actions',
        { type: 'trade', action: 'sell', resource: 'food', amount: 2 });
      assert.equal(sold.status, 200);
      assert.equal(sold.data.game.xp, before.data.game.xp + 2 * before.data.market.food.sell);
      const ledger = await db.query(
        "SELECT delta, kind FROM xp_ledger WHERE username = $1 AND kind = 'oasis_sale' ORDER BY id DESC LIMIT 1;",
        [alice]
      );
      assert.equal(ledger.rows[0].delta, 2 * before.data.market.food.sell);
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

    await t.test('online offers require a listed oasis and settle atomically', async () => {
      const buyerId = (await call(app.base, alice, 'GET', '/games')).data.games[0].id;
      // A player's first oasis is listed automatically. Later ones stay private until opened.
      const home = await call(app.base, bob, 'POST', '/games', { name: 'Home Oasis' });
      assert.equal(home.status, 201);
      const homeVisible = await call(app.base, alice, 'GET', '/online/games');
      assert.equal(homeVisible.data.games.some(g => g.id === home.data.game.id), true);
      const seller = await call(app.base, bob, 'POST', '/games', { name: 'Open Oasis' });
      assert.equal(seller.status, 201);
      const sellerId = seller.data.game.id;

      const hidden = await call(app.base, alice, 'GET', '/online/games');
      assert.equal(hidden.data.games.some(g => g.id === sellerId), false);
      const listed = await call(app.base, bob, 'POST', '/online/listings', { gameId: sellerId, open: true });
      assert.equal(listed.data.listed, true);
      const visible = await call(app.base, alice, 'GET', '/online/games');
      assert.equal(visible.data.games.some(g => g.id === sellerId), true);
      assert.equal(visible.data.games.some(g => g.id === buyerId), false);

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
      const accepted = await call(app.base, bob, 'POST', '/online/offers/' + offer.data.offer.id + '/respond', {
        gameId: sellerId, action: 'accept'
      });
      assert.equal(accepted.status, 200);
      assert.equal(accepted.data.status, 'accepted');

      const buyerAfter = await call(app.base, alice, 'GET', '/games/' + buyerId);
      const sellerAfter = await call(app.base, bob, 'GET', '/games/' + sellerId);
      assert.equal(buyerAfter.data.game.food, buyerBefore.data.game.food + 2);
      assert.equal(buyerAfter.data.game.xp, buyerBefore.data.game.xp - 3);
      assert.equal(sellerAfter.data.game.food, sellerBefore.data.game.food - 2);
      assert.equal(sellerAfter.data.game.xp, sellerBefore.data.game.xp + 3);
      assert.equal((await call(app.base, bob, 'POST', '/online/offers/' + offer.data.offer.id + '/respond', {
        gameId: sellerId, action: 'accept'
      })).data.error, 'OFFER_CLOSED');

      const declinedOffer = await call(app.base, alice, 'POST', '/online/offers', {
        gameId: buyerId, recipientGameId: sellerId, resource: 'water', amount: 1, xp: 1
      });
      const declineResult = await call(app.base, bob, 'POST', '/online/offers/' + declinedOffer.data.offer.id + '/respond', {
        gameId: sellerId, action: 'decline'
      });
      assert.equal(declineResult.data.status, 'declined');

      const cancelled = await call(app.base, alice, 'POST', '/online/offers', {
        gameId: buyerId, recipientGameId: sellerId, resource: 'water', amount: 1, xp: 1
      });
      const cancelResult = await call(app.base, alice, 'POST', '/online/offers/' + cancelled.data.offer.id + '/cancel', {
        gameId: buyerId
      });
      assert.equal(cancelResult.data.cancelled, true);
    });

    await t.test('deleting a game removes its tiles and events', async () => {
      const id = (await call(app.base, alice, 'GET', '/games')).data.games[0].id;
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
