// ui.js
// Draws the page: turns the data from the API into HTML elements.
// These functions only build elements; app.js decides when to call them.
 
// ---------------------------------------------------------------- small helpers
 
// Creates an HTML element. Example: el('p', { className: 'note', text: 'Hi' })
// Text is always set with textContent, never as HTML. So a city name like
// "<script>" is shown as plain text and can never run as code (XSS protection).
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'className') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) {
    if (child) node.append(child); // strings become text, elements are added as they are
  }
  return node;
}
 
// Inserts an icon from the icon file public/assets/icons.svg (e.g. 'ui-star').
export function icon(id, className = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true'); // icons are decoration; screen readers skip them
  if (className) svg.setAttribute('class', className);
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `assets/icons.svg#${id}`);
  svg.append(use);
  return svg;
}
 
// Weather icons start with "wx-" in the icon file, e.g. "wx-rain".
const weatherIcon = (name, className) => icon(`wx-${name}`, className);
 
// ---------------------------------------------------------------- formatting
 
// The back-end always sends °C. The °F version is calculated here, in the browser.
export function temp(celsius, unit, withUnit = false) {
  const value = Math.round(unit === 'F' ? (celsius * 9) / 5 + 32 : celsius);
  return withUnit ? `${value} °${unit}` : `${value}°`;
}
 
// Times come as text in the city's local time, e.g. "2026-10-17T15:00".
// Only the text is cut (no time-zone conversion), so Lisbon's weather shows Lisbon's clock.
const clock = (time) => time.slice(11, 16); // "15:00"
 
// The date part as a Date object, only used to get weekday names.
const asDate = (time) => new Date(`${time.slice(0, 10)}T00:00:00Z`);
 
function weekday(time, style = 'short') {
  return asDate(time).toLocaleDateString('en-GB', { weekday: style, timeZone: 'UTC' }); // "Sat" or "Saturday"
}
 
function shortDate(time) {
  return asDate(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); // "17 Oct"
}
 
