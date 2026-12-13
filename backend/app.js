if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config();
}
const express = require('express');
const cors = require('cors');
const { connectDB, getDbStatus } = require('./config/db');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const workshopRoutes = require('./routes/workshopRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const rentalRoutes = require('./routes/rentalRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const locationRoutes = require('./routes/locationRoutes');

const app = express();

/**
 * Parses comma-separated FRONTEND_URL values, stripping trailing slashes
 * so CORS matches browser Origin headers reliably.
 */
const getAllowedOrigins = () => {
  const configured = String(process.env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (configured.length === 0) {
    return true;
  }

  return [...new Set([...configured, 'http://localhost:3000', 'http://127.0.0.1:3000'])];
};

app.use(
  cors({
    origin: getAllowedOrigins(),
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));

let routesInitialized = false;
let initPromise = null;

/**
 * Mounts REST API routes and centralized error-handling middleware once.
 */
const mountRoutes = () => {
  if (routesInitialized) return;
  routesInitialized = true;

  // Health & System Status Endpoint
  app.get('/api/health', (req, res) => {
    const dbStatus = getDbStatus();
    res.json({
      success: true,
      service: 'AutoMechanix Vehicle Rental & Repair Management API',
      architecture: 'Express.js MVC (Models, JSON Views, Controllers)',
      websockets: 'socket.io',
      databaseMode: dbStatus.mode,
      isMongoConnected: dbStatus.isMongoConnected,
      timestamp: new Date().toISOString(),
    });
  });

  // MVC Route Mounting
  app.use('/api/auth', authRoutes);
  app.use('/api/workshops', workshopRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/vehicles', vehicleRoutes);
  app.use('/api/rentals', rentalRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/location', locationRoutes);

  // Root overview endpoint
  app.get('/', (req, res) => {
    res.json({
      name: 'AutoMechanix Vehicle Rental & Repair Management API',
      status: 'online',
      websockets: 'socket.io',
      endpoints: {
        health: '/api/health',
        auth: '/api/auth',
        workshops: '/api/workshops',
        services: '/api/services',
        bookings: '/api/bookings',
        vehicles: '/api/vehicles',
        rentals: '/api/rentals',
        reviews: '/api/reviews',
        analytics: '/api/analytics/owner/:workshopId',
        location: '/api/location',
      },
    });
  });

  // Centralized 404 and Express Error Handler
  app.use(notFoundHandler);
  app.use(errorHandler);
};

/**
 * Ensures database connection / seed fallback and routes are initialized.
 */
const initializeApp = async () => {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      mountRoutes();
    })();
  }
  return initPromise;
};

// Await DB connection and route initialization before handling any request
app.use(async (req, res, next) => {
  try {
    await initializeApp();
    next();
  } catch (err) {
    next(err);
  }
});

// Mount routes immediately so Express router is ready even before the first request
mountRoutes();

app.initializeApp = initializeApp;

module.exports = app;
