import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';

export function createSessionAuth(db, secret) {
  return {
    async verify(token) {
      const decoded = jwt.verify(token, secret);
      const result = await db.query('SELECT auth_version FROM users WHERE username = $1;', [decoded.username]);
      if (!result.rows[0] || Number(result.rows[0].auth_version) !== Number(decoded.auth_version || 0))
        throw new Error('Session expired');
      return decoded;
    },
    sign(username, version) {
      return jwt.sign({ username, auth_version: Number(version || 0), jti: randomUUID() }, secret);
    },
  };
}
