export const schema = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
  timeout_until BIGINT DEFAULT 0, is_banned BOOLEAN DEFAULT false,
  roles TEXT NOT NULL DEFAULT '[]'
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_moderator BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_ip TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_bot BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS roles TEXT NOT NULL DEFAULT '[]';
ALTER TABLE users ADD COLUMN IF NOT EXISTS github_token TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS "GitHubTokenData" TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS "BotPasswordData" TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS "MailCredentialsData" TEXT;
CREATE TABLE IF NOT EXISTS mod_logs (
  id SERIAL PRIMARY KEY, mod_username TEXT NOT NULL, action_type TEXT NOT NULL,
  target_username TEXT, target_id INTEGER, reason TEXT, timestamp BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY, username TEXT NOT NULL, timestamp TEXT NOT NULL, content TEXT NOT NULL,
  is_deleted BOOLEAN DEFAULT false, deleted_by TEXT, sender TEXT, reply_to_id INTEGER
);
CREATE TABLE IF NOT EXISTS dms (
  id SERIAL PRIMARY KEY, username TEXT, sender TEXT NOT NULL, receiver TEXT NOT NULL, timestamp TEXT NOT NULL, content TEXT NOT NULL,
  is_deleted BOOLEAN DEFAULT false, deleted_by TEXT, reply_to_id INTEGER
);
CREATE TABLE IF NOT EXISTS dm_read_state (
  username TEXT NOT NULL, peer_username TEXT NOT NULL, last_read_id INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (username, peer_username)
);
CREATE TABLE IF NOT EXISTS chat_groups (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, owner TEXT NOT NULL,
  created_at BIGINT NOT NULL DEFAULT 0, is_deleted BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS chat_group_members (
  group_id INTEGER NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
  username TEXT NOT NULL, joined_at BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (group_id, username)
);
CREATE INDEX IF NOT EXISTS chat_group_members_username_idx ON chat_group_members (username);
CREATE TABLE IF NOT EXISTS chat_group_messages (
  id SERIAL PRIMARY KEY, group_id INTEGER NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
  username TEXT NOT NULL, sender TEXT NOT NULL, timestamp TEXT NOT NULL, content TEXT NOT NULL,
  is_deleted BOOLEAN DEFAULT false, deleted_by TEXT, reply_to_id INTEGER
);
CREATE INDEX IF NOT EXISTS chat_group_messages_group_idx ON chat_group_messages (group_id, id);
CREATE TABLE IF NOT EXISTS chat_group_read_state (
  username TEXT NOT NULL, group_id INTEGER NOT NULL, last_read_id INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (username, group_id)
);
CREATE TABLE IF NOT EXISTS karma (
  username TEXT PRIMARY KEY REFERENCES users(username) ON DELETE CASCADE,
  total INTEGER NOT NULL DEFAULT 0,
  updated_at BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS karma_events (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS karma_events_user_reason_time_idx ON karma_events (username, reason, created_at DESC);
CREATE TABLE IF NOT EXISTS xp_wallets (
  username TEXT PRIMARY KEY REFERENCES users(username) ON DELETE CASCADE,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  starter_locked INTEGER NOT NULL DEFAULT 0 CHECK (starter_locked >= 0),
  starter_unlock_at BIGINT NOT NULL DEFAULT 0,
  updated_at BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS xp_ledger (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  delta INTEGER NOT NULL CHECK (delta <> 0),
  kind TEXT NOT NULL,
  counterparty TEXT,
  note TEXT,
  tx_id TEXT,
  idempotency_key TEXT,
  created_at BIGINT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS xp_ledger_idem_idx ON xp_ledger (username, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS xp_ledger_user_time_idx ON xp_ledger (username, created_at DESC);
CREATE INDEX IF NOT EXISTS xp_ledger_tx_idx ON xp_ledger (tx_id) WHERE tx_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS xp_daily_grants (
  username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  grant_date DATE NOT NULL,
  granted_at BIGINT NOT NULL,
  PRIMARY KEY (username, grant_date)
);
CREATE TABLE IF NOT EXISTS xp_unlock_requests (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'approved', 'denied')),
  reviewed_by TEXT,
  review_note TEXT,
  created_at BIGINT NOT NULL,
  resolved_at BIGINT
);
CREATE UNIQUE INDEX IF NOT EXISTS xp_unlock_one_open_per_user ON xp_unlock_requests (username) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS xp_unlock_status_idx ON xp_unlock_requests (status, id);
CREATE TABLE IF NOT EXISTS xp_inventory (
  username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  acquired_at BIGINT NOT NULL,
  PRIMARY KEY (username, item_id)
);
CREATE TABLE IF NOT EXISTS site_launcher_sites (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  rpc_name TEXT NOT NULL DEFAULT '',
  open_mode TEXT NOT NULL DEFAULT 'iframe' CHECK (open_mode IN ('iframe', 'direct')),
  position INTEGER NOT NULL DEFAULT 0
);
ALTER TABLE site_launcher_sites ADD COLUMN IF NOT EXISTS rpc_name TEXT NOT NULL DEFAULT '';
INSERT INTO site_launcher_sites (id, name, description, url, rpc_name, open_mode, position) VALUES
  ('rekindle', 'ReKindle', 'Open ReKindle directly.', 'https://rekindle.ink/', 'ReKindle', 'direct', 0),
  ('readium', 'Readium', 'Readium in the launcher viewer.', 'https://readium.ink/', 'Readium!', 'iframe', 1)
ON CONFLICT (id) DO NOTHING;
CREATE TABLE IF NOT EXISTS casino_matches (
  id SERIAL PRIMARY KEY,
  game TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'open',
  creator TEXT NOT NULL,
  bet_amount INTEGER NOT NULL DEFAULT 0 CHECK (bet_amount >= 0),
  max_players INTEGER NOT NULL DEFAULT 2,
  state_json TEXT NOT NULL DEFAULT '{}',
  winner TEXT,
  idempotency_key TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  settled_at BIGINT
);
CREATE INDEX IF NOT EXISTS casino_matches_status_idx ON casino_matches (status, id DESC);
CREATE INDEX IF NOT EXISTS casino_matches_creator_idx ON casino_matches (creator, id DESC);
CREATE TABLE IF NOT EXISTS casino_match_players (
  match_id INTEGER NOT NULL REFERENCES casino_matches(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  seat INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'invited',
  accepted_at BIGINT,
  locked_amount INTEGER NOT NULL DEFAULT 0,
  result_delta INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (match_id, username)
);
CREATE INDEX IF NOT EXISTS casino_match_players_user_idx ON casino_match_players (username, match_id DESC);
CREATE TABLE IF NOT EXISTS ai_memory (
  id SERIAL PRIMARY KEY,
  subject TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  is_secret BOOLEAN NOT NULL DEFAULT false,
  author TEXT,
  created_at BIGINT NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS ai_memory_subject_content_idx ON ai_memory (subject, LOWER(content));
CREATE TABLE IF NOT EXISTS app_migrations (name TEXT PRIMARY KEY);
ALTER TABLE messages ADD COLUMN IF NOT EXISTS reply_to_id INTEGER;
ALTER TABLE dms ADD COLUMN IF NOT EXISTS reply_to_id INTEGER;
CREATE TABLE IF NOT EXISTS profiles (
  username TEXT PRIMARY KEY REFERENCES users(username) ON DELETE CASCADE, bio TEXT DEFAULT 'Being a human fahhh.', location TEXT DEFAULT 'Earth', avatar_emoji TEXT DEFAULT '👤'
);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS message_background TEXT NOT NULL DEFAULT 'none';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS display_badge TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS profile_images (
  username TEXT PRIMARY KEY REFERENCES users(username) ON DELETE CASCADE,
  image_data TEXT NOT NULL,
  "user" TEXT NOT NULL DEFAULT 'user'
);
ALTER TABLE profile_images ADD COLUMN IF NOT EXISTS "user" TEXT NOT NULL DEFAULT 'user';
CREATE TABLE IF NOT EXISTS pet_packs (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_by VARCHAR(255) NOT NULL,
  pack_data TEXT NOT NULL,
  date_release DATE NOT NULL DEFAULT CURRENT_DATE,
  is_official BOOLEAN NOT NULL DEFAULT false,
  version_root_id INTEGER,
  legacy_pet_id INTEGER
);
ALTER TABLE pet_packs ADD COLUMN IF NOT EXISTS name VARCHAR(255);
ALTER TABLE pet_packs ADD COLUMN IF NOT EXISTS created_by VARCHAR(255);
ALTER TABLE pet_packs ADD COLUMN IF NOT EXISTS pack_data TEXT;
ALTER TABLE pet_packs ADD COLUMN IF NOT EXISTS date_release DATE DEFAULT CURRENT_DATE;
ALTER TABLE pet_packs ADD COLUMN IF NOT EXISTS is_official BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE pet_packs ADD COLUMN IF NOT EXISTS version_root_id INTEGER;
ALTER TABLE pet_packs ADD COLUMN IF NOT EXISTS legacy_pet_id INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS pet_packs_legacy_pet_idx ON pet_packs (legacy_pet_id);
CREATE INDEX IF NOT EXISTS pet_packs_version_root_idx ON pet_packs (version_root_id);
CREATE INDEX IF NOT EXISTS pet_packs_creator_root_idx ON pet_packs (created_by, version_root_id);
ALTER TABLE pet_packs ADD COLUMN IF NOT EXISTS version_note TEXT;
ALTER TABLE pet_packs ADD COLUMN IF NOT EXISTS thumb TEXT;
ALTER TABLE pet_packs ADD COLUMN IF NOT EXISTS pet_count INTEGER;
CREATE TABLE IF NOT EXISTS pet_pack_installs (
  username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  pack_root_id INTEGER NOT NULL,
  version_id INTEGER NOT NULL,
  first_at BIGINT NOT NULL,
  last_at BIGINT NOT NULL,
  PRIMARY KEY (username, pack_root_id)
);
CREATE INDEX IF NOT EXISTS pet_pack_installs_root_idx ON pet_pack_installs (pack_root_id);
DELETE FROM pet_pack_installs i
 WHERE NOT EXISTS (SELECT 1 FROM pet_packs p WHERE p.id = i.pack_root_id);
CREATE TABLE IF NOT EXISTS screensaver_setups (
  id SERIAL PRIMARY KEY,
  owner_username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL DEFAULT 'My screensaver',
  description VARCHAR(240) NOT NULL DEFAULT '',
  data TEXT NOT NULL,
  published BOOLEAN NOT NULL DEFAULT false,
  source_id INTEGER,
  uses INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS screensaver_setups_owner_idx ON screensaver_setups (owner_username, published, updated_at DESC);
CREATE INDEX IF NOT EXISTS screensaver_setups_gallery_idx ON screensaver_setups (published, uses DESC, updated_at DESC);
UPDATE pet_pack_installs i SET version_id = i.pack_root_id
 WHERE NOT EXISTS (SELECT 1 FROM pet_packs p WHERE p.id = i.version_id)
   AND EXISTS (SELECT 1 FROM pet_packs p WHERE p.id = i.pack_root_id);
INSERT INTO pet_pack_installs (username, pack_root_id, version_id, first_at, last_at)
SELECT username, root_id,
       (array_agg(version_id ORDER BY last_at DESC))[1], MIN(first_at), MAX(last_at)
  FROM (
    SELECT i.username, COALESCE(p.version_root_id, p.id) AS root_id,
           i.version_id, i.first_at, i.last_at
      FROM pet_pack_installs i JOIN pet_packs p ON p.id = i.pack_root_id
     WHERE EXISTS (
       SELECT 1 FROM pet_pack_installs stale
       JOIN pet_packs child ON child.id = stale.pack_root_id
       WHERE child.version_root_id IS NOT NULL
     )
  ) installs
 GROUP BY username, root_id
ON CONFLICT (username, pack_root_id) DO UPDATE SET
  first_at = LEAST(pet_pack_installs.first_at, EXCLUDED.first_at),
  version_id = CASE WHEN EXCLUDED.last_at > pet_pack_installs.last_at THEN EXCLUDED.version_id ELSE pet_pack_installs.version_id END,
  last_at = GREATEST(pet_pack_installs.last_at, EXCLUDED.last_at);
DELETE FROM pet_pack_installs i USING pet_packs p
 WHERE p.id = i.pack_root_id AND p.version_root_id IS NOT NULL;
DO $$ BEGIN
  IF to_regclass('public.pets') IS NOT NULL THEN
    ALTER TABLE pets ADD COLUMN IF NOT EXISTS id SERIAL;
    ALTER TABLE pets ADD COLUMN IF NOT EXISTS is_official BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE pets ADD COLUMN IF NOT EXISTS version_root_id INTEGER;
    INSERT INTO pet_packs (name, created_by, pack_data, date_release, is_official, legacy_pet_id)
    SELECT p."pet-name", p."created-by",
           json_build_array(json_build_object('name', p."pet-name", 'pet_data', p."pet-data"))::text,
           COALESCE(p."date-release", CURRENT_DATE), COALESCE(p.is_official, false), p.id
      FROM pets p
     WHERE p.id IS NOT NULL AND p."pet-name" IS NOT NULL AND p."created-by" IS NOT NULL
       AND p."pet-data" IS NOT NULL
    ON CONFLICT (legacy_pet_id) DO NOTHING;
    UPDATE pet_packs older
       SET version_root_id = latest.id
      FROM pets old_pet
      JOIN pet_packs latest ON latest.legacy_pet_id = old_pet.version_root_id
     WHERE older.legacy_pet_id = old_pet.id AND old_pet.version_root_id IS NOT NULL;
    DROP TABLE pets;
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS topics (
  id SERIAL PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, username TEXT NOT NULL, timestamp TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS topic_messages (
  id SERIAL PRIMARY KEY, topic_slug TEXT NOT NULL, username TEXT NOT NULL, timestamp TEXT NOT NULL, content TEXT NOT NULL,
  is_deleted BOOLEAN DEFAULT false, deleted_by TEXT, sender TEXT
);
CREATE TABLE IF NOT EXISTS message_reactions (
  channel TEXT NOT NULL CHECK (channel IN ('public', 'dm', 'topic')),
  message_id INTEGER NOT NULL,
  username TEXT NOT NULL,
  reaction_code SMALLINT NOT NULL CHECK (reaction_code BETWEEN 1 AND 32767),
  PRIMARY KEY (channel, message_id, username)
);
ALTER TABLE message_reactions DROP CONSTRAINT IF EXISTS message_reactions_reaction_code_check;
ALTER TABLE message_reactions ADD CONSTRAINT message_reactions_reaction_code_check CHECK (reaction_code BETWEEN 1 AND 32767);
CREATE INDEX IF NOT EXISTS message_reactions_message_idx ON message_reactions (channel, message_id);
CREATE TABLE IF NOT EXISTS neighborhood_posts (
  id SERIAL PRIMARY KEY, username TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, timestamp TEXT NOT NULL,
  is_deleted BOOLEAN DEFAULT false, deleted_by TEXT, sender TEXT
);
CREATE TABLE IF NOT EXISTS neighborhood_comments (
  id SERIAL PRIMARY KEY, post_id INTEGER NOT NULL, username TEXT NOT NULL, content TEXT NOT NULL, timestamp TEXT NOT NULL,
  is_deleted BOOLEAN DEFAULT false, deleted_by TEXT, sender TEXT
);

ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_by TEXT;
ALTER TABLE dms ADD COLUMN IF NOT EXISTS deleted_by TEXT;
ALTER TABLE topic_messages ADD COLUMN IF NOT EXISTS deleted_by TEXT;
ALTER TABLE neighborhood_posts ADD COLUMN IF NOT EXISTS deleted_by TEXT;
ALTER TABLE neighborhood_comments ADD COLUMN IF NOT EXISTS deleted_by TEXT;

ALTER TABLE messages ADD COLUMN IF NOT EXISTS sender TEXT;
ALTER TABLE topic_messages ADD COLUMN IF NOT EXISTS sender TEXT;
ALTER TABLE neighborhood_posts ADD COLUMN IF NOT EXISTS sender TEXT;
ALTER TABLE neighborhood_comments ADD COLUMN IF NOT EXISTS sender TEXT;

ALTER TABLE dms ADD COLUMN IF NOT EXISTS username TEXT;



CREATE INDEX IF NOT EXISTS idx_messages_id_desc ON messages (id DESC);
CREATE INDEX IF NOT EXISTS idx_messages_username ON messages (username);
CREATE INDEX IF NOT EXISTS idx_topic_messages_slug_id ON topic_messages (topic_slug, id DESC);
CREATE INDEX IF NOT EXISTS idx_topic_messages_username ON topic_messages (username);
CREATE INDEX IF NOT EXISTS idx_dms_participants_id ON dms (sender, receiver, id DESC);
CREATE INDEX IF NOT EXISTS idx_dms_receiver_id ON dms (receiver, id DESC);
CREATE INDEX IF NOT EXISTS idx_profile_images_norm_username ON profile_images (LOWER(TRIM(LEADING '@' FROM username)));
CREATE INDEX IF NOT EXISTS idx_neighborhood_posts_id_desc ON neighborhood_posts (id DESC);
CREATE INDEX IF NOT EXISTS idx_neighborhood_posts_username_ts ON neighborhood_posts (username, timestamp);
CREATE INDEX IF NOT EXISTS idx_neighborhood_comments_post_id ON neighborhood_comments (post_id, id ASC);
CREATE INDEX IF NOT EXISTS idx_users_username ON users (username);

CREATE TABLE IF NOT EXISTS roles (
  role TEXT PRIMARY KEY,
  prefix TEXT NOT NULL,
  style TEXT NOT NULL,
  class TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 0
);
ALTER TABLE roles ADD COLUMN IF NOT EXISTS class TEXT;

CREATE TABLE IF NOT EXISTS banned_ips (
  ip TEXT PRIMARY KEY,
  banned_by TEXT NOT NULL,
  reason TEXT,
  timestamp BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_removal_proposals (
  id SERIAL PRIMARY KEY,
  target_username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  proposed_by TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  eligible_voters TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'approved', 'rejected')),
  created_at BIGINT NOT NULL,
  resolved_at BIGINT
);
CREATE UNIQUE INDEX IF NOT EXISTS admin_removal_one_open_per_target
  ON admin_removal_proposals (target_username) WHERE status = 'open';
CREATE TABLE IF NOT EXISTS admin_removal_votes (
  proposal_id INTEGER NOT NULL REFERENCES admin_removal_proposals(id) ON DELETE CASCADE,
  voter_username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  approve BOOLEAN NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (proposal_id, voter_username)
);

CREATE TABLE IF NOT EXISTS "portal-2d" (
  "level-id" SERIAL PRIMARY KEY,
  "level-name" VARCHAR(255) NOT NULL,
  "username" VARCHAR(100) NOT NULL,
  "level-data" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS portal2d_demos (
  id SERIAL PRIMARY KEY,
  username VARCHAR(100) NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  demo_name VARCHAR(100) NOT NULL,
  demo_data TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS portal2d_demos_owner_idx
  ON portal2d_demos (username, id DESC);

CREATE TABLE IF NOT EXISTS oasis_games (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  name VARCHAR(40) NOT NULL,
  seed INTEGER NOT NULL,
  season INTEGER NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  food INTEGER NOT NULL,
  water INTEGER NOT NULL,
  legacy_coins INTEGER NOT NULL DEFAULT 0,
  morale INTEGER NOT NULL,
  population INTEGER NOT NULL,
  skill_points INTEGER NOT NULL,
  forecast JSONB,
  last_disaster TEXT,
  status TEXT NOT NULL,
  first_board BOOLEAN NOT NULL DEFAULT false,
  updated_at BIGINT NOT NULL
);
ALTER TABLE oasis_games ADD COLUMN IF NOT EXISTS first_board BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS oasis_games_owner_idx
  ON oasis_games (owner, updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS oasis_games_one_first_board_idx
  ON oasis_games (owner) WHERE first_board;

CREATE TABLE IF NOT EXISTS oasis_tiles (
  game_id TEXT NOT NULL REFERENCES oasis_games(id) ON DELETE CASCADE,
  x INTEGER NOT NULL,
  y INTEGER NOT NULL,
  terrain TEXT NOT NULL,
  building TEXT,
  soil INTEGER NOT NULL,
  PRIMARY KEY (game_id, x, y)
);

CREATE TABLE IF NOT EXISTS oasis_skills (
  game_id TEXT NOT NULL REFERENCES oasis_games(id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL,
  PRIMARY KEY (game_id, skill_id)
);

CREATE TABLE IF NOT EXISTS oasis_events (
  id SERIAL PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES oasis_games(id) ON DELETE CASCADE,
  season INTEGER NOT NULL,
  kind TEXT NOT NULL,
  message TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS oasis_events_game_idx
  ON oasis_events (game_id, id DESC);

CREATE TABLE IF NOT EXISTS oasis_trades (
  id SERIAL PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES oasis_games(id) ON DELETE CASCADE,
  season INTEGER NOT NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  amount INTEGER NOT NULL,
  xp INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS oasis_trade_listings (
  game_id TEXT PRIMARY KEY REFERENCES oasis_games(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL
);
WITH first_games AS (
  SELECT DISTINCT ON (g.owner) g.id, g.owner
  FROM oasis_games g
  LEFT JOIN LATERAL (
    SELECT MIN(e.id) AS started_at
    FROM oasis_events e
    WHERE e.game_id = g.id AND e.kind = 'start'
  ) started ON true
  WHERE NOT EXISTS (
    SELECT 1 FROM oasis_games marked
    WHERE marked.owner = g.owner AND marked.first_board
  )
  ORDER BY g.owner, started.started_at NULLS LAST, g.updated_at, g.id
)
UPDATE oasis_games g SET first_board = true
FROM first_games f
WHERE f.id = g.id;
INSERT INTO oasis_trade_listings (game_id, created_at)
SELECT id, updated_at FROM oasis_games WHERE first_board
ON CONFLICT (game_id) DO NOTHING;

-- Primary-board lifecycle: exactly one board per owner can hold the primary slot
-- (first_board = true) at a time. was_primary is an immutable, one-way marker: it is set
-- true only at the moment a board claims an empty primary slot and is NEVER unset or set
-- true again later, so a board started as practice stays practice forever, and a retired
-- primary keeps its history after being archived. archived_at marks a frozen, read-only board.
ALTER TABLE oasis_games ADD COLUMN IF NOT EXISTS was_primary BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE oasis_games ADD COLUMN IF NOT EXISTS archived_at BIGINT;
UPDATE oasis_games SET was_primary = true WHERE first_board AND NOT was_primary;

CREATE TABLE IF NOT EXISTS oasis_trade_offers (
  id TEXT PRIMARY KEY,
  sender_game_id TEXT NOT NULL REFERENCES oasis_games(id) ON DELETE CASCADE,
  recipient_game_id TEXT NOT NULL REFERENCES oasis_games(id) ON DELETE CASCADE,
  resource TEXT NOT NULL CHECK (resource IN ('food', 'water')),
  amount INTEGER NOT NULL CHECK (amount BETWEEN 1 AND 20),
  xp INTEGER NOT NULL CHECK (xp > 0),
  currency TEXT NOT NULL DEFAULT 'xp' CHECK (currency = 'xp'),
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at BIGINT NOT NULL,
  responded_at BIGINT,
  CHECK (sender_game_id <> recipient_game_id)
);
ALTER TABLE oasis_trade_offers
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'xp';

-- Rename legacy currency fields without discarding existing values.
DO $oasis_currency_migration$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'oasis_games' AND column_name = 'coins')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'oasis_games' AND column_name = 'legacy_coins') THEN
    ALTER TABLE oasis_games RENAME COLUMN coins TO legacy_coins;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'oasis_trades' AND column_name = 'coins')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'oasis_trades' AND column_name = 'xp') THEN
    ALTER TABLE oasis_trades RENAME COLUMN coins TO xp;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'oasis_trade_offers' AND column_name = 'coins')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'oasis_trade_offers' AND column_name = 'xp') THEN
    ALTER TABLE oasis_trade_offers RENAME COLUMN coins TO xp;
  END IF;
END $oasis_currency_migration$;
ALTER TABLE oasis_games ADD COLUMN IF NOT EXISTS legacy_coins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE oasis_trades ADD COLUMN IF NOT EXISTS xp INTEGER NOT NULL DEFAULT 0;
UPDATE oasis_trade_offers SET currency = 'xp' WHERE currency <> 'xp';
ALTER TABLE oasis_trade_offers DROP CONSTRAINT IF EXISTS oasis_trade_offers_currency_check;
ALTER TABLE oasis_trade_offers ADD CONSTRAINT oasis_trade_offers_currency_check CHECK (currency = 'xp');

CREATE INDEX IF NOT EXISTS oasis_trade_offers_sender_idx
  ON oasis_trade_offers (sender_game_id, created_at DESC);
CREATE INDEX IF NOT EXISTS oasis_trade_offers_recipient_idx
  ON oasis_trade_offers (recipient_game_id, created_at DESC);

-- Oasis Steward depth update: materials, goods, richer per-game state, features, aid, and a community wonder.
ALTER TABLE oasis_games ADD COLUMN IF NOT EXISTS materials INTEGER NOT NULL DEFAULT 0;
ALTER TABLE oasis_games ADD COLUMN IF NOT EXISTS goods INTEGER NOT NULL DEFAULT 0;
ALTER TABLE oasis_games ADD COLUMN IF NOT EXISTS score INTEGER NOT NULL DEFAULT 0;
ALTER TABLE oasis_games ADD COLUMN IF NOT EXISTS extra JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE oasis_tiles ADD COLUMN IF NOT EXISTS feature TEXT;
CREATE INDEX IF NOT EXISTS oasis_games_score_idx
  ON oasis_games (score DESC);

CREATE TABLE IF NOT EXISTS oasis_aid (
  id SERIAL PRIMARY KEY,
  from_game_id TEXT NOT NULL,
  to_game_id TEXT NOT NULL,
  from_owner TEXT NOT NULL,
  resource TEXT NOT NULL CHECK (resource IN ('food', 'water', 'materials')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS oasis_aid_owner_time_idx
  ON oasis_aid (from_owner, created_at DESC);

CREATE TABLE IF NOT EXISTS oasis_wonders (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  goal INTEGER NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  completed_at BIGINT
);
INSERT INTO oasis_wonders (id, name, goal)
VALUES ('great_cistern', 'The Great Cistern', 1500)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS oasis_wonder_contrib (
  id SERIAL PRIMARY KEY,
  wonder_id TEXT NOT NULL REFERENCES oasis_wonders(id) ON DELETE CASCADE,
  owner TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  points INTEGER NOT NULL CHECK (points > 0),
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS oasis_wonder_contrib_owner_idx
  ON oasis_wonder_contrib (wonder_id, owner);

CREATE TABLE IF NOT EXISTS suggestions (
  id SERIAL PRIMARY KEY,
  date DATE NOT NULL,
  suggestions TEXT NOT NULL,
  username TEXT NOT NULL,
  admin_filter TEXT,
  completion BOOLEAN
);
CREATE TABLE IF NOT EXISTS suggestion_comments (
  id SERIAL PRIMARY KEY,
  suggestion_id INTEGER NOT NULL REFERENCES suggestions(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS suggestion_comments_suggestion_idx
  ON suggestion_comments (suggestion_id, id ASC);

CREATE TABLE IF NOT EXISTS doodle_scores (
  username TEXT PRIMARY KEY REFERENCES users(username) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score >= 0),
  updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS doodle_scores_rank_idx ON doodle_scores (score DESC, updated_at ASC);

CREATE TABLE IF NOT EXISTS whatbeatsrock_memory (
  previous_key TEXT NOT NULL,
  guess_key TEXT NOT NULL,
  canonical_key TEXT NOT NULL,
  beats BOOLEAN NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  PRIMARY KEY (previous_key, guess_key)
);
ALTER TABLE whatbeatsrock_memory ADD COLUMN IF NOT EXISTS canonical_key TEXT;
UPDATE whatbeatsrock_memory SET canonical_key = guess_key WHERE canonical_key IS NULL;
ALTER TABLE whatbeatsrock_memory ALTER COLUMN canonical_key SET NOT NULL;
CREATE TABLE IF NOT EXISTS whatbeatsrock_answer_people (
  previous_key TEXT NOT NULL,
  canonical_key TEXT NOT NULL,
  username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (previous_key, canonical_key, username)
);

CREATE TABLE IF NOT EXISTS wikipedia (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  html TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS github_changelog_cache (
  page INTEGER NOT NULL,
  per_page INTEGER NOT NULL,
  commits JSONB NOT NULL,
  expires_at BIGINT NOT NULL,
  PRIMARY KEY (page, per_page)
);
CREATE TABLE IF NOT EXISTS kobo_probe_reports (
  id BIGSERIAL PRIMARY KEY,
  user_agent TEXT NOT NULL,
  firmware_major INTEGER,
  firmware TEXT NOT NULL DEFAULT '',
  model_code TEXT NOT NULL DEFAULT '',
  page_path TEXT NOT NULL DEFAULT '/kobo/probe.html',
  viewport JSONB NOT NULL DEFAULT '{}'::jsonb,
  capabilities JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL
);
ALTER TABLE kobo_probe_reports
  ADD COLUMN IF NOT EXISTS page_path TEXT NOT NULL DEFAULT '/kobo/probe.html';
CREATE INDEX IF NOT EXISTS kobo_probe_reports_created_idx
  ON kobo_probe_reports (created_at DESC);
CREATE TABLE IF NOT EXISTS kobo_compat_events (
  id BIGSERIAL PRIMARY KEY,
  user_agent TEXT NOT NULL,
  firmware_major INTEGER,
  firmware TEXT NOT NULL DEFAULT '',
  model_code TEXT NOT NULL DEFAULT '',
  page_path TEXT NOT NULL DEFAULT '/',
  level TEXT NOT NULL CHECK (level IN ('error', 'warning')),
  code TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  line_number INTEGER,
  column_number INTEGER,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS kobo_compat_events_created_idx
  ON kobo_compat_events (created_at DESC);
`;

export const backfill = `
UPDATE messages SET sender = username WHERE sender IS NULL;
UPDATE topic_messages SET sender = username WHERE sender IS NULL;
UPDATE neighborhood_posts SET sender = username WHERE sender IS NULL;
UPDATE neighborhood_comments SET sender = username WHERE sender IS NULL;
UPDATE dms SET username = sender WHERE username IS NULL;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_migrations WHERE name = 'dm_read_state_baseline_v1') THEN
    INSERT INTO dm_read_state (username, peer_username, last_read_id)
    SELECT participant, peer, MAX(id)
    FROM (
      SELECT sender AS participant, receiver AS peer, id FROM dms
      UNION ALL
      SELECT receiver AS participant, sender AS peer, id FROM dms
    ) conversations
    GROUP BY participant, peer
    ON CONFLICT (username, peer_username) DO NOTHING;
    INSERT INTO app_migrations (name) VALUES ('dm_read_state_baseline_v1')
    ON CONFLICT (name) DO NOTHING;
  END IF;
END $$;
`;
