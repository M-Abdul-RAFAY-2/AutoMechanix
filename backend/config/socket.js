const { Server } = require('socket.io');

/**
 * Socket.IO Singleton Module
 * Manages real-time WebSocket connections, workshop/user/booking rooms,
 * live state change broadcasts, and bidirectional booking chat messages.
 */

let io = null;
const MAX_MESSAGES_PER_BOOKING = 50;
const bookingMessages = new Map();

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

/**
 * Initializes Socket.IO on an existing Node HTTP server.
 * @param {import('http').Server} httpServer
 * @returns {import('socket.io').Server}
 */
const initSocket = (httpServer) => {
  const allowedOrigin = getAllowedOrigins();

  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigin,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    // Every connected client joins the shared broadcast room
    socket.join('live-updates');

    // Join user/workshop rooms from handshake auth or query if supplied
    const auth = socket.handshake.auth || {};
    const query = socket.handshake.query || {};
    const workshopId = auth.workshopId || query.workshopId;
    const userId = auth.userId || query.userId;

    if (workshopId) {
      socket.join(`workshop:${String(workshopId)}`);
    }
    if (userId) {
      socket.join(`user:${String(userId)}`);
    }

    // Explicit room subscription for dynamic portals or active booking chat drawers
    socket.on('room:join', (payload = {}) => {
      if (payload.workshopId) {
        socket.join(`workshop:${String(payload.workshopId)}`);
      }
      if (payload.userId) {
        socket.join(`user:${String(payload.userId)}`);
      }
      if (payload.bookingId) {
        const bKey = String(payload.bookingId);
        socket.join(`booking:${bKey}`);
        socket.emit('booking:messages:history', {
          bookingId: bKey,
          messages: bookingMessages.get(bKey) || [],
        });
      }
    });

    socket.on('room:leave', (payload = {}) => {
      if (payload.workshopId) {
        socket.leave(`workshop:${String(payload.workshopId)}`);
      }
      if (payload.userId) {
        socket.leave(`user:${String(payload.userId)}`);
      }
      if (payload.bookingId) {
        socket.leave(`booking:${String(payload.bookingId)}`);
      }
    });

    // Live Customer <-> Workshop Owner chat messages tied to a repair booking
    socket.on('booking:message', (payload = {}) => {
      const rawText = typeof payload.text === 'string' ? payload.text.trim() : '';
      if (!rawText) return;

      const bId = payload.bookingId ? String(payload.bookingId) : '';
      const wId = payload.workshopId ? String(payload.workshopId) : '';
      const cId = payload.customerId ? String(payload.customerId) : '';

      const messageObj = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        bookingId: bId,
        bookingCode: payload.bookingCode || '',
        workshopId: wId,
        senderId: payload.senderId ? String(payload.senderId) : '',
        senderName: payload.senderName || 'AutoMechanix User',
        senderRole: payload.senderRole || 'customer',
        text: rawText,
        timestamp: new Date().toISOString(),
      };

      if (bId) {
        const history = bookingMessages.get(bId) || [];
        history.push(messageObj);
        if (history.length > MAX_MESSAGES_PER_BOOKING) {
          history.splice(0, history.length - MAX_MESSAGES_PER_BOOKING);
        }
        bookingMessages.set(bId, history);
      }

      // Chain rooms so Socket.IO delivers once per socket even if in multiple rooms
      let broadcaster = io.to('live-updates');
      if (bId) broadcaster = broadcaster.to(`booking:${bId}`);
      if (wId) broadcaster = broadcaster.to(`workshop:${wId}`);
      if (cId) broadcaster = broadcaster.to(`user:${cId}`);

      broadcaster.emit('booking:message', messageObj);
    });
  });

  return io;
};

/**
 * Returns the active Socket.IO Server instance, or null if not initialized.
 * @returns {import('socket.io').Server|null}
 */
const getIO = () => io;

/**
 * Emits a real-time domain event to the shared `live-updates` room as well as
 * targeted `workshop:<workshopId>` and `user:<userId>` rooms without duplicates.
 * @param {string} eventName
 * @param {Object} payload
 * @param {{ workshopId?: string, userId?: string }} [targets]
 */
const emitRealtimeEvent = (eventName, payload = {}, targets = {}) => {
  if (!io) return;

  let broadcaster = io.to('live-updates');
  if (targets.workshopId) {
    broadcaster = broadcaster.to(`workshop:${String(targets.workshopId)}`);
  }
  if (targets.userId) {
    broadcaster = broadcaster.to(`user:${String(targets.userId)}`);
  }

  broadcaster.emit(eventName, {
    ...payload,
    emittedAt: new Date().toISOString(),
  });
};

/**
 * Clears in-memory booking chat history (used for clean test isolation).
 */
const clearMessageHistory = () => {
  bookingMessages.clear();
};

module.exports = {
  initSocket,
  getIO,
  emitRealtimeEvent,
  clearMessageHistory,
};
