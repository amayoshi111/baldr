CREATE TABLE paints (
  id INTEGER PRIMARY KEY,
  maker TEXT NOT NULL,
  series TEXT NOT NULL DEFAULT '',
  code TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  memo TEXT NOT NULL DEFAULT '',
  photo_key TEXT,
  purchased_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  UNIQUE (maker, series, code, name)
);
