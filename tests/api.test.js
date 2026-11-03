// Integration tests: real HTTP requests to the app with Supertest.
// Open-Meteo is replaced by a fake fetch() that returns the sample files in
// tests/fixtures, so the tests work offline and always see the same weather.
// Test IDs (I1, I2, ...) match docs/test-cases.md.
 
// A temporary in-memory database is used. This must happen before the app is loaded.
process.env.DB_FILE = ':memory:';
 
const request = require('supertest');
const app = require('../server/server');
const { db } = require('../server/database');
// Sample answers for Berlin in Open-Meteo's exact format, used instead of the real service.
const forecast = require('./fixtures/forecast-berlin.json');
const geocoding = require('./fixtures/geocoding-berlin.json');
 
// Berlin's coordinates as they appear in the sample files.
const BERLIN = 'lat=52.52437&lon=13.41053';
 
// Replaces fetch() with a fake that answers like Open-Meteo would.
// With { fail: true } it answers like a broken service (status 503).
function fakeOpenMeteo({ fail = false } = {}) {
  return jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
    if (fail) return new Response('Service Unavailable', { status: 503 });
    const body = String(url).includes('geocoding') ? geocoding : forecast;
    return new Response(JSON.stringify(body), { status: 200 });
  });
}
 
let fetchMock;
 
beforeEach(() => {
  db.exec('DELETE FROM favorites; DELETE FROM weather_cache'); // every test starts with empty tables
  fetchMock = fakeOpenMeteo();
  jest.spyOn(console, 'warn').mockImplementation(() => {}); // warnings are hidden to keep the test output clean
});
 
// After each test, the real fetch() and console.warn are back.
afterEach(() => jest.restoreAllMocks());
 
test('I1: city search returns matching places', async () => {
  const res = await request(app).get('/api/cities?q=Berlin');
  expect(res.status).toBe(200);
  expect(res.body.results).toHaveLength(4);
  expect(res.body.results[0]).toMatchObject({ name: 'Berlin', countryCode: 'DE' });
});
 
test('I2: a search text with 1 letter is rejected without calling Open-Meteo', async () => {
  const res = await request(app).get('/api/cities?q=B');
  expect(res.status).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
});
 
test('I3: weather returns now, 24 hours and 7 days in our own format', async () => {
  const res = await request(app).get(`/api/weather?${BERLIN}`);
  expect(res.status).toBe(200);
  expect(res.body.current).toMatchObject({ time: '2026-10-17T14:45', label: 'Light drizzle' });
  expect(res.body.hourly).toHaveLength(24);
  expect(res.body.daily).toHaveLength(7);
});
 
test('I4: a second request is answered from the cache', async () => {
  await request(app).get(`/api/weather?${BERLIN}`);
  await request(app).get(`/api/weather?${BERLIN}`);
  expect(fetchMock).toHaveBeenCalledTimes(1); // Open-Meteo was asked only once
});
 
test('I5: invalid input is rejected with 400', async () => {
  expect((await request(app).get('/api/weather?lat=999&lon=13')).status).toBe(400);
  expect((await request(app).get('/api/weather')).status).toBe(400);
  expect((await request(app).get(`/api/best-window?${BERLIN}&activity=swim`)).status).toBe(400);
});
 
test('I6: if Open-Meteo is down, the user gets a friendly 502 error', async () => {
  // The normal fake is replaced by one that fails.
  jest.restoreAllMocks();
  fakeOpenMeteo({ fail: true });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const res = await request(app).get(`/api/weather?${BERLIN}`);
  expect(res.status).toBe(502);
  expect(res.body.error).toMatch(/not reachable/);
});
 
test('I7: best window for running: 48 scored hours, today 15:00–17:00', async () => {
  const res = await request(app).get(`/api/best-window?${BERLIN}&activity=run`);
  expect(res.status).toBe(200);
  expect(res.body.hours).toHaveLength(48);
  expect(res.body.best).toMatchObject({ start: '2026-10-17T15:00', end: '2026-10-17T17:00', score: 100 });
  expect(res.body.limits).toMatchObject({ maxUv: 6 }); // the UV limit is sent to the page too
});
 
test('I8: cycling gives a different window, because today is too windy', async () => {
  const res = await request(app).get(`/api/best-window?${BERLIN}&activity=cycle`);
  expect(res.body.best).toMatchObject({ start: '2026-10-18T10:00', end: '2026-10-18T12:00' });
});
 
test('I9: favourites: save, refuse a duplicate, list, delete', async () => {
  const city = { name: 'Berlin', region: 'Land Berlin', country: 'Germany', lat: 52.52437, lon: 13.41053 };
 
  const saved = await request(app).post('/api/favorites').send(city);
  expect(saved.status).toBe(201);
 
  const duplicate = await request(app).post('/api/favorites').send(city);
  expect(duplicate.status).toBe(409);
 
  const list = await request(app).get('/api/favorites');
  expect(list.body.favorites).toHaveLength(1);
 
  expect((await request(app).delete(`/api/favorites/${saved.body.id}`)).status).toBe(204);
  // The second delete of the same id finds nothing: 404.
  expect((await request(app).delete(`/api/favorites/${saved.body.id}`)).status).toBe(404);
});
