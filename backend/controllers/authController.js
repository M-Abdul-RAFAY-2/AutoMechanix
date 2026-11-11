const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { getDbStatus, memoryStore } = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'automechanix_super_secret_jwt_key_2026';

const sanitizeUser = (userObj) => {
  if (!userObj) return null;
  const plain = userObj.toObject ? userObj.toObject() : { ...userObj };
  delete plain.password;
  return plain;
};

const signToken = (user) => {
  return jwt.sign(
    { id: String(user._id), email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role = 'customer',
      phone = '',
      workshopName,
      address,
      city,
      specialty,
      latitude,
      longitude,
      vehicleMake,
      vehicleModel,
      vehicleYear,
      licensePlate,
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const { isMongoConnected } = getDbStatus();

    const lat = Number.isFinite(Number(latitude)) ? Number(latitude) : 40.7589;
    const lng = Number.isFinite(Number(longitude)) ? Number(longitude) : -73.9851;

    const newUserPayload = {
      name: name.trim(),
      email: normalizedEmail,
      password: bcrypt.hashSync(password, 10),
      role: role === 'business_owner' ? 'business_owner' : 'customer',
      phone,
      workshopProfile:
        role === 'business_owner'
          ? {
              workshopName: workshopName || `${name.trim()}'s Auto Workshop`,
              description:
                'Full-service automotive repair, preventative maintenance, and OEM replacement parts.',
              specialty: specialty || 'General Repair & Diagnostics',
              address: address || '350 5th Ave',
              city: city || 'New York, NY',
              openHours: '08:00 AM - 06:00 PM',
              bayCount: 4,
              rating: 5.0,
              reviewCount: 1,
              isVerified: true,
              location: {
                type: 'Point',
                coordinates: [lng, lat],
              },
            }
          : {},
      vehicleInfo:
        role === 'customer'
          ? {
              make: vehicleMake || 'Toyota',
              model: vehicleModel || 'Corolla',
              year: Number(vehicleYear) || 2023,
              licensePlate: licensePlate || 'NY-NEW-1001',
            }
          : {},
    };

    if (isMongoConnected) {
      const existing = await User.findOne({ email: normalizedEmail });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists.',
        });
      }
      const created = await User.create(newUserPayload);
      return res.status(201).json({
        success: true,
        token: signToken(created),
        user: sanitizeUser(created),
      });
    }

    const existingMem = memoryStore.users.find((u) => u.email === normalizedEmail);
    if (existingMem) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const memUser = {
      _id: new mongoose.Types.ObjectId().toString(),
      ...newUserPayload,
      createdAt: new Date().toISOString(),
    };
    memoryStore.users.push(memUser);

    return res.status(201).json({
      success: true,
      token: signToken(memUser),
      user: sanitizeUser(memUser),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to register user.',
      error: error.message,
    });
  }
};

// POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { email, password, expectedRole } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const { isMongoConnected } = getDbStatus();

    const user = isMongoConnected
      ? await User.findOne({ email: normalizedEmail })
      : memoryStore.users.find((u) => u.email === normalizedEmail);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isPasswordValid = bcrypt.compareSync(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // Enforce strict portal role separation if expectedRole is specified
    if (expectedRole && user.role !== expectedRole) {
      const roleLabel =
        expectedRole === 'business_owner'
          ? 'Business Owner Portal'
          : 'Customer Portal';
      return res.status(403).json({
        success: false,
        message: `This account is not registered for the ${roleLabel}. Please use the ${
          user.role === 'business_owner' ? 'Business Owner' : 'Customer'
        } login.`,
      });
    }

    return res.json({
      success: true,
      token: signToken(user),
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Login failed.',
      error: error.message,
    });
  }
};

// GET /api/auth/me
const getCurrentUser = async (req, res) => {
  try {
    let userId = req.query.userId;
    const authHeader = req.headers.authorization;

    if (!userId && authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET);
      userId = decoded.id;
    }

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID or Bearer token required.',
      });
    }

    const { isMongoConnected } = getDbStatus();
    const user = isMongoConnected
      ? await User.findById(userId)
      : memoryStore.users.find((u) => String(u._id) === String(userId));

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.json({
      success: true,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired session.',
      error: error.message,
    });
  }
};

// GET /api/auth/demo-accounts
const getDemoAccounts = async (req, res) => {
  try {
    const { isMongoConnected } = getDbStatus();
    const allUsers = isMongoConnected
      ? await User.find({}).lean()
      : memoryStore.users;

    const sanitized = allUsers.map((u) => sanitizeUser(u));
    return res.json({
      success: true,
      accounts: sanitized,
      defaultCredentialsNote: 'All demo accounts use password: password123',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to load demo accounts.',
      error: error.message,
    });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
  getDemoAccounts,
};
