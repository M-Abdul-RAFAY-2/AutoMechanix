const {
  signToken,
  verifyToken,
  protect,
  authorizeRoles,
} = require('../../middleware/authMiddleware');

const createMockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe('Backend Unit Tests: JWT & Auth/RBAC Middleware', () => {
  describe('signToken & verifyToken', () => {
    it('creates a verifiable JWT encoding id, email, and role', () => {
      const token = signToken({
        _id: '673200000000000000000201',
        email: 'alex.mercer@customer.io',
        role: 'customer',
      });

      expect(typeof token).toBe('string');
      const decoded = verifyToken(token);
      expect(decoded.id).toBe('673200000000000000000201');
      expect(decoded.email).toBe('alex.mercer@customer.io');
      expect(decoded.role).toBe('customer');
      expect(decoded.exp).toBeDefined();
    });

    it('throws an error for a tampered or malformed JWT', () => {
      expect(() => verifyToken('invalid.jwt.token')).toThrow();
    });
  });

  describe('protect middleware', () => {
    it('populates req.user and calls next() when a valid Bearer token is provided', () => {
      const token = signToken({
        _id: '673200000000000000000101',
        email: 'marcus@apexauto.io',
        role: 'business_owner',
      });

      const req = { headers: { authorization: `Bearer ${token}` } };
      const res = createMockRes();
      const next = jest.fn();

      protect(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(req.user).toEqual({
        id: '673200000000000000000101',
        _id: '673200000000000000000101',
        email: 'marcus@apexauto.io',
        role: 'business_owner',
      });
      expect(res.status).not.toHaveBeenCalled();
    });

    it('returns 401 when Authorization header is missing', () => {
      const req = { headers: {} };
      const res = createMockRes();
      const next = jest.fn();

      protect(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: false })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 401 when Authorization header does not use Bearer scheme', () => {
      const req = { headers: { authorization: 'Basic abc123' } };
      const res = createMockRes();
      const next = jest.fn();

      protect(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 401 when Bearer token is invalid or expired', () => {
      const req = { headers: { authorization: 'Bearer malformed.token.here' } };
      const res = createMockRes();
      const next = jest.fn();

      protect(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: expect.stringMatching(/invalid or expired/i),
        })
      );
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('authorizeRoles middleware', () => {
    it('calls next() when req.user.role is included in allowed roles', () => {
      const middleware = authorizeRoles('business_owner');
      const req = { user: { id: '1', role: 'business_owner' } };
      const res = createMockRes();
      const next = jest.fn();

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });

    it('returns 403 when req.user.role is not permitted', () => {
      const middleware = authorizeRoles('business_owner');
      const req = { user: { id: '2', role: 'customer' } };
      const res = createMockRes();
      const next = jest.fn();

      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: expect.stringMatching(/access denied/i),
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 401 when req.user is missing', () => {
      const middleware = authorizeRoles('customer');
      const req = {};
      const res = createMockRes();
      const next = jest.fn();

      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });
  });
});
