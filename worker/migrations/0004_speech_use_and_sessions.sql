-- How much new speech each account has had made (Dec 2026, the security review): characters
-- sent to Google that day (days since 1970, UTC), so a stolen session can't run up the bill.
-- Lines already kept in the speech table cost nothing and aren't counted. A week is kept.
CREATE TABLE speech_use (
  space_id TEXT NOT NULL,
  day INTEGER NOT NULL,
  chars INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (space_id, day)
);

-- Sessions made before Nov 20 2026 were given a year; since then, 90 days renewed in use. An account now holds
-- 20, the ones furthest from lapsing, so an old one left on some device would outrank the ones in use: they
-- get 90 days from today like the rest. A device in use renews its own.
UPDATE sessions SET expires_at = MIN(expires_at, (CAST(strftime('%s', 'now') AS INTEGER) + 90 * 86400) * 1000);
