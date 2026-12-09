const request = require('supertest');
const app = require('../../app');
const ServiceItem = require('../../models/ServiceItem');
const RentalVehicle = require('../../models/RentalVehicle');
const Booking = require('../../models/Booking');
const {
  getDbStatus,
  resetMemoryStore,
  disconnectDB,
  getDateOffset,
} = require('../../config/db');

describe('Backend Integration Tests: Core CRUD Lifecycles & RBAC', () => {
  const OWNER_WORKSHOP_ID = '673200000000000000000101';
  const CUSTOMER_ID = '673200000000000000000201';
  const SEEDED_SERVICE_ID = '673200000000000000000301';

  let ownerToken = '';
  let customerToken = '';
  const createdBookingIds = [];
  const createdServiceIds = [];
  const createdVehicleIds = [];

  beforeAll(async () => {
    await app.initializeApp();
    resetMemoryStore();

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
  });

  afterAll(async () => {
    const { isMongoConnected } = getDbStatus();
    if (isMongoConnected) {
      await Promise.all([
        ...createdBookingIds.map((id) => Booking.findByIdAndDelete(id).catch(() => {})),
        ...createdServiceIds.map((id) => ServiceItem.findByIdAndDelete(id).catch(() => {})),
        ...createdVehicleIds.map((id) => RentalVehicle.findByIdAndDelete(id).catch(() => {})),
      ]);
    }
    resetMemoryStore();
    await disconnectDB();
  });

  describe('1. ServiceItem / Parts Inventory CRUD Lifecycle', () => {
    let createdItemId = '';

    it('POST -> GET -> PUT -> PATCH stock -> DELETE works for business_owner', async () => {
      // CREATE
      const createRes = await request(app)
        .post('/api/services')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          workshop: OWNER_WORKSHOP_ID,
          name: 'Test OEM Spark Plug Kit (4-Pack)',
          category: 'part',
          subCategory: 'Maintenance',
          sku: 'PRT-SPK-404',
          price: 49.5,
          stockQuantity: 15,
          lowStockThreshold: 5,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.success).toBe(true);
      createdItemId = String(createRes.body.item._id);
      createdServiceIds.push(createdItemId);

      // READ
      const listRes = await request(app).get(
        `/api/services?workshopId=${OWNER_WORKSHOP_ID}&search=Spark%20Plug`
      );
      expect(listRes.status).toBe(200);
      expect(listRes.body.items.some((i) => String(i._id) === createdItemId)).toBe(true);

      // UPDATE
      const updateRes = await request(app)
        .put(`/api/services/${createdItemId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ price: 54.0 });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.item.price).toBe(54);

      // PATCH STOCK
      const stockRes = await request(app)
        .patch(`/api/services/${createdItemId}/stock`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ delta: -3 });
      expect(stockRes.status).toBe(200);
      expect(stockRes.body.item.stockQuantity).toBe(12);

      // DELETE
      const deleteRes = await request(app)
        .delete(`/api/services/${createdItemId}`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);
    });
  });

  describe('2. RentalVehicle Fleet CRUD Lifecycle', () => {
    let createdVehicleId = '';

    it('POST -> GET -> PUT -> DELETE works for business_owner', async () => {
      const createRes = await request(app)
        .post('/api/vehicles')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          workshop: OWNER_WORKSHOP_ID,
          make: 'Toyota',
          model: 'Camry Hybrid XLE',
          year: 2025,
          category: 'Sedan',
          licensePlate: 'TST-HYB1',
          fuelType: 'Hybrid',
          dailyRate: 79,
          mileage: 2100,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.success).toBe(true);
      createdVehicleId = String(createRes.body.vehicle._id);
      createdVehicleIds.push(createdVehicleId);

      const getRes = await request(app).get(
        `/api/vehicles?workshopId=${OWNER_WORKSHOP_ID}&search=TST-HYB1`
      );
      expect(getRes.status).toBe(200);
      expect(getRes.body.vehicles.some((v) => String(v._id) === createdVehicleId)).toBe(true);

      const putRes = await request(app)
        .put(`/api/vehicles/${createdVehicleId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ dailyRate: 84, conditionNotes: 'Updated rate for integration test' });
      expect(putRes.status).toBe(200);
      expect(putRes.body.vehicle.dailyRate).toBe(84);

      const delRes = await request(app)
        .delete(`/api/vehicles/${createdVehicleId}`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);
    });
  });

  describe('3. Repair Booking Lifecycle & Additional Estimate Approval', () => {
    let createdBookingId = '';

    it('Customer creates booking -> Owner updates status & sends estimate -> Customer approves estimate', async () => {
      const bookingRes = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          customerId: CUSTOMER_ID,
          customerName: 'Alex Mercer',
          customerEmail: 'alex.mercer@customer.io',
          workshopId: OWNER_WORKSHOP_ID,
          itemIds: [SEEDED_SERVICE_ID],
          scheduledDate: getDateOffset(2),
          timeSlot: '11:00 AM',
          vehicleDetails: {
            make: 'Honda',
            model: 'Civic Touring',
            year: 2023,
            licensePlate: 'NY-KXZ-4821',
          },
        });

      expect(bookingRes.status).toBe(201);
      expect(bookingRes.body.success).toBe(true);
      createdBookingId = String(bookingRes.body.booking._id);
      createdBookingIds.push(createdBookingId);
      const originalTotal = Number(bookingRes.body.booking.totalPrice);

      // Owner updates status, assigns bay/technician, and dispatches an additional work estimate
      const statusRes = await request(app)
        .patch(`/api/bookings/${createdBookingId}/status`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          status: 'in_progress',
          bayAssigned: 'Bay 3',
          assignedTechnician: 'Elena Diagnostic Specialist',
          additionalWorkEstimate: {
            description: 'Replace worn serpentine belt',
            amount: 120,
            status: 'pending_approval',
          },
        });

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.booking.status).toBe('in_progress');
      expect(statusRes.body.booking.bayAssigned).toBe('Bay 3');
      expect(statusRes.body.booking.additionalWorkEstimate.status).toBe('pending_approval');

      // Customer approves estimate and totalPrice increases by $120
      const approveRes = await request(app)
        .patch(`/api/bookings/${createdBookingId}/estimate-response`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ decision: 'approved' });

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.booking.additionalWorkEstimate.status).toBe('approved');
      expect(Number(approveRes.body.booking.totalPrice)).toBeCloseTo(originalTotal + 120, 2);
    });
  });

  describe('4. Role-Based Access Control (RBAC) Enforcement', () => {
    it('blocks customer role from calling owner-only endpoints (403 Forbidden)', async () => {
      const [servicePost, vehiclePost, analyticsGet] = await Promise.all([
        request(app)
          .post('/api/services')
          .set('Authorization', `Bearer ${customerToken}`)
          .send({ workshop: OWNER_WORKSHOP_ID, name: 'Unauthorized Item', price: 25 }),
        request(app)
          .post('/api/vehicles')
          .set('Authorization', `Bearer ${customerToken}`)
          .send({
            workshop: OWNER_WORKSHOP_ID,
            make: 'Ford',
            model: 'Focus',
            licensePlate: 'NO-AUTH',
            dailyRate: 50,
          }),
        request(app)
          .get(`/api/analytics/owner/${OWNER_WORKSHOP_ID}`)
          .set('Authorization', `Bearer ${customerToken}`),
      ]);

      expect(servicePost.status).toBe(403);
      expect(vehiclePost.status).toBe(403);
      expect(analyticsGet.status).toBe(403);
    });

    it('rejects unauthenticated requests to protected mutation routes (401 Unauthorized)', async () => {
      const res = await request(app).post('/api/services').send({
        workshop: OWNER_WORKSHOP_ID,
        name: 'No Token Item',
        price: 15,
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });
});