// "Today", "Tomorrow" or the weekday, compared to the city's current date.
function dayLabel(time, today) {
  const days = Math.round((asDate(time) - asDate(today)) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return weekday(time, 'long');
}
 
// Wind speed and rain chance as words for the reasons list.
function windWord(kmh) {
  if (kmh < 12) return 'Light wind';
  if (kmh < 25) return 'Moderate wind';
  if (kmh < 40) return 'Strong wind';
  return 'Very strong wind';
}
 
function rainWord(percent) {
  if (percent <= 20) return 'Dry';
  if (percent <= 50) return 'Rain possible';
  return 'Rain likely';
}
 
// Words used in the headline, e.g. "Best time for a run".
const ACTIVITY_PHRASE = { run: 'a run', cycle: 'a bike ride', photo: 'a photo walk' };
 
// ---------------------------------------------------------------- states
 
// Grey placeholder bars while data is loading.
export function renderLoading(container) {
  container.replaceChildren(el('div', { className: 'skeleton' }, [el('i'), el('i'), el('i')]));
}
 
// Error message with an optional "Try again" button.
export function renderError(container, message, onRetry) {
  let button = null;
  if (onRetry) {
    button = el('button', { type: 'button' }, [icon('ui-refresh'), 'Try again']);
    button.addEventListener('click', onRetry);
  }
  container.replaceChildren(el('div', { className: 'error-box' }, [
    icon('ui-alert'),
    el('div', {}, [el('p', { text: message }), button]),
  ]));
}
 
// Short message at the bottom of the screen that disappears after 2.6 seconds.
export function showToast(message) {
  document.querySelector('.toast')?.remove(); // an older message is removed first
  const toast = el('div', { className: 'toast', text: message });
  document.body.append(toast);
  setTimeout(() => toast.remove(), 2600);
}
 
// First visit: no city chosen yet.
export function renderWelcome(container, onQuickPick) {
  const buttons = ['Berlin', 'Hamburg', 'Lisbon'].map((name) => {
    const button = el('button', { type: 'button', text: `Try ${name}` });
    button.addEventListener('click', () => onQuickPick(name));
    return button;
  });
  container.replaceChildren(el('div', { className: 'now__welcome' }, [
    el('h1', { className: 'now__welcome-title', text: 'Don’t just check the weather. Know when to go.' }),
    el('p', { className: 'now__welcome-text', text: 'Search for a city to see the forecast and the best hours for a run, a bike ride or a photo walk.' }),
    el('div', { className: 'now__quick' }, buttons),
  ]));
}
 
// ---------------------------------------------------------------- current weather
 
// Draws the current weather: name, temperature, four stats and the next 24 hours.
export function renderNow(container, city, weather, unit, isSaved, onToggleSave) {
  const { current, hourly } = weather;
  const place = [city.region, city.country].filter(Boolean).join(', ');
 
  // "Save" button; aria-pressed="true" makes it gold through the CSS.
  const save = el('button', { type: 'button', className: 'save-btn', 'aria-pressed': String(isSaved) },
    [icon('ui-star'), isSaved ? 'Saved' : 'Save']);
  save.addEventListener('click', onToggleSave);
 
  // Builds one of the four small boxes (icon, label, value).
  const stat = (iconId, label, value) => el('li', { className: 'now__stat' }, [
    icon(iconId),
    el('span', {}, [
      el('span', { className: 'now__stat-label', text: label }),
      el('span', { className: 'now__stat-value', text: value }),
    ]),
  ]);
 
  // The next 24 hours as a row that scrolls sideways.
  const hours = el('ul', { className: 'hours' }, hourly.map((hour, i) => el('li', { className: 'hours__item' }, [
    el('span', { className: 'hours__time', text: i === 0 ? 'Now' : clock(hour.time) }),
    weatherIcon(hour.icon),
    el('span', { className: 'hours__temp', text: temp(hour.tempC, unit) }),
    // The rain chance is only shown when it is worth mentioning (20 % or more).
    el('span', { className: 'hours__rain', text: hour.rainProb >= 20 ? `${hour.rainProb} %` : '' }),
  ])));
 
  container.replaceChildren(
    el('div', { className: 'now__top' }, [
      el('div', {}, [
        el('h1', { className: 'now__place', text: city.name }),
        el('p', { className: 'now__meta', text: `${place ? `${place} · ` : ''}${weekday(current.time, 'long')} ${clock(current.time)} local time` }),
      ]),
      save,
    ]),
    el('div', { className: 'now__main' }, [
      weatherIcon(current.icon, 'now__icon'),
      el('div', {}, [
        el('p', { className: 'now__temp', text: temp(current.tempC, unit) }),
        el('p', { className: 'now__condition', text: current.label }),
      ]),
    ]),
    el('ul', { className: 'now__stats' }, [
      stat('ui-thermometer', 'Feels like', temp(current.feelsLikeC, unit, true)),
      stat('ui-wind', 'Wind', `${Math.round(current.windKmh)} km/h`),
      stat('ui-droplets', 'Rain chance', `${hourly[0].rainProb} %`),
      stat('ui-sunset', 'Sunset', clock(weather.daily[0].sunset)),
    ]),
    hours,
  );
}
 
// ---------------------------------------------------------------- best time to go
 
// Draws the "best time to go" card: time, score, reasons, chart and table.
export function renderBestWindow(container, data, unit) {
  const { best, hours, limits, activity, activityName } = data;
  if (!best) {
    container.replaceChildren(el('p', { className: 'placeholder', text: 'Not enough forecast data to find a window.' }));
    return;
  }
 
  const today = hours[0].time;
  const phrase = ACTIVITY_PHRASE[activity];
  // Headline above the result; different text when even the best window is poor.
  const eyebrow = best.score >= 40
    ? `Best time for ${phrase}`
    : `No great time for ${phrase} in the next 48 hours. The best option:`;
  // Colour of the score badge: gold (60+), fair (40–59) or poor (below 40).
  const badgeClass = best.score >= 60 ? 'score-badge' : best.score >= 40 ? 'score-badge score-badge--fair' : 'score-badge score-badge--poor';
 
  // Three short reasons why this window was chosen.
  const reasons = el('ul', { className: 'reasons' }, [
    el('li', {}, [icon('ui-droplets'), `${rainWord(best.maxRainProb)} (max ${best.maxRainProb} % rain)`]),
    el('li', {}, [icon('ui-thermometer'), `${temp(best.avgTempC, unit, true)} on average`]),
    el('li', {}, [icon('ui-wind'), `${windWord(best.avgWindKmh)}, ${Math.round(best.avgWindKmh)} km/h`]),
  ]);
 
  // "Show all hours as a table" opens a table with every hour (another way to read the chart).
  const table = buildHourTable(hours, best, unit);
  table.hidden = true;
  const tableButton = el('button', { type: 'button', className: 'link-btn' }, [icon('ui-table'), 'Show all hours as a table']);
  tableButton.addEventListener('click', () => {
    table.hidden = !table.hidden;
    tableButton.lastChild.textContent = table.hidden ? 'Show all hours as a table' : 'Hide table';
  });
 
  container.replaceChildren(
    el('p', { className: 'best__eyebrow', text: eyebrow }),
    el('div', { className: 'best__result' }, [
      el('p', { className: 'best__when', text: `${dayLabel(best.start, today)}, ${clock(best.start)} – ${clock(best.end)}` }),
      el('span', { className: badgeClass }, [String(best.score), el('small', { text: `/ 100 · ${best.rating}` })]),
    ]),
    reasons,
    buildScoreChart(hours, best, unit),
    el('div', { className: 'best__footer' }, [
      el('p', {
        className: 'best__ideal',
        text: `Ideal for ${activityName.toLowerCase()}: ${temp(limits.tempMin, unit)} to ${temp(limits.tempMax, unit, true)}, `
          + `rain chance below ${limits.maxRain} %, wind below ${limits.maxWind} km/h, UV index up to ${limits.maxUv}, daylight preferred.`,
      }),
      tableButton,
    ]),
    table,
  );
}
 
// Bar chart: one bar per hour, the bar height is the score.
// The best window is gold and hours after dark get a dark band on top.
function buildScoreChart(hours, best, unit) {
  const today = hours[0].time;
  const plot = el('div', { className: 'strip__plot' });
  const tooltip = el('div', { className: 'tooltip', hidden: true });
 
  hours.forEach((hour, i) => {
    // CSS classes decide the colour of each bar.
    const classes = ['strip__col'];
    if (!hour.isDay) classes.push('is-night');
    if (i >= best.startIndex && i < best.endIndex) classes.push('is-best');
    if (i > 0 && hour.time.endsWith('T00:00')) classes.push('is-midnight'); // thin line at midnight
    if (hour.score >= 80) classes.push('s-great');
    else if (hour.score >= 60) classes.push('s-good');
    else if (hour.score >= 40) classes.push('s-fair');
    else classes.push('s-low');
 
    const bar = el('div', { className: 'strip__bar' });
    bar.style.setProperty('--h', `${Math.max(hour.score, 2)}%`); // the CSS uses --h as the bar height
    const column = el('div', { className: classes.join(' ') }, [bar]);
 
    // Hovering a bar shows the details of that hour in the tooltip.
    column.addEventListener('mouseenter', () => {
      tooltip.replaceChildren(
        el('strong', { text: `${dayLabel(hour.time, today)} ${clock(hour.time)} · ${hour.score} points` }),
        `${temp(hour.tempC, unit)} · ${hour.rainProb} % rain · ${Math.round(hour.windKmh)} km/h · UV ${hour.uv}`,
        hour.isDay ? '' : ' · after dark',
      );
      tooltip.hidden = false;
      // The tooltip is centred over the bar but stays inside the chart at the edges.
      const centre = column.offsetLeft + column.offsetWidth / 2;
      tooltip.style.left = `${Math.min(Math.max(centre, 80), plot.clientWidth - 80)}px`;
      column.classList.add('is-active');
    });
    column.addEventListener('mouseleave', () => column.classList.remove('is-active'));
 
    plot.append(column);
  });
  plot.addEventListener('mouseleave', () => { tooltip.hidden = true; });
  plot.append(tooltip);
 
  // Labels under the chart: "Now", each midnight (weekday) and each noon.
  const axis = el('div', { className: 'strip__axis' });
  hours.forEach((hour, i) => {
    let label = null;
    if (i === 0) label = 'Now';
    else if (hour.time.endsWith('T00:00')) label = weekday(hour.time);
    else if (hour.time.endsWith('T12:00') && i > 2 && i < hours.length - 3) label = '12:00';
    if (!label) return;
    const tick = el('span', { className: 'strip__tick', text: label });
    tick.style.left = `${(i / hours.length) * 100}%`; // position along the chart
    axis.append(tick);
  });
 
  const legend = el('div', { className: 'strip__legend' }, [
    el('span', {}, [el('i', { className: 'swatch' }), 'Score per hour: darker = better']),
    el('span', {}, [el('i', { className: 'swatch swatch--best' }), 'Best window']),
    el('span', {}, [el('i', { className: 'swatch swatch--night' }), 'After dark']),
  ]);
 
  return el('figure', { className: 'strip' }, [plot, axis, legend]);
}
 
// Table with every scored hour; the rows of the best window are highlighted.
function buildHourTable(hours, best, unit) {
  const header = el('tr', {}, ['Time', 'Score', 'Temp', 'Rain', 'Wind', 'UV', 'Light'].map((title) => el('th', { text: title })));
  const rows = hours.map((hour, i) => el('tr', { className: i >= best.startIndex && i < best.endIndex ? 'is-best' : null }, [
    el('td', { text: `${weekday(hour.time)} ${clock(hour.time)}` }),
    el('td', { text: String(hour.score) }),
    el('td', { text: temp(hour.tempC, unit) }),
    el('td', { text: `${hour.rainProb} %` }),
    el('td', { text: `${Math.round(hour.windKmh)} km/h` }),
    el('td', { text: String(hour.uv) }),
    el('td', { text: hour.isDay ? 'Day' : 'Dark' }),
  ]));
  const table = el('table', { className: 'hour-table' }, [el('thead', {}, [header]), el('tbody', {}, rows)]);
  return el('div', { className: 'hour-table-wrap' }, [table]);
}
 
// ---------------------------------------------------------------- 7-day forecast
 
// Draws the 7-day list with a min–max temperature bar for each day.
export function renderForecast(container, weather, unit) {
  const days = weather.daily;
  const today = weather.current.time;
 
  // The coloured bar shows each day's range compared to the whole week.
  const weekMin = Math.min(...days.map((day) => day.minC));
  const weekMax = Math.max(...days.map((day) => day.maxC));
  const span = Math.max(weekMax - weekMin, 1);
 
  const rows = days.map((day) => {
    const fill = el('span', { className: 'range__fill' });
    fill.style.setProperty('--from', `${((day.minC - weekMin) / span) * 100}%`); // empty space on the left
    fill.style.setProperty('--to', `${((weekMax - day.maxC) / span) * 100}%`);   // empty space on the right
 
    const name = dayLabel(day.date, today);
    return el('li', { className: 'day' }, [
      el('p', { className: 'day__name' }, [
        name === 'Today' || name === 'Tomorrow' ? name : weekday(day.date),
        el('small', { text: shortDate(day.date) }),
      ]),
      el('span', { title: day.label }, [weatherIcon(day.icon)]),
      el('span', { className: 'day__rain', text: day.rainProb >= 20 ? `${day.rainProb} %` : '' }),
      el('span', { className: 'day__range' }, [
        el('span', { className: 'day__min', text: temp(day.minC, unit) }),
        el('span', { className: 'range' }, [fill]),
        el('span', { text: temp(day.maxC, unit) }),
      ]),
    ]);
  });
  container.replaceChildren(el('ul', { className: 'days' }, rows));
}
 
// ---------------------------------------------------------------- saved cities
 
// Draws the saved cities in the sidebar; the open city is highlighted.
export function renderFavorites(list, emptyMessage, favorites, activeCity, onOpen, onRemove) {
  emptyMessage.hidden = favorites.length > 0; // "No saved cities yet" only when the list is empty
 
  list.replaceChildren(...favorites.map((fav) => {
    const isActive = activeCity && activeCity.name === fav.name && Math.abs(activeCity.lat - fav.lat) < 0.001;
 
    const open = el('button', { type: 'button', className: 'fav__open' }, [
      el('span', { className: 'fav__name', text: fav.name }),
      el('span', { className: 'fav__detail', text: [fav.region, fav.country].filter(Boolean).join(', ') }),
    ]);
    open.addEventListener('click', () => onOpen(fav));
 
    const remove = el('button', { type: 'button', className: 'fav__remove', title: `Remove ${fav.name}` }, [icon('ui-x')]);
    remove.addEventListener('click', () => onRemove(fav));
 
    return el('li', { className: isActive ? 'fav is-active' : 'fav' }, [open, remove]);
  }));
}
