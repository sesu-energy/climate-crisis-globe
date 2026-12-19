-- The boards of the arcade: one line a place and name. own is a hash of the secret the player's browser keeps.
CREATE TABLE IF NOT EXISTS scores (pid TEXT NOT NULL, name TEXT NOT NULL, s INTEGER NOT NULL, g INTEGER NOT NULL, m TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL, own TEXT NOT NULL, PRIMARY KEY (pid, name));
CREATE INDEX IF NOT EXISTS scores_top ON scores (pid, s DESC, g DESC, t);
-- How many lines an address wrote on a day, under a salted hash of the address; rows older than two days are deleted.
CREATE TABLE IF NOT EXISTS quota (who TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (who, day));
