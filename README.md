# It's Time

## About

**It's Time** is a weather web app made by a student for the IU (International University) course
*Project: Java and Web Development (DLBCSPJWD01)*.

## What it does

You search for a city and see the weather. The app also checks the next 48 hours and tells you
the best 2 hours for a run, a bike ride or a photo walk.

- Search for a city (suggestions appear while you type)
- Current weather, the next 24 hours and the next 7 days
- **Best time to go:** every hour gets a score from 0 to 100 for the chosen activity, and the best 2 hours are highlighted
- Save cities (they are stored in a database)
- Switch between °C and °F
- Works on phone, tablet and desktop

## Why it is useful

A normal weather app shows numbers, and you have to work out yourself when it is a good time to go outside.
It's Time does this for you: it gives every hour a score from 0 to 100 and shows the best time straight away.

## Requirements

- [Node.js](https://nodejs.org) **22 or newer** (check with `node -v`). npm comes with Node.js.
- Git, to download the code
- An internet connection, for the weather data
- No API key, no account and no database server are needed

## Installation

```bash
git clone https://github.com/Hamzahjundi/its-time.git
cd its-time
npm install
```

## Configuration (optional)

The app works without any configuration. To change a setting, create a `.env` file
in the `its-time` folder by copying the example file:

```bash
# Windows (PowerShell)
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Then edit the values in `.env`. The app reads this file when it starts.

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `3000` | The port the server listens on. With `PORT=3001` the app runs at <http://localhost:3001>. |
| `DB_FILE` | `data/its-time.db` | Where the SQLite database file is stored. The folder is created automatically. |
| `OPEN_METEO_FORECAST_URL` | Open-Meteo forecast API | Only needed to point the app at a test server. |
| `OPEN_METEO_GEOCODING_URL` | Open-Meteo geocoding API | Only needed to point the app at a test server. |

The `.env` file is listed in `.gitignore`, so it is never uploaded to GitHub.
Environment variables set in the terminal work as well and take priority over the `.env` file.

## Running the app

```bash
npm start
```

Open <http://localhost:3000> in your browser (or the port you set in `.env`).
Stop the app with `Ctrl + C`.

## Running the tests

```bash
npm test
```

The tests run offline: they use sample Open-Meteo data from `tests/fixtures` and a temporary database in memory.

## How it is built

- **Front-end:** HTML, CSS and JavaScript (no framework), in `public/`
- **Back-end:** Node.js with Express, in `server/`
- **Database:** SQLite, for saved cities and a short-term cache
- **Weather data:** [Open-Meteo](https://open-meteo.com), used only by the back-end
- **Tests:** Jest and Supertest, in `tests/`

More details:

- [How the app works](docs/architecture.md): the files, the API and how the score is calculated
- [Test cases](docs/test-cases.md): all automatic tests and manual checks
- [Changes since the concept](docs/changes-from-concept.md): what changed after Phase 1 and why

## Help

| Problem | Fix |
|---|---|
| `npm install` fails | Check your Node.js version with `node -v`. It must be 22 or newer. |
| Port 3000 is already in use | Set `PORT=3001` in your `.env` file (see [Configuration](#configuration-optional)), then run `npm start` again. |
| "The weather service is not reachable" | Check your internet connection. |

## Credits

- Weather data: [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0)
- Font: Plus Jakarta Sans (SIL Open Font License)
- Icons: [Lucide](https://lucide.dev) (ISC License)

Made by Hamza Aljundi, IU International University of Applied Sciences, 2026
