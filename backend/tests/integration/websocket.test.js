const http = require('http');
const request = require('supertest');
const { io: Client } = require('socket.io-client');
const app = require('../../app');
const Booking = require('../../models/Booking');
const User = require('../../models/User');
const ServiceItem = require('../../models/ServiceItem');
const { initSocket, getIO, clearMessageHistory } = require('../../config/socket');
const {
  getDbStatus,
  resetMemoryStore,
  disconnectDB,
  getDateOffset,
} = require('../../config/db');

describe('Backend Integration Tests: Real-Time Socket.IO, Coordinates & Chat', () => {
  const OWNER_WORKSHOP_ID = '673200000000000000000101';
  const CUSTOMER_ID = '673200000000000000000201';
  const SECOND_CUSTOMER_ID = '673200000000000000000202';
  const SEEDED_SERVICE_ID = '673200000000000000000301';

  let httpServer;
  let serverUrl = '';
  let ownerClient;
  let customerClient;
  let unrelatedClient;
  let ownerToken = '';
  let customerToken = '';
  const createdBookingIds = [];
  const createdUserIds = [];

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

    [ownerClient, customerClient, unrelatedClient] = await Promise.all([
      connectClient({ workshopId: OWNER_WORKSHOP_ID, userId: OWNER_WORKSHOP_ID }),
      connectClient({ userId: CUSTOMER_ID }),
      connectClient({ userId: SECOND_CUSTOMER_ID }),
    ]);
  });

  afterAll(async () => {
    if (ownerClient) ownerClient.disconnect();
    if (customerClient) customerClient.disconnect();
    if (unrelatedClient) unrelatedClient.disconnect();

    const io = getIO();
    if (io) {
      await new Promise((resolve) => io.close(() => resolve()));
    } else if (httpServer) {
      await new Promise((resolve) => httpServer.close(() => resolve()));
    }

    const { isMongoConnected } = getDbStatus();
    if (isMongoConnected) {
      await Promise.all([
        ...createdBookingIds.map((id) => Booking.findByIdAndDelete(id).catch(() => {})),
        ...createdUserIds.map((id) =>
          Promise.all([
            User.findByIdAndDelete(id).catch(() => {}),
            ServiceItem.deleteMany({ workshop: id }).catch(() => {}),
          ])
        ),
      ]);
    }
    resetMemoryStore();
    clearMessageHistory();
    await disconnectDB();
  });

  it('delivers booking:created, booking:updated, bidirectional booking:message with persistence & room isolation', async () => {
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

    // Track if unrelatedClient leaks any private chat messages
    let unrelatedReceivedChat = false;
    const leakListener = () => {
      unrelatedReceivedChat = true;
    };
    unrelatedClient.on('booking:message', leakListener);

    // 3. Customer emits live booking:message with ack -> Owner socket receives it
    const ownerMsgPromise = waitForEvent(ownerClient, 'booking:message');
    const customerAck = await new Promise((resolve) => {
      customerClient.emit(
        'booking:message',
        {
          bookingId: createdBookingId,
          bookingCode: createRes.body.booking.bookingCode,
          workshopId: OWNER_WORKSHOP_ID,
          customerId: CUSTOMER_ID,
          senderId: CUSTOMER_ID,
          senderName: 'Alex Mercer',
          senderRole: 'customer',
          text: 'Hi Marcus, please let me know once the inspection finishes!',
        },
        resolve
      );
    });

    expect(customerAck.ok).toBe(true);
    expect(customerAck.message.text).toBe(
      'Hi Marcus, please let me know once the inspection finishes!'
    );

    const receivedByOwner = await ownerMsgPromise;
    expect(receivedByOwner.bookingId).toBe(createdBookingId);
    expect(receivedByOwner.senderRole).toBe('customer');

    // 4. Owner replies via live booking:message -> Customer socket receives it
    const customerMsgPromise = waitForEvent(customerClient, 'booking:message');
    const ownerAck = await new Promise((resolve) => {
      ownerClient.emit(
        'booking:message',
        {
          bookingId: createdBookingId,
          bookingCode: createRes.body.booking.bookingCode,
          workshopId: OWNER_WORKSHOP_ID,
          customerId: CUSTOMER_ID,
          senderId: OWNER_WORKSHOP_ID,
          senderName: 'Apex Precision Auto',
          senderRole: 'business_owner',
          text: 'On the lift now — brakes look good!',
        },
        resolve
      );
    });

    expect(ownerAck.ok).toBe(true);
    const receivedByCustomer = await customerMsgPromise;
    expect(receivedByCustomer.senderRole).toBe('business_owner');
    expect(receivedByCustomer.text).toBe('On the lift now — brakes look good!');

    // 5. History persists via room:join AND REST GET /api/bookings/:id/messages
    const historyPromise = waitForEvent(customerClient, 'booking:messages:history');
    customerClient.emit('room:join', { bookingId: createdBookingId });
    const historyPayload = await historyPromise;
    expect(historyPayload.messages.length).toBeGreaterThanOrEqual(2);

    const restHistRes = await request(app)
      .get(`/api/bookings/${createdBookingId}/messages`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(restHistRes.status).toBe(200);
    expect(restHistRes.body.messages.length).toBeGreaterThanOrEqual(2);

    // 6. REST POST /api/bookings/:id/messages delivers in real time over WebSocket
    const restBroadcastPromise = waitForEvent(ownerClient, 'booking:message');
    const restPostRes = await request(app)
      .post(`/api/bookings/${createdBookingId}/messages`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ text: 'Thanks for the update!' });
    expect(restPostRes.status).toBe(201);

    const restBroadcastMsg = await restBroadcastPromise;
    expect(restBroadcastMsg.text).toBe('Thanks for the update!');

    await new Promise((r) => setTimeout(r, 100));
    unrelatedClient.off('booking:message', leakListener);
    expect(unrelatedReceivedChat).toBe(false);
  });

  it('broadcasts workshop:created and workshop:updated with accurate non-NYC coordinates and validates invalid coords', async () => {
    const newHubEmail = `lahore.hub.${Date.now()}@automechanix.io`;
    const workshopCreatedPromise = waitForEvent(customerClient, 'workshop:created');

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Bilal Ahmad',
      email: newHubEmail,
      password: 'password123',
      role: 'business_owner',
      workshopName: 'Model Town Motors',
      address: 'Model Town Circular Rd',
      city: 'Lahore, Pakistan',
      latitude: 31.4805,
      longitude: 74.3239,
    });

    expect(regRes.status).toBe(201);
    const createdHubId = String(regRes.body.user._id);
    const createdHubToken = regRes.body.token;
    createdUserIds.push(createdHubId);

    expect(regRes.body.user.workshopProfile.location.coordinates).toEqual([
      74.3239, 31.4805,
    ]);

    const createdEvent = await workshopCreatedPromise;
    expect(createdEvent.workshopId).toBe(createdHubId);
    expect(createdEvent.latitude).toBe(31.4805);
    expect(createdEvent.longitude).toBe(74.3239);

    // Reject invalid out-of-range coordinates on PUT /api/workshops/:id
    const badCoordRes = await request(app)
      .put(`/api/workshops/${createdHubId}`)
      .set('Authorization', `Bearer ${createdHubToken}`)
      .send({
        workshopId: createdHubId,
        latitude: 999,
        longitude: 74.3239,
      });
    expect(badCoordRes.status).toBe(400);

    // Valid coordinate update broadcasts workshop:updated to customer socket
    const workshopUpdatedPromise = waitForEvent(customerClient, 'workshop:updated');
    const updateCoordRes = await request(app)
      .put(`/api/workshops/${createdHubId}`)
      .set('Authorization', `Bearer ${createdHubToken}`)
      .send({
        workshopId: createdHubId,
        latitude: 31.5204,
        longitude: 74.3587,
      });

    expect(updateCoordRes.status).toBe(200);
    expect(updateCoordRes.body.user.workshopProfile.location.coordinates).toEqual([
      74.3587, 31.5204,
    ]);

    const updatedEvent = await workshopUpdatedPromise;
    expect(updatedEvent.workshopId).toBe(createdHubId);
    expect(updatedEvent.latitude).toBe(31.5204);
    expect(updatedEvent.longitude).toBe(74.3587);
  });

  it('validates /api/location/reverse and /api/location/search parameters', async () => {
    const [badReverse, badSearch] = await Promise.all([
      request(app).get('/api/location/reverse?lat=999&lng=74.3'),
      request(app).get('/api/location/search?q=a'),
    ]);

    expect(badReverse.status).toBe(400);
    expect(badReverse.body.success).toBe(false);
    expect(badSearch.status).toBe(400);
    expect(badSearch.body.success).toBe(false);
  });
});
