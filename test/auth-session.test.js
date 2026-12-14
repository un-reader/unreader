import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createSessionAuth } from '../auth-session.js';

test('password version changes invalidate old and legacy tokens while the new session remains valid', async () => {
  let version = 0;
  const db = { query: async (_sql, [username]) => ({ rows: username === 'alice' ? [{ auth_version: version }] : [] }) };
  const auth = createSessionAuth(db, 'test-secret');
  const legacy = jwt.sign({ username: 'alice' }, 'test-secret');
  const first = auth.sign('alice', version);
  const second = auth.sign('alice', version);
  assert.notEqual(first, second);
  await auth.verify(legacy);
  await auth.verify(first);
  version++;
  await assert.rejects(auth.verify(first), /Session expired/);
  await assert.rejects(auth.verify(second), /Session expired/);
  await assert.rejects(auth.verify(legacy), /Session expired/);
  assert.equal((await auth.verify(auth.sign('alice', version))).username, 'alice');
  await assert.rejects(auth.verify(auth.sign('deleted', version)), /Session expired/);
});
