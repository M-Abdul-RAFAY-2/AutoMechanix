const request = require('supertest');
const app = require('../../app');
const User = require('../../models/User');
const { getDbStatus, resetMemoryStore, disconnectDB } = require('../../config/db');

describe('Backend Integration Tests: Authentication & Session API (/api/auth)', () => {
  const testEmail = `test.driver.${Date.now()}@automechanix.io`;
  let registeredToken = '';
  let createdUserId = '';

  beforeAll(async () => {
    await app.initializeApp();
    resetMemoryStore();
  });

  afterAll(async () => {
    const { isMongoConnected } = getDbStatus();
    if (isMongoConnected && createdUserId) {
      await User.findByIdAndDelete(createdUserId).catch(() => {});
    }
    resetMemoryStore();
    await disconnectDB();
  });

  it('POST /api/auth/register creates a new customer, returns JWT, and strips password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Jordan Test Driver',
        email: testEmail,
        password: 'securePassword123',
        role: 'customer',
        phone: '+1 (555) 123-4567',
        vehicleMake: 'Mazda',
        vehicleModel: 'CX-5',
        vehicleYear: 2024,
        licensePlate: 'TST-9012',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe(testEmail.toLowerCase());
    expect(res.body.user.role).toBe('customer');
    expect(res.body.user.password).toBeUndefined();

    registeredToken = res.body.token;
    createdUserId = res.body.user._id;
  });

  it('POST /api/auth/register rejects duplicate email addresses with 409', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Duplicate Driver',
        email: testEmail,
        password: 'securePassword123',
        role: 'customer',
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/already exists/i);
  });

  it('POST /api/auth/login succeeds with valid credentials and returns JWT', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: 'securePassword123',
        expectedRole: 'customer',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe(testEmail.toLowerCase());
    expect(res.body.user.password).toBeUndefined();
  });

  it('POST /api/auth/login rejects incorrect password with 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: 'wrongPassword999',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/auth/login rejects cross-portal role mismatch with 403', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: 'securePassword123',
        expectedRole: 'business_owner',
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/auth/me returns sanitized profile for valid Bearer JWT', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${registeredToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user.email).toBe(testEmail.toLowerCase());
    expect(res.body.user.password).toBeUndefined();
  });

  it('GET /api/auth/me rejects missing or invalid JWT with 401', async () => {
    const missingRes = await request(app).get('/api/auth/me');
    expect(missingRes.status).toBe(401);
    expect(missingRes.body.success).toBe(false);

    const invalidRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.success).toBe(false);
  });
});
