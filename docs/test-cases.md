# Test cases

Run all automatic tests with `npm test` (16 tests).
`npx jest --coverage` also shows how much of the back-end code the tests run (89 % of the lines).

## Test data

- `tests/fixtures/forecast-berlin.json`: a 7-day forecast for Berlin in Open-Meteo's exact format.
  The values are sample data, chosen so the tests have interesting cases: rain until 15:00,
  a dry but windy afternoon, a calm sunny next day, and night hours.
- `tests/fixtures/geocoding-berlin.json`: a city-search answer with four places called Berlin.
- In the API tests, `fetch()` is replaced by a fake that returns these files (or a 503 error).
  The database is a temporary one in memory and is emptied before each test.

## Unit tests (`tests/scoring.test.js`)

| ID | Test case                                           | Expected result                       |  Result  |
| -- | --------------------------------------------------- | ------------------------------------- | -------- |
| U1 | Perfect hour for running (14 °C, dry, 10 km/h, day) | 100 points                            | ✅Pass   |
| U2 | Example from the concept: 21 °C, 30 % rain, 15 km/h | 78 points (−12 temperature, −10 rain) | ✅Pass   |
| U3 | 4 °C for running                                    | 84 points (4 °C too cold × 4)         | ✅Pass   |
| U4 | After dark: running / photo walk                    | 85 / 0 points                         | ✅Pass   |
| U5 | Best 2 hours in the scores [50, 60, 90, 95, 40]     | Positions 2–3, average 93             | ✅Pass   |
| U6 | Two equally good windows                            | The earlier one is chosen             | ✅Pass   |
| U7 | It is 14:45: the 14:00 hour has already begun       | The window starts at 15:00 or later   | ✅Pass   |

## API tests (`tests/api.test.js`, real HTTP requests with Supertest)

| ID | Request                                                    | Expected result                                             |  Result  |
| -- | ---------------------------------------------------------- | ----------------------------------------------------------- | -------- |
| I1 | `GET /api/cities?q=Berlin`                                 | 200, 4 places, the first is Berlin (DE)                     | ✅Pass   |
| I2 | `GET /api/cities?q=B`                                      | 400, and Open-Meteo is not asked                            | ✅Pass   |
| I3 | `GET /api/weather?lat&lon`                                 | 200: current weather, 24 hours, 7 days                      | ✅Pass   |
| I4 | The same weather request twice                             | Open-Meteo is asked only once (cache)                       | ✅Pass   |
| I5 | `lat=999`; no coordinates; `activity=swim`                 | 400 for each                                                | ✅Pass   |
| I6 | Open-Meteo answers with an error (503)                     | 502 with a clear message                                    | ✅Pass   |
| I7 | `GET /api/best-window?activity=run`                        | 48 scored hours; best time today 15:00–17:00, 100 points    | ✅Pass   |
| I8 | `activity=cycle`                                           | A different time: tomorrow 10:00–12:00 (today is too windy) | ✅Pass   |
| I9 | Saved cities: save, save again, list, delete, delete again | 201, 409, one city, 204, 404                                | ✅Pass   |

## Manual checks 

Checked by hand in desktop browser, and in phone. 

| ID  | Steps                             | Expected result                                      |  Result  |
| --- | --------------------------------- | ---------------------------------------------------- | -------- |
| M1  | Open the app, no saved cities     | Welcome text with “Try Berlin” buttons               | ✅Pass   |
| M2  | Type “Berl”, press Enter          | Suggestions appear; Enter opens the first city       | ✅Pass   |
| M3  | Search for “xyzxyz”               | “No city found” message                              | ✅Pass   |
| M4  | Choose a city                     | Weather, best time, 7 days; grey placeholders first  | ✅Pass   |
| M5  | Switch Run → Cycle → Photo walk   | Only the best-time card reloads and changes          | ✅Pass   |
| M6  | Hover over the score chart        | Tooltip with the hour's details                      | ✅Pass   |
| M7  | Click “Show all hours as a table” | Table of 48 hours; best 2 hours highlighted          | ✅Pass   |
| M8  | Switch °C → °F                    | All temperatures change, no new request              | ✅Pass   |
| M9  | Save a city, reload, remove it    | City stays after reload; removing works              | ✅Pass   |
| M10 | Block Open-Meteo, choose a city   | Error message with “Try again”                       | ✅Pass   |
| M11 | Narrow window, 1440 → 360 px      | No sideways scrolling; layout changes at 760/1100 px | ✅Pass   |
| M12 | Reload the page                   | Last city, unit and activity remembered              | ✅Pass   |

## Latest result of `npm test`

```
Test Suites: 2 passed, 2 total
Tests:       16 passed, 16 total
```
