# Architecture

It's Time has three parts: the browser, the app's own back-end, and the data (Open-Meteo and SQLite).

```mermaid
flowchart LR
  subgraph Browser["Browser (public/)"]
    APP["app.js<br/>page state, clicks, search"]
    UI["ui.js<br/>draws the page"]
    API["api.js<br/>requests to the back-end"]
    APP --> UI
    APP --> API
  end

  subgraph Server["Back-end (server/) – Node.js + Express"]
    SRV["server.js<br/>starts Express, error handler"]
    R["routes.js<br/>6 endpoints + input checks"]
    W["weather.js<br/>Open-Meteo, cache, simpler data"]
    SC["scoring.js<br/>scores + best 2 hours"]
    DB["database.js<br/>SQLite: saved cities + cache"]
    SRV --> R
    R --> W
    R --> SC
    R --> DB
    W --> DB
  end

  SQL[("SQLite file<br/>data/its-time.db")]
  OM["Open-Meteo API<br/>city search + forecast"]

  API -- "JSON over HTTP" --> R
  W -- "HTTPS" --> OM
  DB -- "SQL" --> SQL
```

## What each file does

| Part      | File                    | Job                                       |
| --------- | ----------------------- | ----------------------------------------- |
| Page      | `public/index.html`     | Page structure                            |
| Page      | `public/css/styles.css` | Design and responsive layout              |
| Front-end | `public/js/app.js`      | Reacts to clicks and typing               |
| Front-end | `public/js/api.js`      | Sends requests to the back-end            |
| Front-end | `public/js/ui.js`       | Draws the page                            |
| API       | `server/server.js`      | Starts the app, reads `.env`, handles errors |
| API       | `server/routes.js`      | The 6 endpoints, input checks             |
| Weather   | `server/weather.js`     | Gets data from Open-Meteo, uses the cache |
| Scoring   | `server/scoring.js`     | Scores each hour, finds the best 2 hours  |
| Database  | `server/database.js`    | Saved cities and the cache (SQLite)       |

## API

| Request                                                 | Answer                                  |
| ------------------------------------------------------- | --------------------------------------- |
| `GET /api/cities?q=Berlin`                              | Cities with this name                   |
| `GET /api/weather?lat=52.52&lon=13.41`                  | Current weather, 24 hours, 7 days       |
| `GET /api/best-window?lat=52.52&lon=13.41&activity=run` | Scores and the best 2 hours             |
| `GET /api/favorites`                                    | Saved cities                            |
| `POST /api/favorites`                                   | Saves a city                            |
| `DELETE /api/favorites/:id`                             | Removes a saved city                    |

`activity` can be `run`, `cycle` or `photo`. Wrong input gets a 400 error.
If Open-Meteo can't be reached, the answer is a 502 error with a clear message.

## The score

The score is a rating made for this project. It shows how good an hour is for an activity, from 0 to 100.
**100 means every condition is in the comfortable range.** Every hour starts at 100 and loses points
for each condition outside the range:

|             | Running       | Cycling       | Photo walk    | Points lost        |
| ----------- | ------------- | ------------- | ------------- | ------------------ |
| Temperature | 8–18 °C       | 10–22 °C      | 5–24 °C       | 4 per °C outside   |
| Rain chance | up to 20 %    | up to 15 %    | up to 30 %    | 1 per % above      |
| Wind        | up to 20 km/h | up to 15 km/h | up to 30 km/h | 2 per km/h above   |
| UV index    | up to 6       | up to 7       | up to 8       | 3 per point above  |
| After dark  | −15           | −20           | −100          | fixed              |

| Score       | Rating |
| ----------- | ------ |
| 80 or more  | Great  |
| 60 or more  | Good   |
| 40 or more  | Fair   |
| below 40    | Poor   |

The best time is the 2 hours in a row with the highest average score. It always starts at a full hour
that has not begun yet (at 14:45 the earliest start is 15:00), so it is never partly in the past.

Example (running): 21 °C, 30 % rain chance, 15 km/h wind → 100 − 12 − 10 = **78 points**.
This is checked by unit test U2.

## One request, step by step

The user picks Berlin and the activity "Run":

1. `app.js` asks for `/api/weather` and `/api/best-window` at the same time.
2. `routes.js` checks `lat`, `lon` and `activity`.
3. `weather.js` looks in the cache (`database.js`). If there is no copy younger than 10 minutes,
   it asks Open-Meteo and saves the answer.
4. For the weather request, `weather.js` turns the data into: now, the next 24 hours, 7 days.
5. For the best-time request, `weather.js` takes the next 48 hours, and `scoring.js` scores them
   and finds the best 2 hours.
6. The answers go back as JSON, and `ui.js` draws the page.

Both requests use the same saved forecast, so Open-Meteo is asked only once per place every 10 minutes.

## Database tables

```sql
favorites     (id INTEGER PRIMARY KEY, name TEXT, region TEXT, country TEXT,
               lat REAL, lon REAL, created_at TEXT, UNIQUE (lat, lon))
weather_cache (cache_key TEXT PRIMARY KEY, payload TEXT /* JSON */, fetched_at INTEGER /* ms */)
```

## Design decisions

| Decision                         | Reason                                            |
| -------------------------------- | ------------------------------------------------- |
| Browser never calls Open-Meteo   | Required; data is checked and cached in one place |
| 5 back-end files, one job each   | Short files, one per part of the concept          |
| `server.js` starts only when run | Tests can load the app without a real server      |
| `DB_FILE` setting                | Tests use a temporary in-memory database          |
| Optional `.env` file             | Port and other settings without changing code (see README) |
| Times kept as text               | Lisbon's forecast shows Lisbon's time             |
| `textContent`, not `innerHTML`   | Text can never run as code (no XSS)               |
| `?` placeholders in SQL          | Input can't change a query (no SQL injection)     |
