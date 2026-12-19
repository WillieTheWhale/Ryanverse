-- Visitor counter: one row, starts at zero.
CREATE TABLE visits (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  count INTEGER NOT NULL DEFAULT 0
);
INSERT INTO visits (id, count) VALUES (1, 0);

-- Guest book: every entry waits as 'pending' until the owner approves it.
CREATE TABLE guestbook (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  message TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '',
  site TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX guestbook_status ON guestbook (status, id);
