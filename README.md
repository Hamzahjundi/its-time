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

## Getting started

You need [Node.js](https://nodejs.org) 22 or newer and an internet connection. No API key is needed.

```bash
git clone https://github.com/Hamzahjundi/its-time.git
cd its-time
npm install
npm start
```

Open <http://localhost:3000> in your browser. Stop the app with `Ctrl + C`.

Run the tests with:

```bash
npm test
```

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
| Port 3000 is already in use | In PowerShell: `$env:PORT=3001; npm start` |
| "The weather service is not reachable" | Check your internet connection. |

## Credits

- Weather data: [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0)
- Font: Plus Jakarta Sans (SIL Open Font License)
- Icons: [Lucide](https://lucide.dev) (ISC License)

Made by Hamza Aljundi, IU International University of Applied Sciences, 2026
