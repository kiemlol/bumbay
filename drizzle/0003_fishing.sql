-- Each specimen is an immutable server receipt. Store hundredths of a kg
-- so the bag and the record for the same specimen always agree.
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS bay_catches (
  id INTEGER PRIMARY KEY,
  cast_id TEXT NOT NULL UNIQUE,
  account TEXT NOT NULL,
  species INTEGER NOT NULL CHECK(species BETWEEN 0 AND 10),
  cm INTEGER NOT NULL CHECK(cm BETWEEN 14 AND 198),
  weight INTEGER NOT NULL CHECK(weight > 0),
  rod INTEGER NOT NULL CHECK(rod BETWEEN 0 AND 3),
  zone TEXT NOT NULL CHECK(zone IN ('lake','port')),
  area INTEGER NOT NULL CHECK(area BETWEEN 0 AND 3),
  period INTEGER NOT NULL CHECK(period BETWEEN 0 AND 3),
  sky INTEGER NOT NULL CHECK(sky BETWEEN 0 AND 2),
  landed INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS bay_catches_account ON bay_catches(account, id);

CREATE TABLE IF NOT EXISTS bay_fish_records (
  account TEXT NOT NULL,
  species INTEGER NOT NULL,
  total INTEGER NOT NULL,
  cm INTEGER NOT NULL,
  weight INTEGER NOT NULL,
  best_id INTEGER NOT NULL REFERENCES bay_catches(id),
  PRIMARY KEY (account, species)
) STRICT;

-- One statement commits both changes or neither. A retried insert does
-- not fire this trigger. Ties retain the first record like the local bag.
CREATE TRIGGER IF NOT EXISTS bay_catch_record AFTER INSERT ON bay_catches
BEGIN
  INSERT INTO bay_fish_records(account,species,total,cm,weight,best_id)
  VALUES(NEW.account,NEW.species,1,NEW.cm,NEW.weight,NEW.id)
  ON CONFLICT(account,species) DO UPDATE SET
    total = total + 1,
    best_id = CASE WHEN NEW.cm > cm THEN NEW.id ELSE best_id END,
    weight = CASE WHEN NEW.cm > cm THEN NEW.weight ELSE weight END,
    cm = max(cm,NEW.cm);
END;
COMMIT;
