if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config();
}
const http = require('http');
const app = require('./app');
const { initSocket } = require('./config/socket');

const PORT = process.env.PORT || 5000;

const httpServer = http.createServer(app);

initSocket(httpServer);

const startServer = async () => {
  await app.initializeApp();
  return new Promise((resolve) => {
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(
        `[AutoMechanix Backend] Rental & Repair MVC + Socket.IO Server running on http://localhost:${PORT}`
      );
      resolve(httpServer);
    });
  });
};

if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  httpServer,
  startServer,
  initializeApp: app.initializeApp,
};
