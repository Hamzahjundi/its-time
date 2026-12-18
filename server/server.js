// server.js
// Starts the It's Time back-end with "npm start"; the app then runs at http://localhost:3000.

// Optional settings from a .env file (see .env.example and the README).
// This must happen before routes.js is loaded, because database.js and
// weather.js read their settings when they are loaded.
// Only on "npm start": the tests set their own settings.
// process.loadEnvFile is built into Node.js, so no extra library is needed.
if (require.main === module) {
  try {
    process.loadEnvFile(); // reads ".env" in the folder where "npm start" runs
  } catch (err) {
    // No .env file is fine: the default settings are used.
    if (err.code !== 'ENOENT') throw err;
  }
}

const path = require('path');
const express = require('express');
const routes = require('./routes');

const app = express();

// Read JSON request bodies (needed for POST /api/favorites).
app.use(express.json());

// Send the front-end files (HTML, CSS, JavaScript, icons) from the "public" folder.
app.use(express.static(path.join(__dirname, '..', 'public')));

// All API routes start with /api (see routes.js).
app.use('/api', routes);

// An /api address that does not exist gets a JSON answer instead of an HTML page.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'This API endpoint does not exist.' });
});

// Error handler. Express recognises it by its four parameters. 
// Every error thrown in a route ends up here and becomes a clear JSON answer.
app.use((err, req, res, next) => {
  // Broken JSON in a request body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  // Errors (400, 404, 409, 502) carry a status and a message for the user
  if (err.status) {
    return res.status(err.status).json({ error: err.message });
  }
  // Any other error is an unexpected bug
 // Full details in the terminal, general message in the browser
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

// Starts the server only on "npm start"; the tests load the app without a real server
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`It's Time is running at http://localhost:${PORT}`);
  });
}

module.exports = app;
