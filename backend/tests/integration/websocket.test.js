const http = require('http');
const request = require('supertest');
const { io: Client } = require('socket.io-client');
const app = require('../../app');
const Booking = require('../../models/Booking');
const { initSocket, getIO, clearMessageHistory } = require('../../config/socket');
const {
  getDbStatus,
  resetMemoryStore,
  disconnectDB,
  getDateOffset,
} = require('../../config/db');

describe('Backend Integration Tests: Real-Time Socket.IO Communication', () => {
  const OWNER_WORKSHOP_ID = '673200000000000000000101';
  const CUSTOMER_ID = '673200000000000000000201';
  const SEEDED_SERVICE_ID = '673200000000000000000301';

  let httpServer;
  let serverUrl = '';
  let ownerClient;
  let customerClient;
  let ownerToken = '';
  let customerToken = '';
  const createdBookingIds = [];

  const connectClient = (authPayload) =>
    new Promise((resolve, reject) => {
      const client = Client(serverUrl, {
        transports: ['websocket'],
        forceNew: true,
        auth: authPayload,
      });
      client.on('connect', () => resolve(client));
      client.on('connect_error', (err) => reject(err));
    });

  const waitForEvent = (socket, eventName) => {
    let timer;
    const promise = new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`Timed out waiting for socket event "${eventName}"`));
      }, 5000);
      socket.once(eventName, (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });
    promise.cancel = () => clearTimeout(timer);
    return promise;
  };

  beforeAll(async () => {
    await app.initializeApp();
    resetMemoryStore();
    clearMessageHistory();

    httpServer = http.createServer(app);
    initSocket(httpServer);

    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address();
        serverUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const [ownerLogin, customerLogin] = await Promise.all([
      request(app).post('/api/auth/login').send({
        email: 'marcus@apexauto.io',
        password: 'password123',
        expectedRole: 'business_owner',
      }),
      request(app).post('/api/auth/login').send({
        email: 'alex.mercer@customer.io',
        password: 'password123',
        expectedRole: 'customer',
      }),
    ]);

    ownerToken = ownerLogin.body.token;
    customerToken = customerLogin.body.token;

    [ownerClient, customerClient] = await Promise.all([
      connectClient({ workshopId: OWNER_WORKSHOP_ID, userId: OWNER_WORKSHOP_ID }),
      connectClient({ userId: CUSTOMER_ID }),
    ]);
  });

  afterAll(async () => {
    if (ownerClient) ownerClient.disconnect();
    if (customerClient) customerClient.disconnect();

    const io = getIO();
    if (io) {
      await new Promise((resolve) => io.close(() => resolve()));
    } else if (httpServer) {
      await new Promise((resolve) => httpServer.close(() => resolve()));
    }

    const { isMongoConnected } = getDbStatus();
    if (isMongoConnected) {
      await Promise.all(
        createdBookingIds.map((id) => Booking.findByIdAndDelete(id).catch(() => {}))
      );
    }
    resetMemoryStore();
    clearMessageHistory();
    await disconnectDB();
  });

  it('delivers booking:created, booking:updated, and live booking:message between Customer and Owner clients', async () => {
    // 1. Customer creates booking via REST -> Owner socket receives booking:created
    const bookingCreatedPromise = waitForEvent(ownerClient, 'booking:created');

    const createRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        customerId: CUSTOMER_ID,
        customerName: 'Alex Mercer',
        customerEmail: 'alex.mercer@customer.io',
        workshopId: OWNER_WORKSHOP_ID,
        itemIds: [SEEDED_SERVICE_ID],
        scheduledDate: getDateOffset(3),
        timeSlot: '01:00 PM',
        vehicleDetails: {
          make: 'Honda',
          model: 'Civic Touring',
          year: 2023,
          licensePlate: 'WS-LIVE-1',
        },
      });

    expect(createRes.status).toBe(201);
    const createdBookingId = String(createRes.body.booking._id);
    createdBookingIds.push(createdBookingId);

    const createdPayload = await bookingCreatedPromise;
    expect(createdPayload.booking).toBeDefined();
    expect(String(createdPayload.booking._id)).toBe(createdBookingId);

    // 2. Owner updates booking status via REST -> Customer socket receives booking:updated
    const bookingUpdatedPromise = waitForEvent(customerClient, 'booking:updated');

    const updateRes = await request(app)
      .patch(`/api/bookings/${createdBookingId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: 'in_progress',
        bayAssigned: 'Bay 2',
      });

    expect(updateRes.status).toBe(200);

    const updatedPayload = await bookingUpdatedPromise;
    expect(updatedPayload.booking.status).toBe('in_progress');
    expect(updatedPayload.booking.bayAssigned).toBe('Bay 2');

    // 3. Customer emits live booking:message -> Owner socket receives it in real time
    const messagePromise = waitForEvent(ownerClient, 'booking:message');

    customerClient.emit('booking:message', {
      bookingId: createdBookingId,
      bookingCode: createRes.body.booking.bookingCode,
      workshopId: OWNER_WORKSHOP_ID,
      customerId: CUSTOMER_ID,
      senderId: CUSTOMER_ID,
      senderName: 'Alex Mercer',
      senderRole: 'customer',
      text: 'Hi Marcus, please let me know once the inspection finishes!',
    });

    const receivedMsg = await messagePromise;
    expect(receivedMsg.bookingId).toBe(createdBookingId);
    expect(receivedMsg.senderRole).toBe('customer');
    expect(receivedMsg.text).toBe(
      'Hi Marcus, please let me know once the inspection finishes!'
    );
  });
});
