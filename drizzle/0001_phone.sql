CREATE TABLE IF NOT EXISTS phone_data (
  id TEXT PRIMARY KEY, revision INTEGER NOT NULL, changed INTEGER NOT NULL, doc TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS phone_mail (
  id TEXT PRIMARY KEY, sender TEXT NOT NULL, recipient TEXT NOT NULL, sent INTEGER NOT NULL, seen INTEGER NOT NULL, doc TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS phone_sent ON phone_mail(sender,sent);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS phone_received ON phone_mail(recipient,sent);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS phone_media (
  id TEXT NOT NULL, part INTEGER NOT NULL, owner TEXT NOT NULL, audience TEXT NOT NULL, data TEXT NOT NULL,
  PRIMARY KEY (id,part)
);
