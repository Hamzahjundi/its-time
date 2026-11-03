// weather.js
// The only file that talks to the Open-Meteo API. It downloads the data,
// keeps a copy in the cache and converts it into the simple format the
// front-end uses. The browser never calls Open-Meteo directly.

const { readCache, writeCache } = require('./database');

// Open-Meteo is free and needs no API key. The URLs can be changed with
// environment variables, for example to point the app at a test server.
const FORECAST_URL = process.env.OPEN_METEO_FORECAST_URL || 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_URL = process.env.OPEN_METEO_GEOCODING_URL || 'https://geocoding-api.open-meteo.com/v1/search';

const TIMEOUT_MS = 8000;                       // requests to Open-Meteo stop after 8 seconds
const FORECAST_MAX_AGE = 10 * 60 * 1000;       // forecasts stay in the cache for 10 minutes
const GEOCODING_MAX_AGE = 24 * 60 * 60 * 1000; // city searches stay in the cache for 24 hours

// Open-Meteo describes the weather with WMO code numbers (e.g. 61 = light rain).
// This table turns a code into a label and the name of an icon in public/assets/icons.svg.
const WEATHER_CODES = {
  0: ['Clear sky', 'clear'],
  1: ['Mainly clear', 'mostly-clear'],
  2: ['Partly cloudy', 'partly-cloudy'],
  3: ['Overcast', 'cloudy'],
  45: ['Fog', 'fog'],
  48: ['Freezing fog', 'fog'],
  51: ['Light drizzle', 'drizzle'],
  53: ['Drizzle', 'drizzle'],
  55: ['Heavy drizzle', 'drizzle'],
  56: ['Freezing drizzle', 'drizzle'],
  57: ['Freezing drizzle', 'drizzle'],
  61: ['Light rain', 'rain'],
  63: ['Rain', 'rain'],
  65: ['Heavy rain', 'rain'],
  66: ['Freezing rain', 'rain'],
  67: ['Freezing rain', 'rain'],
  71: ['Light snow', 'snow'],
  73: ['Snow', 'snow'],
  75: ['Heavy snow', 'snow'],
  77: ['Snow grains', 'snow'],
  80: ['Light showers', 'rain'],
  81: ['Showers', 'rain'],
  82: ['Heavy showers', 'rain'],
  85: ['Snow showers', 'snow'],
  86: ['Heavy snow showers', 'snow'],
  95: ['Thunderstorm', 'storm'],
  96: ['Thunderstorm with hail', 'storm'],
  99: ['Thunderstorm with hail', 'storm'],
};

// These icons have a night version with a moon instead of a sun.
const NIGHT_ICONS = ['clear', 'mostly-clear', 'partly-cloudy'];
// Turns a weather code into a label and an icon name (night icons after sunset).
function describeWeather(code, isDay) {
  const [label, icon] = WEATHER_CODES[code] || ['Unknown', 'cloudy'];
  const useNightIcon = !isDay && NIGHT_ICONS.includes(icon);
  return { label, icon: useNightIcon ? `${icon}-night` : icon };
}

// Downloads JSON from Open-Meteo. Any problem becomes an error with status 502
// ("Bad Gateway": the service behind this server failed).
async function fetchJson(url) {
  let response;
  try {
    // AbortSignal.timeout cancels the request if it takes longer than 8 seconds.
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    throw serviceError(`Open-Meteo could not be reached: ${err.message}`);
  }
  if (!response.ok) {
    throw serviceError(`Open-Meteo answered with status ${response.status}`);
  }
  return response.json();
}
// Creates the friendly 502 error and writes the technical details to the server log.
function serviceError(details) {
  console.warn('[open-meteo]', details); // the technical details only go to the server log
  const err = new Error('The weather service is not reachable right now. Please try again in a minute.');
  err.status = 502;
  return err;
}

