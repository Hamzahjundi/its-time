// database.js
// Everything that touches the SQLite database: the saved cities (favourites)
// and a small cache that stores answers from the Open-Meteo API for a while.

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

// The database is a single file. The tests set DB_FILE to ':memory:' to get
// a temporary database that disappears when the tests end.
const DB_FILE = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'its-time.db');

if (DB_FILE !== ':memory:') {
  // The "data" folder is created the first time the app starts.
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
}

const db = new Database(DB_FILE);

// Creates the two tables if they do not exist yet. "IF NOT EXISTS" makes this
// safe to run every time the server starts.
db.exec(`
  CREATE TABLE IF NOT EXISTS favorites (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL,
    region     TEXT,
    country    TEXT,
    lat        REAL    NOT NULL,
    lon        REAL    NOT NULL,
    created_at TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (lat, lon)               -- the same place cannot be saved twice
  );

  CREATE TABLE IF NOT EXISTS weather_cache (
    cache_key  TEXT    PRIMARY KEY, -- e.g. "forecast:52.52,13.41"
    payload    TEXT    NOT NULL,    -- the Open-Meteo answer, stored as JSON text
    fetched_at INTEGER NOT NULL     -- when it was downloaded (milliseconds)
  );
`);
// One day in milliseconds.
const ONE_DAY = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------- favourites
// Returns all saved cities, oldest first.
function listFavorites() {
  return db.prepare('SELECT id, name, region, country, lat, lon FROM favorites ORDER BY id').all();
}
// Saves a city and returns it with its new id; a duplicate place gives a 409 error.
function addFavorite(city) {
  // Coordinates are rounded to 4 decimals (about 11 m), so tiny differences
  // cannot create two entries for the same place.
  const lat = Math.round(city.lat * 10000) / 10000;
  const lon = Math.round(city.lon * 10000) / 10000;

  try {
    // The ? placeholders are filled in by SQLite itself. User input is never
    // glued into the SQL text, so SQL injection is not possible.
    const result = db
      .prepare('INSERT INTO favorites (name, region, country, lat, lon) VALUES (?, ?, ?, ?, ?)')
      .run(city.name, city.region, city.country, lat, lon);
    return { id: result.lastInsertRowid, name: city.name, region: city.region, country: city.country, lat, lon };
  } catch (err) {
    // UNIQUE (lat, lon) was violated: this place is already saved -> 409 Conflict.
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      const conflict = new Error(`${city.name} is already in your saved cities.`);
      conflict.status = 409;
      throw conflict;
    }
    throw err;
  }
}
// Deletes a saved city; returns false if the id does not exist.
function removeFavorite(id) {
  const result = db.prepare('DELETE FROM favorites WHERE id = ?').run(id);
  return result.changes > 0; // false if no favourite had this id
}

// ---------------------------------------------------------------- cache

// Returns the stored answer if it is younger than maxAgeMs, otherwise null.
function readCache(key, maxAgeMs) {
  const row = db.prepare('SELECT payload, fetched_at FROM weather_cache WHERE cache_key = ?').get(key);
  if (row && Date.now() - row.fetched_at < maxAgeMs) {
    return JSON.parse(row.payload);
  }
  return null;
}
// Stores an Open-Meteo answer under a key, with the current time.
function writeCache(key, data) {
  // INSERT OR REPLACE overwrites an older copy that has the same key.
  db.prepare('INSERT OR REPLACE INTO weather_cache (cache_key, payload, fetched_at) VALUES (?, ?, ?)')
    .run(key, JSON.stringify(data), Date.now());
  // Copies older than a day are deleted, so the table does not keep growing.
  db.prepare('DELETE FROM weather_cache WHERE fetched_at < ?').run(Date.now() - ONE_DAY);
}

module.exports = { db, listFavorites, addFavorite, removeFavorite, readCache, writeCache };
