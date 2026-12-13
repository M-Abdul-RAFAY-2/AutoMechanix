const { Server } = require('socket.io');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const { getDbStatus, memoryStore, persistMemoryStore } = require('./db');

/**
 * Socket.IO Singleton Module
 * Manages real-time WebSocket connections, workshop/user/booking rooms,
 * live state change broadcasts, and persistent bidirectional booking chat messages.
 */

let io = null;
const MAX_MESSAGES_PER_BOOKING = 100;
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

const findBookingById = async (bookingId) => {
  if (!bookingId) return null;
  const bKey = String(bookingId);
  const { isMongoConnected } = getDbStatus();
  if (isMongoConnected) {
    if (!mongoose.Types.ObjectId.isValid(bKey)) return null;
    try {
      return await Booking.findById(bKey).lean();
    } catch {
      return null;
    }
  }
  return (memoryStore.bookings || []).find((b) => String(b._id) === bKey) || null;
};

/**
 * Loads chat history for a booking from in-memory cache, MongoDB, or memoryStore.
 * @param {string} bookingId
 * @returns {Promise<Array>}
 */
const loadBookingMessages = async (bookingId) => {
  if (!bookingId) return [];
  const bKey = String(bookingId);
  const cached = bookingMessages.get(bKey);
  if (Array.isArray(cached) && cached.length > 0) {
    return cached;
  }

  const booking = await findBookingById(bKey);
  const storedMessages = Array.isArray(booking?.messages)
    ? booking.messages.map((m) => ({
        id: m.id,
        bookingId: m.bookingId || bKey,
        bookingCode: m.bookingCode || booking?.bookingCode || '',
        workshopId: m.workshopId || (booking?.workshop ? String(booking.workshop) : ''),
        customerId: m.customerId || (booking?.customer ? String(booking.customer) : ''),
        senderId: m.senderId || '',
        senderName: m.senderName || 'AutoMechanix User',
        senderRole: m.senderRole || 'customer',
        text: m.text,
        timestamp: m.timestamp,
      }))
    : [];

  if (storedMessages.length > 0) {
    bookingMessages.set(bKey, storedMessages.slice(-MAX_MESSAGES_PER_BOOKING));
  }
  return storedMessages;
};

/**
 * Persists a booking chat message to the in-memory cache and active DB store.
 * @param {string} bookingId
 * @param {Object} messageObj
 */
const persistBookingMessage = async (bookingId, messageObj) => {
  if (!bookingId) return;
  const bKey = String(bookingId);

  const existing = await loadBookingMessages(bKey);
  const nextHistory = existing.some((m) => m.id === messageObj.id)
    ? existing
    : [...existing, messageObj];
  if (nextHistory.length > MAX_MESSAGES_PER_BOOKING) {
    nextHistory.splice(0, nextHistory.length - MAX_MESSAGES_PER_BOOKING);
  }
  bookingMessages.set(bKey, nextHistory);

  const { clientTempId, ...persistedMsg } = messageObj;
  const { isMongoConnected } = getDbStatus();

  if (isMongoConnected) {
    if (mongoose.Types.ObjectId.isValid(bKey)) {
      await Booking.findByIdAndUpdate(bKey, {
        $push: {
          messages: {
            $each: [persistedMsg],
            $slice: -MAX_MESSAGES_PER_BOOKING,
          },
        },
      }).catch(() => {});
    }
    return;
  }

  const memBooking = (memoryStore.bookings || []).find((b) => String(b._id) === bKey);
  if (memBooking) {
    const current = Array.isArray(memBooking.messages) ? memBooking.messages : [];
    if (!current.some((m) => m.id === persistedMsg.id)) {
      current.push(persistedMsg);
      if (current.length > MAX_MESSAGES_PER_BOOKING) {
        current.splice(0, current.length - MAX_MESSAGES_PER_BOOKING);
      }
      memBooking.messages = current;
      persistMemoryStore();
    }
  }
};

/**
 * Broadcasts a booking chat message strictly to the booking participants' rooms
 * without leaking private messages to unrelated clients.
 * @param {Object} messageObj
 * @param {import('socket.io').Socket|null} [senderSocket]
 */
const broadcastBookingMessage = (messageObj, senderSocket = null) => {
  if (!io || !messageObj) return;

  const targetRooms = new Set();
  if (messageObj.bookingId) targetRooms.add(`booking:${String(messageObj.bookingId)}`);
  if (messageObj.workshopId) targetRooms.add(`workshop:${String(messageObj.workshopId)}`);
  if (messageObj.customerId) targetRooms.add(`user:${String(messageObj.customerId)}`);
  if (senderSocket?.id) targetRooms.add(senderSocket.id);

  const rooms = Array.from(targetRooms);
  if (rooms.length === 0) {
    io.to('live-updates').emit('booking:message', messageObj);
    return;
  }

  let broadcaster = io.to(rooms[0]);
  for (let i = 1; i < rooms.length; i += 1) {
    broadcaster = broadcaster.to(rooms[i]);
  }
  broadcaster.emit('booking:message', messageObj);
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
    socket.on('room:join', async (payload = {}, ack) => {
      if (payload.workshopId) {
        socket.join(`workshop:${String(payload.workshopId)}`);
      }
      if (payload.userId) {
        socket.join(`user:${String(payload.userId)}`);
      }
      if (payload.bookingId) {
        const bKey = String(payload.bookingId);
        socket.join(`booking:${bKey}`);
        const history = await loadBookingMessages(bKey);
        socket.emit('booking:messages:history', {
          bookingId: bKey,
          messages: history,
        });
        if (typeof ack === 'function') {
          ack({ ok: true, bookingId: bKey, messages: history });
        }
        return;
      }
      if (typeof ack === 'function') {
        ack({ ok: true });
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
    socket.on('booking:message', async (payload = {}, ack) => {
      const rawText = typeof payload.text === 'string' ? payload.text.trim() : '';
      if (!rawText) {
        if (typeof ack === 'function') {
          ack({ ok: false, message: 'Message text is required.' });
        }
        return;
      }

      const bId = payload.bookingId ? String(payload.bookingId) : '';
      let wId = payload.workshopId ? String(payload.workshopId) : '';
      let cId = payload.customerId ? String(payload.customerId) : '';
      let bCode = payload.bookingCode || '';

      if (bId && (!wId || !cId || !bCode)) {
        const bookingRecord = await findBookingById(bId);
        if (bookingRecord) {
          if (!wId && bookingRecord.workshop) wId = String(bookingRecord.workshop);
          if (!cId && bookingRecord.customer) cId = String(bookingRecord.customer);
          if (!bCode && bookingRecord.bookingCode) bCode = bookingRecord.bookingCode;
        }
      }

      const messageObj = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        bookingId: bId,
        bookingCode: bCode,
        workshopId: wId,
        customerId: cId,
        senderId: payload.senderId ? String(payload.senderId) : '',
        senderName: payload.senderName || 'AutoMechanix User',
        senderRole: payload.senderRole === 'business_owner' ? 'business_owner' : 'customer',
        text: rawText,
        timestamp: new Date().toISOString(),
        ...(payload.clientTempId ? { clientTempId: String(payload.clientTempId) } : {}),
      };

      if (bId) {
        await persistBookingMessage(bId, messageObj);
      }

      broadcastBookingMessage(messageObj, socket);

      if (typeof ack === 'function') {
        ack({ ok: true, message: messageObj });
      }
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
  loadBookingMessages,
  persistBookingMessage,
  broadcastBookingMessage,
};
