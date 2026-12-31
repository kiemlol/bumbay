-- Additive, repeatable migration. Do not rewrite garage:* rows or reprice old sales.
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS bay_wardrobe (
  account TEXT PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  pet INTEGER NOT NULL DEFAULT 0 CHECK (pet >= 0),
  outfits TEXT NOT NULL CHECK (json_valid(outfits) AND json_type(outfits) = 'array'),
  changed INTEGER NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS bay_grants (
  account TEXT NOT NULL,
  item TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('free','shop','event','limited')),
  reference TEXT,
  acquired INTEGER NOT NULL,
  PRIMARY KEY (account, item),
  FOREIGN KEY (account) REFERENCES bay_wardrobe(account)
) WITHOUT ROWID;
COMMIT;
