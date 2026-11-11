require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDB, getDbStatus } = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const workshopRoutes = require('./routes/workshopRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const bookingRoutes = require('./routes/bookingRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Health & System Status Endpoint
app.get('/api/health', (req, res) => {
  const dbStatus = getDbStatus();
  res.json({
    success: true,
    service: 'AutoMechanix Workspace MVC API',
    architecture: 'Express.js MVC (Models, Views/JSON, Controllers)',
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

// Root overview endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'AutoMechanix Workspace API',
    status: 'online',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      workshops: '/api/workshops',
      services: '/api/services',
      bookings: '/api/bookings',
    },
  });
});

// Start Server after Database initialization
const startServer = async () => {
  await connectDB();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AutoMechanix Backend] MVC Server running on http://localhost:${PORT}`);
  });
};

startServer();

module.exports = app;
