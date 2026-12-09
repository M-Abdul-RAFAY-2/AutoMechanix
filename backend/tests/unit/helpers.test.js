const { calculateDistanceKm } = require('../../config/db');
const { sanitizeUser } = require('../../middleware/authMiddleware');
const authController = require('../../controllers/authController');

describe('Backend Unit Tests: Geospatial & Sanitization Helpers', () => {
  describe('calculateDistanceKm (Haversine formula)', () => {
    it('returns 0 when source and destination coordinates are identical', () => {
      const dist = calculateDistanceKm(40.7589, -73.9934, 40.7589, -73.9934);
      expect(dist).toBe(0);
    });

    it('calculates accurate distance between Midtown Manhattan and SoHo (~4.09 km)', () => {
      // Apex Hub (40.7589, -73.9934) -> Volt Hub (40.7223, -73.9977)
      const dist = calculateDistanceKm(40.7589, -73.9934, 40.7223, -73.9977);
      expect(dist).toBeGreaterThan(3.8);
      expect(dist).toBeLessThan(4.3);
    });

    it('handles equator and prime meridian coordinates accurately (~111.19 km per degree)', () => {
      const dist = calculateDistanceKm(0, 0, 0, 1);
      expect(dist).toBeGreaterThan(111.0);
      expect(dist).toBeLessThan(111.4);
    });

    it('returns null when any coordinate parameter is undefined', () => {
      expect(calculateDistanceKm(undefined, -73.99, 40.72, -73.99)).toBeNull();
      expect(calculateDistanceKm(40.75, undefined, 40.72, -73.99)).toBeNull();
      expect(calculateDistanceKm(40.75, -73.99, undefined, -73.99)).toBeNull();
      expect(calculateDistanceKm(40.75, -73.99, 40.72, undefined)).toBeNull();
    });
  });

  describe('sanitizeUser', () => {
    it('strips the password hash from a plain user object while preserving safe fields', () => {
      const rawUser = {
        _id: '673200000000000000000201',
        name: 'Alex Mercer',
        email: 'alex.mercer@customer.io',
        password: '$2a$10$hashedpasswordvalue',
        role: 'customer',
        phone: '+1 (917) 555-0420',
      };

      const sanitized = sanitizeUser(rawUser);
      expect(sanitized).not.toHaveProperty('password');
      expect(sanitized).toEqual({
        _id: '673200000000000000000201',
        name: 'Alex Mercer',
        email: 'alex.mercer@customer.io',
        role: 'customer',
        phone: '+1 (917) 555-0420',
      });
      // Ensures input object was not mutated
      expect(rawUser.password).toBe('$2a$10$hashedpasswordvalue');
    });

    it('strips password from Mongoose-style documents implementing .toObject()', () => {
      const mongooseLikeDoc = {
        toObject: () => ({
          _id: '673200000000000000000101',
          name: 'Marcus Vance',
          email: 'marcus@apexauto.io',
          password: '$2a$10$secretHashValue',
          role: 'business_owner',
        }),
      };

      const sanitized = authController.sanitizeUser(mongooseLikeDoc);
      expect(sanitized).not.toHaveProperty('password');
      expect(sanitized.role).toBe('business_owner');
      expect(sanitized.email).toBe('marcus@apexauto.io');
    });

    it('returns null when given null or undefined', () => {
      expect(sanitizeUser(null)).toBeNull();
      expect(sanitizeUser(undefined)).toBeNull();
    });
  });
});
