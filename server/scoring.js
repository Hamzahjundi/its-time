// scoring.js
// The core feature of It's Time: every forecast hour gets a score from 0 to 100
// for the chosen activity, and the best 2-hour window is picked.
//
// How a score is calculated:
//   Every hour starts with 100 points. Points are taken away for every
//   condition that is outside the comfortable range of the activity.
//   Example (running, daytime): 21 °C, 30 % rain chance, 15 km/h wind
//     temperature: 3 °C above 18      -> 3 x 4 = -12
//     rain:        10 points above 20 -> 10 x 1 = -10
//     wind:        below 20 km/h      ->          0
//     score = 100 - 12 - 10 = 78

// Comfortable conditions for each activity. All score limits are set here.
const PROFILES = {
  run:   { name: 'Running',    tempMin: 8,  tempMax: 18, maxRain: 20, maxWind: 20, maxUv: 6, darkPenalty: 15 },
  cycle: { name: 'Cycling',    tempMin: 10, tempMax: 22, maxRain: 15, maxWind: 15, maxUv: 7, darkPenalty: 20 },
  // A photo walk needs daylight, so a dark hour loses all its points.
  photo: { name: 'Photo walk', tempMin: 5,  tempMax: 24, maxRain: 30, maxWind: 30, maxUv: 8, darkPenalty: 100 },
};

// Points taken away per unit outside the comfortable range.
const PENALTY = {
  perDegree: 4,    // per °C below tempMin or above tempMax
  perRainPoint: 1, // per percentage point above maxRain
  perWindKmh: 2,   // per km/h above maxWind
  perUvPoint: 3,   // per UV index point above maxUv
};

// How many hours in a row form a "window".
const WINDOW_HOURS = 2;

// Rates one hour. "hour" looks like { tempC, rainProb, windKmh, uv, isDay }.
function scoreHour(hour, profile) {
  let points = 100;

  // Temperature: count the degrees below the minimum or above the maximum.
  if (hour.tempC < profile.tempMin) points -= (profile.tempMin - hour.tempC) * PENALTY.perDegree;
  if (hour.tempC > profile.tempMax) points -= (hour.tempC - profile.tempMax) * PENALTY.perDegree;

  // Rain, wind and UV: only the part above the limit counts.
  // Math.max(0, ...) turns "below the limit" (a negative number) into 0.
  points -= Math.max(0, hour.rainProb - profile.maxRain) * PENALTY.perRainPoint;
  points -= Math.max(0, hour.windKmh - profile.maxWind) * PENALTY.perWindKmh;
  points -= Math.max(0, hour.uv - profile.maxUv) * PENALTY.perUvPoint;

  // Darkness: a fixed penalty for hours after sunset.
  if (!hour.isDay) points -= profile.darkPenalty;

  // Keep the result between 0 and 100 and make it a whole number.
  return Math.round(Math.min(100, Math.max(0, points)));
}

// Finds the block of `size` hours in a row with the highest average score.
// `firstStart` is the earliest position a window may start at (see rankHours).
// Returns { start, end, average } (end is not included) or null.
function findBestWindow(scores, size = WINDOW_HOURS, firstStart = 0) {
  let best = null;

  // Try every possible start hour and compute the average of the next `size` hours.
  for (let start = firstStart; start + size <= scores.length; start++) {
    const block = scores.slice(start, start + size);
    const average = block.reduce((sum, score) => sum + score, 0) / size;

    // ">" and not ">=": if two windows are equally good, the earlier one stays.
    if (best === null || average > best.average) {
      best = { start, end: start + size, average };
    }
  }

  if (best) best.average = Math.round(best.average);
  return best; // null if there are fewer hours than the window size
}

// Turns a score into a word for the page.
function ratingFor(score) {
  if (score >= 80) return 'Great';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Fair';
  return 'Poor';
}

// Average of a list of numbers, rounded to one decimal.
function average(numbers) {
  return Math.round((numbers.reduce((sum, n) => sum + n, 0) / numbers.length) * 10) / 10;
}

// "2026-10-17T23:00" -> "2026-10-18T00:00". The time is treated as UTC only
// to do the maths; the text that comes out is the same local time + 1 hour.
function addOneHour(time) {
  const date = new Date(`${time}:00Z`);
  return new Date(date.getTime() + 60 * 60 * 1000).toISOString().slice(0, 16);
}

// Scores a list of hours and describes the best window, ready to send to the browser.
// The list starts with the current hour. If that hour has already begun
// (e.g. it is 14:45), the best window may only start at the next full hour,
// so the app never recommends a time that is partly in the past.
function rankHours(hours, activity, hourHasStarted = false) {
  const profile = PROFILES[activity];
  const scored = hours.map((hour) => ({ ...hour, score: scoreHour(hour, profile) }));

  const firstStart = hourHasStarted ? 1 : 0;
  const window = findBestWindow(scored.map((hour) => hour.score), WINDOW_HOURS, firstStart);
  if (!window) return { hours: scored, best: null };

  const inWindow = scored.slice(window.start, window.end);
  const lastHour = inWindow[inWindow.length - 1];

  return {
    hours: scored,
    best: {
      startIndex: window.start,
      endIndex: window.end,
      start: inWindow[0].time,
      // The window ends when the next hour begins (15:00 + 16:00 -> ends at 17:00).
      // At the very end of the forecast there is no next hour, so one hour is added.
      end: scored[window.end] ? scored[window.end].time : addOneHour(lastHour.time),
      score: window.average,
      rating: ratingFor(window.average),
      avgTempC: average(inWindow.map((hour) => hour.tempC)),
      maxRainProb: Math.max(...inWindow.map((hour) => hour.rainProb)),
      avgWindKmh: average(inWindow.map((hour) => hour.windKmh)),
    },
  };
}

module.exports = { PROFILES, scoreHour, findBestWindow, rankHours };
