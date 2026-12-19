-- What the counter and the guest book need to tell one visitor from another without keeping anyone's address.
-- Read notes/api.md, "What is stored", before changing this.

-- One salt per UTC day. A visitor is known only as HMAC-SHA-256(salt of the day, address), cut to 128 bits.
-- A salt is deleted two days after its day; from then on its hashes can no longer be tied to any address.
CREATE TABLE salts (
  day  TEXT PRIMARY KEY,           -- 'YYYY-MM-DD', UTC
  salt TEXT NOT NULL               -- 32 random bytes as hex
);

-- Short-lived marks behind every limit. One row per event; a row is deleted once `until` has passed.
--   'visit'  this visitor was counted                     (holds 30 minutes)
--   'sign'   this visitor signed the guest book           (3 in an hour)
--   'fail'   this visitor sent a wrong admin token        (5 in 15 minutes)
CREATE TABLE marks (
  kind  TEXT    NOT NULL CHECK (kind IN ('visit','sign','fail')),
  hash  TEXT    NOT NULL,          -- 32 hex characters, never an address
  until INTEGER NOT NULL,          -- unix time in seconds
  ref   TEXT    NOT NULL DEFAULT ''  -- 'sign' and 'fail': a random id, so that the request that wrote a mark can find it again
);
CREATE INDEX marks_lookup ON marks (kind, hash, until);
CREATE INDEX marks_until ON marks (until);
