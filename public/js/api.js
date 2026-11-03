// api.js
// All requests from the browser to the app's own back-end. The front-end never
// calls Open-Meteo directly; it only uses the functions in this file.
 
// Sends a request and returns the JSON answer. If the server answers with an
// error, the error message from the server is thrown, so the page can show it.
async function request(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    // fetch() itself fails when the server cannot be reached at all.
    throw new Error('Cannot reach the It’s Time server. Is it still running?');
  }
 
  if (response.status === 204) return null; // 204 = success without content (after DELETE)
 
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `The request failed (status ${response.status}).`);
  }
  return data;
}
 
// Searches places by name (GET /api/cities).
// encodeURIComponent makes text safe to put into a URL (e.g. "São Paulo").
export function searchCities(query) {
  return request(`/api/cities?q=${encodeURIComponent(query)}`);
}
 
// Current weather, next 24 hours and 7 days for one place (GET /api/weather).
export function getWeather(lat, lon) {
  return request(`/api/weather?lat=${lat}&lon=${lon}`);
}
 
// Scored hours and the best 2-hour window for an activity (GET /api/best-window).
export function getBestWindow(lat, lon, activity) {
  return request(`/api/best-window?lat=${lat}&lon=${lon}&activity=${activity}`);
}
 
// All saved cities (GET /api/favorites).
export function listFavorites() {
  return request('/api/favorites');
}
 
// Saves a city; only the five fields the server expects are sent (POST /api/favorites).
export function addFavorite(city) {
  return request('/api/favorites', {
    method: 'POST',
    body: JSON.stringify({ name: city.name, region: city.region, country: city.country, lat: city.lat, lon: city.lon }),
  });
}
 
// Deletes a saved city by its id (DELETE /api/favorites/:id).
export function removeFavorite(id) {
  return request(`/api/favorites/${id}`, { method: 'DELETE' });
}

