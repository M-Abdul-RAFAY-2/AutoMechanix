require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDB, getDbStatus } = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const workshopRoutes = require('./routes/workshopRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const rentalRoutes = require('./routes/rentalRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health & System Status Endpoint
app.get('/api/health', (req, res) => {
  const dbStatus = getDbStatus();
  res.json({
    success: true,
    service: 'AutoMechanix Vehicle Rental & Repair Management API',
    architecture: 'Express.js MVC (Models, JSON Views, Controllers)',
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

// Root overview endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'AutoMechanix Vehicle Rental & Repair Management API',
    status: 'online',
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
    },
  });
});

const startServer = async () => {
  await connectDB();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[AutoMechanix Backend] Rental & Repair MVC Server running on http://localhost:${PORT}`
    );
  });
};

startServer();

module.exports = app;
