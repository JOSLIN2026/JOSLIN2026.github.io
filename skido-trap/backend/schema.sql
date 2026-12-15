PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS settings (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), node TEXT, checked INTEGER, synced INTEGER, error TEXT
);
INSERT OR IGNORE INTO settings(singleton) VALUES(1);
CREATE TABLE IF NOT EXISTS sessions (
 node TEXT NOT NULL, boot INTEGER NOT NULL, started INTEGER NOT NULL,
 PRIMARY KEY(node, boot)
);
CREATE TABLE IF NOT EXISTS readings (
 node TEXT NOT NULL, boot INTEGER NOT NULL, uptime INTEGER NOT NULL, ts INTEGER NOT NULL,
 air REAL, rh REAL, vpd REAL, water REAL, soil REAL, adc INTEGER, wet_index INTEGER,
 wet_minutes_24h INTEGER, wet INTEGER, validated INTEGER NOT NULL, probe TEXT NOT NULL, plate INTEGER NOT NULL,
 PRIMARY KEY(node, boot, uptime),
 FOREIGN KEY(node,boot) REFERENCES sessions(node,boot)
);
CREATE INDEX IF NOT EXISTS readings_time ON readings(node,ts DESC);
CREATE TABLE IF NOT EXISTS alerts (
 node TEXT NOT NULL, boot INTEGER NOT NULL, rule TEXT NOT NULL, started INTEGER NOT NULL,
 ts INTEGER NOT NULL, message TEXT NOT NULL, evidence TEXT NOT NULL,
 PRIMARY KEY(node,boot,rule,started)
);
