// app.js
// The starting point of the front-end. It keeps the current state of the page
// (city, unit, activity, saved cities), reacts to clicks and typing, asks the
// back-end for data (api.js) and lets ui.js draw the result.

import * as api from './api.js';
import {
  el, icon, renderLoading, renderError, renderWelcome, renderNow,
  renderBestWindow, renderForecast, renderFavorites, showToast,
} from './ui.js';

// ---------------------------------------------------------------- state

const state = {
  unit: localStorage.getItem('unit') || 'C',          // 'C' or 'F', remembered in the browser
  activity: localStorage.getItem('activity') || 'run', // 'run', 'cycle' or 'photo'
  city: null,      // the selected city { name, region, country, lat, lon }
  weather: null,   // answer of /api/weather
  best: null,      // answer of /api/best-window
  favorites: [],   // answer of /api/favorites
};

//  Page elements that are used often.
const $ = (selector) => document.querySelector(selector);
const nowSection = $('#now');
const bestBody = $('#best-body');
const forecastBody = $('#forecast-body');
const favList = $('#favorites-list');
const favEmpty = $('#favorites-empty');
const searchInput = $('#search-input');
const searchResults = $('#search-results');
const searchMessage = $('#search-message');
const spinner = $('.search__spinner');
const unitButtons = document.querySelectorAll('.unit-toggle button');
const activityButtons = document.querySelectorAll('.activity__btn');

// ---------------------------------------------------------------- drawing

// Is the given city already in the saved list? (compares the coordinates)
function savedEntryFor(city) {
  return state.favorites.find((fav) => Math.abs(fav.lat - city.lat) < 0.001 && Math.abs(fav.lon - city.lon) < 0.001);
}
// Draws the list of saved cities.
function drawFavorites() {
  renderFavorites(favList, favEmpty, state.favorites, state.city, selectCity, removeFavorite);
}

// Draws everything again with the data already loaded (no new requests).
function drawAll() {
  drawFavorites();
  if (state.weather) {
    renderNow(nowSection, state.city, state.weather, state.unit, Boolean(savedEntryFor(state.city)), toggleSave);
    renderForecast(forecastBody, state.weather, state.unit);
  }
  if (state.best) renderBestWindow(bestBody, state.best, state.unit);
}

// aria-pressed="true" marks the active button; the CSS colours it dark blue.
function updateButtons() {
  unitButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === state.unit)));
  activityButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.activity === state.activity)));
}

// ---------------------------------------------------------------- actions

// Loads everything for a city: the weather and the best window.
async function selectCity(city) {
  state.city = { name: city.name, region: city.region, country: city.country, lat: city.lat, lon: city.lon };
  localStorage.setItem('lastCity', JSON.stringify(state.city)); // reopened on the next visit
  state.weather = null;
  state.best = null;

  renderLoading(nowSection);
  renderLoading(bestBody);
  renderLoading(forecastBody);
  drawFavorites();

  // Both requests run at the same time. allSettled waits for both, even if one
  // fails, so the other part of the page can still be shown.
  const [weather, best] = await Promise.allSettled([
    api.getWeather(city.lat, city.lon),
    api.getBestWindow(city.lat, city.lon, state.activity),
  ]);

  if (weather.status === 'fulfilled') {
    state.weather = weather.value;
  } else {
    renderError(nowSection, weather.reason.message, () => selectCity(city));
    renderError(forecastBody, 'The forecast could not be loaded.');
  }
  if (best.status === 'fulfilled') {
    state.best = best.value;
  } else {
    renderError(bestBody, best.reason.message, () => selectCity(city));
  }
  drawAll();
}

// Run / Cycle / Photo walk: only the best-window card is loaded again.
async function setActivity(activity) {
  if (activity === state.activity) return;
  state.activity = activity;
  localStorage.setItem('activity', activity);
  updateButtons();
  if (!state.city) return;

  bestBody.classList.add('is-updating'); // dims the old chart while the new one loads
  try {
    state.best = await api.getBestWindow(state.city.lat, state.city.lon, activity);
    renderBestWindow(bestBody, state.best, state.unit);
  } catch (err) {
    renderError(bestBody, err.message);
  }
  bestBody.classList.remove('is-updating');
}

// °C / °F: no request needed, the page is simply drawn again in the other unit.
function setUnit(unit) {
  state.unit = unit;
  localStorage.setItem('unit', unit);
  updateButtons();
  drawAll();
}
// Gets the saved cities from the back-end and draws the list.
async function loadFavorites() {
  try {
    const data = await api.listFavorites();
    state.favorites = data.favorites;
  } catch (err) {
    showToast(`Saved cities could not be loaded: ${err.message}`);
  }
  drawFavorites();
}

