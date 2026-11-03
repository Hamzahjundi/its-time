# Changes compared with the concept (Phase 1)

The idea, the architecture and the technology stayed the same:
HTML, CSS and JavaScript without a framework, Node.js with Express, SQLite (better-sqlite3), Open-Meteo, Jest and Supertest.
The six planned endpoints were built as planned. Some details changed while building:

| # | Change                                                   | Why                                                         |
| - | -------------------------------------------------------- | ----------------------------------------------------------- |
| 1 | Score also uses **daylight** and **UV index**            | Otherwise a calm night could win; photos need daylight      |
| 2 | **Own limits** for cycling and photo walk                | The concept only had running; wind matters more for cycling |
| 3 | **Limits shown** on the page; chart has a **table view** | Users see why an hour scores high or low                    |
| 4 | **Fonts and icons served by the app**, not a CDN         | Browser loads nothing from other services; works offline    |
| 5 | **Node.js 22 or newer** instead of exactly 24            | The SQLite library needs Node.js 22+; 24 still works        |
| 6 | **Last city**, unit and activity remembered              | A returning user sees their city straight away              |

Note on row **4**: only the fonts and icons are meant. The back-end still contacts Open-Meteo for the weather data.

The scope did not change: user accounts, notifications, maps and public hosting are still not part of the project.
