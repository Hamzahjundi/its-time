// Unit tests for scoring.js: the score of single hours and the best-window search.
// Test IDs match docs/test-cases.md.
 
const { PROFILES, scoreHour, findBestWindow } = require('../server/scoring');
 
// A comfortable daytime hour for running. Each test changes only the values it needs.
function hour(changes) {
  return { tempC: 14, rainProb: 0, windKmh: 10, uv: 1, isDay: true, ...changes };
}
 
test('U1: ideal conditions score 100', () => {
  expect(scoreHour(hour({}), PROFILES.run)).toBe(100);
});
 
test('U2: example from the concept: 21 °C, 30 % rain, 15 km/h scores 78', () => {
  // temperature: 3 °C above 18 -> -12, rain: 10 points above 20 -> -10, wind: OK
  expect(scoreHour(hour({ tempC: 21, rainProb: 30, windKmh: 15 }), PROFILES.run)).toBe(78);
});
 
test('U3: 4 °C is 4 degrees too cold for running and scores 84', () => {
  // 4 degrees below the minimum of 8 °C: 4 x 4 = -16
  expect(scoreHour(hour({ tempC: 4 }), PROFILES.run)).toBe(84);
});
 
test('U4: after dark a run loses 15 points, a photo walk all 100', () => {
  // Same weather, only darkness changes: run -15, photo walk -100
  expect(scoreHour(hour({ isDay: false }), PROFILES.run)).toBe(85);
  expect(scoreHour(hour({ isDay: false }), PROFILES.photo)).toBe(0);
});
 
test('U5: the best window is the 2-hour block with the highest average', () => {
  // positions 2 and 3, counted from 0 (90 and 95), give the best average: 92.5, rounded to 93
  expect(findBestWindow([50, 60, 90, 95, 40])).toEqual({ start: 2, end: 4, average: 93 });
});
 
test('U6: if two windows are equally good, the earlier one wins', () => {
  // Blocks 0-1 and 3-4 both average 80; the window starting at 0 is kept.
  expect(findBestWindow([80, 80, 10, 80, 80]).start).toBe(0);
});
 
test('U7: a window never starts in an hour that has already begun', () => {
  // Without a limit, positions 0-1 (average 100) would win. With firstStart = 1
  // (the current hour has started), the best window is positions 1-2 (average 95).
  expect(findBestWindow([100, 100, 90, 0])).toEqual({ start: 0, end: 2, average: 100 });
  expect(findBestWindow([100, 100, 90, 0], 2, 1)).toEqual({ start: 1, end: 3, average: 95 });
});