// ---------------------------------------------------------------- city search
// Searches places by name (Open-Meteo geocoding); results are cached for 24 hours.
async function searchCities(query) {
  const key = `geo:${query.toLowerCase()}`;
  let data = readCache(key, GEOCODING_MAX_AGE);

  if (!data) {
    const params = new URLSearchParams({ name: query, count: 6, language: 'en', format: 'json' });
    data = await fetchJson(`${GEOCODING_URL}?${params}`);
    writeCache(key, data);
  }

  // Only the fields the front-end needs are kept. "results" is missing when nothing was found.
  return (data.results || []).map((place) => ({
    name: place.name,
    region: place.admin1 || null,
    country: place.country || null,
    countryCode: place.country_code || null,
    lat: place.latitude,
    lon: place.longitude,
  }));
}

// ---------------------------------------------------------------- forecast

// Gets the 7-day forecast for a place. One call gives everything that both the
// weather endpoint and the best-window endpoint need.
async function getForecast(lat, lon) {
  // Coordinates rounded to 2 decimals (about 1 km), so nearby requests share a cache entry.
  const key = `forecast:${lat.toFixed(2)},${lon.toFixed(2)}`;
  let data = readCache(key, FORECAST_MAX_AGE);

  if (!data) {
    const params = new URLSearchParams({
      latitude: lat.toFixed(4),
      longitude: lon.toFixed(4),
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
      hourly: 'temperature_2m,precipitation_probability,wind_speed_10m,uv_index,weather_code,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset',
      timezone: 'auto', // all times come back in the city's local time
      forecast_days: 7,
    });
    data = await fetchJson(`${FORECAST_URL}?${params}`);
    writeCache(key, data);
  }
  return data;
}

// Rounds to one decimal place.
const round1 = (value) => Math.round(value * 10) / 10;

// Open-Meteo sends "parallel arrays": one list per value (all temperatures,
// all rain chances, ...). This turns them into a list of hour objects,
// starting with the current hour.
function getHours(raw, count) {
  const h = raw.hourly;
  // The current time is e.g. "2026-10-17T14:45"; the matching hour is "2026-10-17T14:00".
  const nowHour = `${raw.current.time.slice(0, 13)}:00`;
  const start = Math.max(0, h.time.indexOf(nowHour));
  const end = Math.min(start + count, h.time.length);

  const hours = [];
  for (let i = start; i < end; i++) {
    hours.push({
      time: h.time[i],
      tempC: round1(h.temperature_2m[i]),
      rainProb: h.precipitation_probability[i] ?? 0, // "?? 0" uses 0 when the value is missing
      windKmh: round1(h.wind_speed_10m[i]),
      uv: round1(h.uv_index[i] ?? 0),
      isDay: h.is_day[i] === 1,
      code: h.weather_code[i],
    });
  }
  return hours;
}

// Builds the answer of GET /api/weather: now, the next 24 hours and 7 days.
function toWeather(raw) {
  const current = raw.current;
  const daily = raw.daily;
  const isDay = current.is_day === 1;

  return {
    timezone: raw.timezone,
    current: {
      time: current.time,
      tempC: round1(current.temperature_2m),
      feelsLikeC: round1(current.apparent_temperature),
      humidity: current.relative_humidity_2m,
      windKmh: round1(current.wind_speed_10m),
      ...describeWeather(current.weather_code, isDay), // adds "label" and "icon"
    },
    hourly: getHours(raw, 24).map((hour) => ({
      time: hour.time,
      tempC: hour.tempC,
      rainProb: hour.rainProb,
      icon: describeWeather(hour.code, hour.isDay).icon,
    })),
    daily: daily.time.map((date, i) => ({
      date,
      minC: round1(daily.temperature_2m_min[i]),
      maxC: round1(daily.temperature_2m_max[i]),
      rainProb: daily.precipitation_probability_max[i] ?? 0,
      sunset: daily.sunset[i],
      ...describeWeather(daily.weather_code[i], true),
    })),
  };
}

module.exports = { searchCities, getForecast, getHours, toWeather };
