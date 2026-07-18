const express = require('express');
const cors = require('cors');
const config = require('./config');
const routes = require('./routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

// --- Middleware ---
app.use(
  cors({
    origin: (origin, callback) => callback(null, true), // Dynamically allow any origin (fixes Vercel CORS issues)
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// --- Request logging (dev only) ---
if (config.nodeEnv === 'development') {
  app.use((req, _res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
  });
}

// --- API Routes ---
app.use('/api/v1', routes);

// --- 404 handler ---
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
  });
});

// --- Global error handler ---
app.use(errorHandler);

module.exports = app;
