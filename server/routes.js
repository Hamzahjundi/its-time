// routes.js
// The REST API of It's Time. Every route checks its input first, then uses
// weather.js, scoring.js or database.js, and sends JSON back.
//
//   GET    /api/cities?q=Berlin                         city search
//   GET    /api/weather?lat=52.52&lon=13.41             now, 24 hours, 7 days
//   GET    /api/best-window?lat=..&lon=..&activity=run  scored hours + best window
//   GET    /api/favorites                               list saved cities
//   POST   /api/favorites                               save a city
//   DELETE /api/favorites/:id                           remove a saved city

const express = require('express');
const weather = require('./weather');
const { PROFILES, rankHours } = require('./scoring');
const database = require('./database');

const router = express.Router();

// How far ahead the best window is searched.
const LOOKAHEAD_HOURS = 48;

// ---------------------------------------------------------------- input checks
// Input from the browser is always checked, because anyone can call the API directly.

// Creates an error that the error handler in server.js sends back as "400 Bad Request".
function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

// Values from the URL are always text, so they are turned into numbers here.
function readNumber(value, name, min, max) {
  const number = Number(value);
  // Number('') is 0, so empty values are checked separately.
  if (value === undefined || value === '' || !Number.isFinite(number) || number < min || number > max) {
    throw badRequest(`"${name}" must be a number between ${min} and ${max}.`);
  }
  return number;
}

function readCoordinates(source) {
  return {
    lat: readNumber(source.lat, 'lat', -90, 90),
    lon: readNumber(source.lon, 'lon', -180, 180),
  };
}

// Optional text (region, country): null if empty, error if too long.
function readOptionalText(value, name) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 100) {
    throw badRequest(`"${name}" must be text of at most 100 characters.`);
  }
  return value.trim();
}

// ---------------------------------------------------------------- weather routes

router.get('/cities', async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (query.length < 2 || query.length > 80) {
    throw badRequest('Please enter between 2 and 80 characters to search for a city.');
  }
  const results = await weather.searchCities(query);
  res.json({ results });
});

router.get('/weather', async (req, res) => {
  const { lat, lon } = readCoordinates(req.query);
  const raw = await weather.getForecast(lat, lon);
  res.json(weather.toWeather(raw));
});

router.get('/best-window', async (req, res) => {
  const { lat, lon } = readCoordinates(req.query);
  const activity = req.query.activity || 'run';
  // Only the keys of PROFILES are allowed: run, cycle, photo.
  if (!Object.keys(PROFILES).includes(activity)) {
    throw badRequest('"activity" must be one of: run, cycle, photo.');
  }

  const raw = await weather.getForecast(lat, lon);
  const hours = weather.getHours(raw, LOOKAHEAD_HOURS);
  // The current time is e.g. "2026-10-17T14:45". If it is not exactly on the hour,
  // the current hour has already started and is not offered as a start time.
  const hourHasStarted = !raw.current.time.endsWith(':00');
  const { hours: scoredHours, best } = rankHours(hours, activity, hourHasStarted);
  const profile = PROFILES[activity];

  res.json({
    activity,
    activityName: profile.name,
    // The limits are sent along, so the page can show how the scores are made.
    limits: { tempMin: profile.tempMin, tempMax: profile.tempMax, maxRain: profile.maxRain, maxWind: profile.maxWind, maxUv: profile.maxUv },
    best,
    hours: scoredHours,
  });
});

// ---------------------------------------------------------------- favourites routes

// Returns all saved cities from the database.
router.get('/favorites', (req, res) => {
  res.json({ favorites: database.listFavorites() });
});

// Saves a city. The JSON body contains name, region, country, lat and lon.
router.post('/favorites', (req, res) => {
  const body = req.body || {}; // an empty object if the request has no body
  // The name must be text; anything else (a number, a list) counts as missing.
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 1 || name.length > 100) {
    throw badRequest('"name" is required (at most 100 characters).');
  }

  const saved = database.addFavorite({
    name,
    region: readOptionalText(body.region, 'region'),
    country: readOptionalText(body.country, 'country'),
    ...readCoordinates(body), // adds the checked lat and lon
  });
  res.status(201).json(saved); // 201 = "Created"
});

// Deletes a saved city by its id, e.g. DELETE /api/favorites/3.
router.delete('/favorites/:id', (req, res) => {
  const id = Number(req.params.id); // the id from the address is text, e.g. "3"
  if (!Number.isInteger(id) || id < 1) {
    throw badRequest('The id must be a positive whole number.');
  }
  // removeFavorite returns false when no city had this id.
  if (!database.removeFavorite(id)) {
    const notFound = new Error(`There is no saved city with id ${id}.`);
    notFound.status = 404;
    throw notFound;
  }
  res.status(204).end(); // 204 = "No Content": deleted, nothing to send back
});

module.exports = router;
