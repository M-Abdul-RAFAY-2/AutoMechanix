const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const ServiceItem = require('../models/ServiceItem');
const { getDbStatus, memoryStore, persistMemoryStore } = require('../config/db');
const { signToken, sanitizeUser } = require('../middleware/authMiddleware');
const { emitRealtimeEvent } = require('../config/socket');

const parseOptionalCoordinate = (raw, min, max) => {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { provided: false, valid: true, value: null };
  }
  const num = Number(raw);
  return {
    provided: true,
    valid: Number.isFinite(num) && num >= min && num <= max,
    value: num,
  };
};

// POST /api/auth/register
const registerUser = async (req, res, next) => {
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
      bayCount,
      offersRentals = true,
      offersRepairs = true,
      latitude,
      longitude,
      vehicleMake,
      vehicleModel,
      vehicleYear,
      licensePlate,
      driverLicenseNumber,
      driverLicenseState,
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email address, and password are required.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const { isMongoConnected } = getDbStatus();

    const latCheck = parseOptionalCoordinate(latitude, -90, 90);
    const lngCheck = parseOptionalCoordinate(longitude, -180, 180);
    if (!latCheck.valid || !lngCheck.valid) {
      return res.status(400).json({
        success: false,
        message: 'Latitude must be between -90 and 90, and longitude between -180 and 180.',
      });
    }

    const lat = latCheck.provided ? latCheck.value : 40.7589;
    const lng = lngCheck.provided ? lngCheck.value : -73.9851;
    const isOwnerRole = role === 'business_owner';

    const initialVehicle =
      !isOwnerRole && (vehicleMake || vehicleModel)
        ? {
            _id: new mongoose.Types.ObjectId().toString(),
            make: vehicleMake || 'Toyota',
            model: vehicleModel || 'Camry',
            year: Number(vehicleYear) || 2023,
            licensePlate: (licensePlate || 'NY-NEW-1001').toUpperCase(),
            vin: '',
            color: 'Metallic Silver',
            mileage: 12000,
            lastServiceDate: '',
          }
        : null;

    const newUserPayload = {
      name: name.trim(),
      email: normalizedEmail,
      password: bcrypt.hashSync(password, 10),
      role: isOwnerRole ? 'business_owner' : 'customer',
      phone: phone.trim(),
      driverLicense: !isOwnerRole
        ? {
            number: (driverLicenseNumber || '').trim().toUpperCase(),
            state: (driverLicenseState || 'NY').trim().toUpperCase(),
            expiryDate: '2029-12-31',
            verified: Boolean(driverLicenseNumber && driverLicenseNumber.trim()),
          }
        : {},
      workshopProfile: isOwnerRole
        ? {
            workshopName: workshopName?.trim() || `${name.trim()}'s Auto & Fleet Hub`,
            description:
              'Full-service automotive repair workshop, digital inspections, and quality vehicle rental fleet.',
            specialty: specialty?.trim() || 'General Repair & Vehicle Rentals',
            address: address?.trim() || '350 5th Ave',
            city: city?.trim() || 'New York, NY',
            openHours: '08:00 AM - 06:00 PM',
            bayCount: Math.max(1, Number(bayCount) || 4),
            rating: 5.0,
            reviewCount: 0,
            isVerified: true,
            image: '/images/workshop-apex.jpg',
            offersRentals: Boolean(offersRentals),
            offersRepairs: Boolean(offersRepairs),
            amenities: ['Digital Inspections', 'Transparent Pricing'],
            location: {
              type: 'Point',
              coordinates: [lng, lat],
            },
          }
        : {},
      vehicleInfo: !isOwnerRole
        ? {
            make: vehicleMake || 'Toyota',
            model: vehicleModel || 'Corolla',
            year: Number(vehicleYear) || 2023,
            licensePlate: (licensePlate || 'NY-NEW-1001').toUpperCase(),
          }
        : {},
      savedVehicles: initialVehicle ? [initialVehicle] : [],
      customerLocation:
        !isOwnerRole && (address || city || (latCheck.provided && lngCheck.provided))
          ? {
              address: address ? String(address).trim() : '',
              city: city ? String(city).trim() : '',
              latitude: latCheck.provided ? latCheck.value : null,
              longitude: lngCheck.provided ? lngCheck.value : null,
            }
          : {},
    };

    let createdUser;
    if (isMongoConnected) {
      const existing = await User.findOne({ email: normalizedEmail });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email address already exists.',
        });
      }
      createdUser = await User.create(newUserPayload);

      // Seed a starter diagnostic service for newly registered workshops so they are immediately bookable
      if (isOwnerRole) {
        await ServiceItem.create({
          workshop: createdUser._id,
          name: 'Multi-Point Synthetic Oil & Safety Inspection',
          category: 'service',
          subCategory: 'Maintenance',
          sku: `SRV-${Math.floor(100 + Math.random() * 900)}`,
          description:
            'Full synthetic oil change, filter replacement, fluid top-off, and digital safety inspection.',
          price: 85.0,
          estimatedDuration: 45,
          stockQuantity: 99,
          inStock: true,
          warrantyMonths: 12,
          image: '/images/service-oil.jpg',
        });
      }
    } else {
      const existingMem = memoryStore.users.find((u) => u.email === normalizedEmail);
      if (existingMem) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email address already exists.',
        });
      }

      createdUser = {
        _id: new mongoose.Types.ObjectId().toString(),
        ...newUserPayload,
        createdAt: new Date().toISOString(),
      };
      memoryStore.users.push(createdUser);

      if (isOwnerRole) {
        memoryStore.serviceItems.unshift({
          _id: new mongoose.Types.ObjectId().toString(),
          workshop: createdUser._id,
          name: 'Multi-Point Synthetic Oil & Safety Inspection',
          category: 'service',
          subCategory: 'Maintenance',
          sku: `SRV-${Math.floor(100 + Math.random() * 900)}`,
          description:
            'Full synthetic oil change, filter replacement, fluid top-off, and digital safety inspection.',
          price: 85.0,
          estimatedDuration: 45,
          stockQuantity: 99,
          lowStockThreshold: 10,
          inStock: true,
          warrantyMonths: 12,
          supplier: 'In-House Service Bay',
          image: '/images/service-oil.jpg',
          createdAt: new Date().toISOString(),
        });
      }

      persistMemoryStore();
    }

    const sanitizedCreated = sanitizeUser(createdUser);
    if (isOwnerRole) {
      emitRealtimeEvent(
        'workshop:created',
        {
          workshopId: String(createdUser._id),
          workshopName:
            sanitizedCreated.workshopProfile?.workshopName || sanitizedCreated.name,
          address: sanitizedCreated.workshopProfile?.address || '',
          city: sanitizedCreated.workshopProfile?.city || '',
          latitude: lat,
          longitude: lng,
          user: sanitizedCreated,
          message: `New business hub registered: ${
            sanitizedCreated.workshopProfile?.workshopName || sanitizedCreated.name
          }`,
        },
        { workshopId: String(createdUser._id) }
      );
    }

    return res.status(201).json({
      success: true,
      message: isOwnerRole
        ? 'Business hub registered successfully.'
        : 'Customer account created successfully.',
      token: signToken(createdUser),
      user: sanitizedCreated,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/auth/login
const loginUser = async (req, res, next) => {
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
        message: 'No account found with that email address.',
      });
    }

    const isPasswordValid = bcrypt.compareSync(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect password. Please try again.',
      });
    }

    if (expectedRole && user.role !== expectedRole) {
      const roleLabel =
        expectedRole === 'business_owner' ? 'Business Hub Portal' : 'Customer Portal';
      return res.status(403).json({
        success: false,
        message: `This email belongs to a ${
          user.role === 'business_owner' ? 'Business Owner' : 'Customer'
        } account, not the ${roleLabel}. Switch portal tabs above to sign in.`,
      });
    }

    return res.json({
      success: true,
      token: signToken(user),
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/auth/forgot-password
const forgotPassword = async (req, res, next) => {
  try {
    const { email, newPassword } = req.body;
    if (!email || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email address and a new password (min 6 characters) are required.',
      });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const { isMongoConnected } = getDbStatus();
    const hashed = bcrypt.hashSync(newPassword, 10);

    if (isMongoConnected) {
      const user = await User.findOne({ email: normalizedEmail });
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'No registered account found for that email address.',
        });
      }
      user.password = hashed;
      await user.save();
    } else {
      const user = memoryStore.users.find((u) => u.email === normalizedEmail);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'No registered account found for that email address.',
        });
      }
      user.password = hashed;
      persistMemoryStore();
    }

    return res.json({
      success: true,
      message: 'Password updated successfully. You can now sign in with your new password.',
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/auth/me
const getCurrentUser = async (req, res, next) => {
  try {
    const userId = req.user?.id || req.query.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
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
    return next(error);
  }
};

// PUT /api/auth/profile
const updateCustomerProfile = async (req, res, next) => {
  try {
    const userId = req.user?.id || req.body.userId;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const { name, phone, driverLicense, savedVehicles, vehicleInfo, customerLocation } = req.body;
    const { isMongoConnected } = getDbStatus();

    let normalizedCustomerLocation = null;
    if (customerLocation && typeof customerLocation === 'object') {
      const cLatCheck = parseOptionalCoordinate(customerLocation.latitude, -90, 90);
      const cLngCheck = parseOptionalCoordinate(customerLocation.longitude, -180, 180);
      if (!cLatCheck.valid || !cLngCheck.valid) {
        return res.status(400).json({
          success: false,
          message: 'Latitude must be between -90 and 90, and longitude between -180 and 180.',
        });
      }
      normalizedCustomerLocation = {
        address: String(customerLocation.address || '').trim(),
        city: String(customerLocation.city || '').trim(),
        latitude: cLatCheck.provided ? cLatCheck.value : null,
        longitude: cLngCheck.provided ? cLngCheck.value : null,
      };
    }

    const normalizedSavedVehicles = Array.isArray(savedVehicles)
      ? savedVehicles.map((v) => ({
          _id: v._id || new mongoose.Types.ObjectId().toString(),
          make: String(v.make || '').trim(),
          model: String(v.model || '').trim(),
          year: Number(v.year) || 2023,
          licensePlate: String(v.licensePlate || '').trim().toUpperCase(),
          vin: String(v.vin || '').trim().toUpperCase(),
          color: String(v.color || '').trim(),
          mileage: Number(v.mileage) || 0,
          lastServiceDate: v.lastServiceDate || '',
        }))
      : null;

    if (isMongoConnected) {
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }
      if (name !== undefined) user.name = name.trim();
      if (phone !== undefined) user.phone = phone.trim();
      if (driverLicense !== undefined) {
        user.driverLicense = {
          number: String(driverLicense.number || '').trim().toUpperCase(),
          state: String(driverLicense.state || 'NY').trim().toUpperCase(),
          expiryDate: driverLicense.expiryDate || '2029-12-31',
          verified: Boolean(driverLicense.number && driverLicense.number.trim()),
        };
      }
      if (normalizedSavedVehicles !== null) {
        user.savedVehicles = normalizedSavedVehicles;
        if (normalizedSavedVehicles[0]) {
          user.vehicleInfo = {
            make: normalizedSavedVehicles[0].make,
            model: normalizedSavedVehicles[0].model,
            year: normalizedSavedVehicles[0].year,
            licensePlate: normalizedSavedVehicles[0].licensePlate,
          };
        }
      } else if (vehicleInfo) {
        user.vehicleInfo = { ...user.vehicleInfo, ...vehicleInfo };
      }
      if (normalizedCustomerLocation) {
        user.customerLocation = normalizedCustomerLocation;
      }
      await user.save();
      return res.json({
        success: true,
        message: 'Profile & garage saved successfully.',
        user: sanitizeUser(user),
      });
    }

    const idx = memoryStore.users.findIndex((u) => String(u._id) === String(userId));
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    const user = memoryStore.users[idx];
    if (name !== undefined) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (driverLicense !== undefined) {
      user.driverLicense = {
        number: String(driverLicense.number || '').trim().toUpperCase(),
        state: String(driverLicense.state || 'NY').trim().toUpperCase(),
        expiryDate: driverLicense.expiryDate || '2029-12-31',
        verified: Boolean(driverLicense.number && driverLicense.number.trim()),
      };
    }
    if (normalizedSavedVehicles !== null) {
      user.savedVehicles = normalizedSavedVehicles;
      if (normalizedSavedVehicles[0]) {
        user.vehicleInfo = {
          make: normalizedSavedVehicles[0].make,
          model: normalizedSavedVehicles[0].model,
          year: normalizedSavedVehicles[0].year,
          licensePlate: normalizedSavedVehicles[0].licensePlate,
        };
      }
    } else if (vehicleInfo) {
      user.vehicleInfo = { ...user.vehicleInfo, ...vehicleInfo };
    }
    if (normalizedCustomerLocation) {
      user.customerLocation = normalizedCustomerLocation;
    }
    persistMemoryStore();

    return res.json({
      success: true,
      message: 'Profile & garage saved successfully.',
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/auth/demo-accounts
const getDemoAccounts = async (req, res, next) => {
  try {
    const { isMongoConnected } = getDbStatus();
    const allUsers = isMongoConnected ? await User.find({}).lean() : memoryStore.users;

    const sanitized = allUsers.map((u) => sanitizeUser(u));
    return res.json({
      success: true,
      accounts: sanitized,
      defaultCredentialsNote: 'Seeded demo accounts use password: password123',
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  registerUser,
  loginUser,
  forgotPassword,
  getCurrentUser,
  updateCustomerProfile,
  getDemoAccounts,
  sanitizeUser,
};