// The "Save" button: saves the city, or removes it if it is already saved.
async function toggleSave() {
  const existing = savedEntryFor(state.city);
  try {
    if (existing) {
      await api.removeFavorite(existing.id);
      showToast(`Removed ${existing.name} from saved cities`);
    } else {
      await api.addFavorite(state.city);
      showToast(`Saved ${state.city.name}`);
    }
  } catch (err) {
    showToast(err.message);
  }
  await loadFavorites();
  drawAll();
}
// The × next to a saved city: deletes it and reloads the list.
async function removeFavorite(fav) {
  try {
    await api.removeFavorite(fav.id);
    showToast(`Removed ${fav.name} from saved cities`);
  } catch (err) {
    showToast(err.message);
  }
  await loadFavorites();
  drawAll();
}

// ---------------------------------------------------------------- search

let searchTimer = null;
let suggestions = [];
// Hides the suggestions and the message.
function closeSuggestions() {
  searchResults.hidden = true;
  searchMessage.hidden = true;
}
// A suggestion was chosen: clears the search and loads the city.
function chooseCity(city) {
  closeSuggestions();
  searchInput.value = '';
  searchInput.blur();
  selectCity(city);
}
// Shows a message (e.g. "No city found") instead of the suggestions.
function showMessage(text) {
  searchResults.hidden = true;
  searchMessage.textContent = text;
  searchMessage.hidden = false;
}
// Shows the list of suggested places under the search field.
function showSuggestions(cities) {
  searchResults.replaceChildren(...cities.map((city) => {
    const detail = [city.region, city.country].filter(Boolean).join(', ');
    const item = el('li', { className: 'search__option' }, [
      icon('ui-map-pin'),
      el('span', {}, [
        el('span', { className: 'search__option-name', text: city.name }),
        detail ? el('span', { className: 'search__option-detail', text: ` · ${detail}` }) : null,
      ]),
      city.countryCode ? el('span', { className: 'search__option-code', text: city.countryCode }) : null,
    ]);
    // "mousedown" instead of "click": it happens before the search field loses focus.
    item.addEventListener('mousedown', (event) => {
      event.preventDefault();
      chooseCity(city);
    });
    return item;
  }));
  searchMessage.hidden = true;
  searchResults.hidden = false;
}
// Searches via the back-end; returns the list of places, or null after an error.
async function runSearch(query) {
  spinner.hidden = false;
  try {
    const data = await api.searchCities(query);
    return data.results;
  } catch (err) {
    showMessage(err.message);
    return null;
  } finally {
    spinner.hidden = true;
  }
}

// Debounce: the search starts only after 300 ms without typing.
// Typing "Berlin" sends one request instead of six.
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  const query = searchInput.value.trim();
  if (query.length < 2) {
    closeSuggestions();
    return;
  }
  searchTimer = setTimeout(async () => {
    const found = await runSearch(query);
    // If the user kept typing in the meantime, these results are outdated.
    if (found === null || searchInput.value.trim() !== query) return;
    suggestions = found;
    if (found.length > 0) showSuggestions(found);
    else showMessage(`No city found for “${query}”. Check the spelling or try a bigger place nearby.`);
  }, 300);
});

// Enter picks the first suggestion, Escape closes the list.
searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !searchResults.hidden && suggestions.length > 0) {
    event.preventDefault();
    chooseCity(suggestions[0]);
  } else if (event.key === 'Escape') {
    closeSuggestions();
  }
});

// The list closes when the user clicks somewhere else.
searchInput.addEventListener('blur', () => setTimeout(closeSuggestions, 150));

// Used by the "Try Berlin" buttons on the welcome screen.
async function searchAndOpenFirst(name) {
  const found = await runSearch(name);
  if (found && found.length > 0) selectCity(found[0]);
}

// ---------------------------------------------------------------- start

unitButtons.forEach((b) => b.addEventListener('click', () => setUnit(b.dataset.unit)));
activityButtons.forEach((b) => b.addEventListener('click', () => setActivity(b.dataset.activity)));
updateButtons();

await loadFavorites(); // "await" at the top level works because app.js is an ES module

// Opens the last viewed city, otherwise the first saved city, otherwise the welcome screen.
const lastCity = JSON.parse(localStorage.getItem('lastCity'));
const startCity = lastCity || state.favorites[0];
if (startCity) selectCity(startCity);
else renderWelcome(nowSection, searchAndOpenFirst);
