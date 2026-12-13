const User = require('../models/User');
const ServiceItem = require('../models/ServiceItem');
const Booking = require('../models/Booking');
const RentalVehicle = require('../models/RentalVehicle');
const RentalBooking = require('../models/RentalBooking');
const Review = require('../models/Review');
const {
  getDbStatus,
  memoryStore,
  persistMemoryStore,
  calculateDistanceKm,
  getDateOffset,
} = require('../config/db');

const { sanitizeUser } = require('../middleware/authMiddleware');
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

const STANDARD_TIME_SLOTS = [
  '08:30 AM',
  '09:00 AM',
  '10:30 AM',
  '11:00 AM',
  '01:00 PM',
  '02:30 PM',
  '04:00 PM',
  '05:00 PM',
];

// GET /api/workshops
const getWorkshops = async (req, res, next) => {
  try {
    const { lat, lng, radiusKm, search, specialty, date, offersRentals, offersRepairs } =
      req.query;
    const targetDate = date || getDateOffset(0);
    const { isMongoConnected } = getDbStatus();

    const [rawOwners, allItems, dateBookings, allVehicles, allReviews] =
      isMongoConnected
        ? await Promise.all([
            User.find({ role: 'business_owner' }).lean(),
            ServiceItem.find({}).lean(),
            Booking.find({
              scheduledDate: targetDate,
              status: { $ne: 'cancelled' },
            }).lean(),
            RentalVehicle.find({}).lean(),
            Review.find({}).sort({ createdAt: -1 }).lean(),
          ])
        : [
            memoryStore.users.filter((u) => u.role === 'business_owner'),
            memoryStore.serviceItems,
            memoryStore.bookings.filter(
              (b) => b.scheduledDate === targetDate && b.status !== 'cancelled'
            ),
            memoryStore.rentalVehicles || [],
            memoryStore.reviews || [],
          ];

    const parsedLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const parsedLng = lng !== undefined && lng !== '' ? Number(lng) : null;
    const parsedRadius =
      radiusKm !== undefined && radiusKm !== '' ? Number(radiusKm) : null;

    let workshops = rawOwners.map((owner) => {
      const clean = sanitizeUser(owner);
      const profile = clean.workshopProfile || {};
      const coords =
        profile.location && Array.isArray(profile.location.coordinates)
          ? profile.location.coordinates
          : [-73.9851, 40.7589];
      const workshopLng = Number(coords[0]);
      const workshopLat = Number(coords[1]);

      const distanceKm =
        parsedLat !== null &&
        parsedLng !== null &&
        Number.isFinite(parsedLat) &&
        Number.isFinite(parsedLng)
          ? calculateDistanceKm(parsedLat, parsedLng, workshopLat, workshopLng)
          : null;

      const workshopItems = allItems
        .filter((item) => String(item.workshop) === String(clean._id))
        .map((item) => ({ ...item, _id: String(item._id), workshop: String(item.workshop) }));
      const services = workshopItems.filter((i) => i.category === 'service');
      const parts = workshopItems.filter((i) => i.category === 'part');

      const workshopFleet = allVehicles
        .filter((v) => String(v.workshop) === String(clean._id))
        .map((v) => ({ ...v, _id: String(v._id), workshop: String(v.workshop) }));
      const availableFleet = workshopFleet.filter((v) => v.status === 'available');

      const workshopReviews = allReviews.filter(
        (r) => String(r.workshopId) === String(clean._id)
      );

      const startingPrice =
        services.length > 0
          ? Math.min(...services.map((s) => Number(s.price)))
          : workshopItems.length > 0
          ? Math.min(...workshopItems.map((s) => Number(s.price)))
          : 59.99;

      const startingDailyRate =
        workshopFleet.length > 0
          ? Math.min(...workshopFleet.map((v) => Number(v.dailyRate)))
          : null;

      const bayCount = Number(profile.bayCount) || 4;
      const workshopBookingsToday = dateBookings.filter(
        (b) => String(b.workshop) === String(clean._id)
      );
      const slotCounts = {};
      workshopBookingsToday.forEach((b) => {
        slotCounts[b.timeSlot] = (slotCounts[b.timeSlot] || 0) + 1;
      });
      const availableSlots = STANDARD_TIME_SLOTS.filter(
        (slot) => (slotCounts[slot] || 0) < bayCount
      );

      return {
        _id: String(clean._id),
        ownerName: clean.name,
        email: clean.email,
        phone: clean.phone,
        workshopName: profile.workshopName || `${clean.name}'s Workshop`,
        description: profile.description || '',
        specialty: profile.specialty || 'General Repair & Diagnostics',
        address: profile.address || '',
        city: profile.city || '',
        openHours: profile.openHours || '08:00 AM - 06:00 PM',
        bayCount,
        rating: Number(profile.rating || 4.8),
        reviewCount: Number(profile.reviewCount || 0),
        isVerified: profile.isVerified !== false,
        image: profile.image || '/images/workshop-apex.jpg',
        offersRentals: profile.offersRentals !== false,
        offersRepairs: profile.offersRepairs !== false,
        amenities: Array.isArray(profile.amenities) ? profile.amenities : [],
        location: {
          type: 'Point',
          coordinates: [workshopLng, workshopLat],
        },
        latitude: workshopLat,
        longitude: workshopLng,
        distanceKm,
        serviceCount: services.length,
        partCount: parts.length,
        fleetCount: workshopFleet.length,
        availableFleetCount: availableFleet.length,
        startingPrice,
        startingDailyRate,
        catalog: workshopItems,
        fleet: workshopFleet,
        reviews: workshopReviews.slice(0, 5),
        availableSlots,
        bookedSlotsCount: workshopBookingsToday.length,
      };
    });

    if (
      parsedLat !== null &&
      parsedLng !== null &&
      parsedRadius !== null &&
      Number.isFinite(parsedRadius) &&
      parsedRadius > 0
    ) {
      workshops = workshops.filter(
        (w) => w.distanceKm !== null && w.distanceKm <= parsedRadius
      );
    }

    if (offersRentals === 'true') {
      workshops = workshops.filter((w) => w.offersRentals && w.fleetCount > 0);
    }

    if (offersRepairs === 'true') {
      workshops = workshops.filter((w) => w.offersRepairs);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      workshops = workshops.filter(
        (w) =>
          w.workshopName.toLowerCase().includes(q) ||
          w.address.toLowerCase().includes(q) ||
          w.city.toLowerCase().includes(q) ||
          w.specialty.toLowerCase().includes(q) ||
          w.description.toLowerCase().includes(q) ||
          w.catalog.some((item) => item.name.toLowerCase().includes(q)) ||
          w.fleet.some((v) =>
            `${v.make} ${v.model} ${v.category}`.toLowerCase().includes(q)
          )
      );
    }

    if (specialty && specialty !== 'all') {
      workshops = workshops.filter((w) =>
        w.specialty.toLowerCase().includes(specialty.toLowerCase())
      );
    }

    if (parsedLat !== null && parsedLng !== null) {
      workshops.sort((a, b) => (a.distanceKm || 0) - (b.distanceKm || 0));
    }

    return res.json({
      success: true,
      count: workshops.length,
      searchCenter:
        parsedLat !== null && parsedLng !== null
          ? { latitude: parsedLat, longitude: parsedLng, radiusKm: parsedRadius }
          : null,
      workshops,
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/workshops/:id
const getWorkshopById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const targetDate = req.query.date || getDateOffset(0);
    const { isMongoConnected } = getDbStatus();

    const owner = isMongoConnected
      ? await User.findById(id).lean()
      : memoryStore.users.find((u) => String(u._id) === String(id));

    if (!owner || owner.role !== 'business_owner') {
      return res.status(404).json({
        success: false,
        message: 'Workshop hub not found.',
      });
    }

    const [catalog, fleet, bookingsOnDate, reviews] = isMongoConnected
      ? await Promise.all([
          ServiceItem.find({ workshop: id }).lean(),
          RentalVehicle.find({ workshop: id }).lean(),
          Booking.find({
            workshop: id,
            scheduledDate: targetDate,
            status: { $ne: 'cancelled' },
          }).lean(),
          Review.find({ workshopId: id }).sort({ createdAt: -1 }).lean(),
        ])
      : [
          memoryStore.serviceItems.filter((item) => String(item.workshop) === String(id)),
          (memoryStore.rentalVehicles || []).filter((v) => String(v.workshop) === String(id)),
          memoryStore.bookings.filter(
            (b) =>
              String(b.workshop) === String(id) &&
              b.scheduledDate === targetDate &&
              b.status !== 'cancelled'
          ),
          (memoryStore.reviews || []).filter((r) => String(r.workshopId) === String(id)),
        ];

    const profile = owner.workshopProfile || {};
    const bayCount = Number(profile.bayCount) || 4;
    const slotCounts = {};
    bookingsOnDate.forEach((b) => {
      slotCounts[b.timeSlot] = (slotCounts[b.timeSlot] || 0) + 1;
    });
    const availableSlots = STANDARD_TIME_SLOTS.filter(
      (slot) => (slotCounts[slot] || 0) < bayCount
    );
    const coords =
      profile.location && Array.isArray(profile.location.coordinates)
        ? profile.location.coordinates
        : [-73.9851, 40.7589];

    return res.json({
      success: true,
      workshop: {
        _id: String(owner._id),
        ownerName: owner.name,
        email: owner.email,
        phone: owner.phone,
        workshopName: profile.workshopName || `${owner.name}'s Workshop`,
        description: profile.description || '',
        specialty: profile.specialty || 'General Repair & Diagnostics',
        address: profile.address || '',
        city: profile.city || '',
        openHours: profile.openHours || '08:00 AM - 06:00 PM',
        bayCount,
        rating: Number(profile.rating || 4.8),
        reviewCount: Number(profile.reviewCount || 0),
        image: profile.image || '/images/workshop-apex.jpg',
        offersRentals: profile.offersRentals !== false,
        offersRepairs: profile.offersRepairs !== false,
        amenities: Array.isArray(profile.amenities) ? profile.amenities : [],
        latitude: Number(coords[1]),
        longitude: Number(coords[0]),
        location: {
          type: 'Point',
          coordinates: [Number(coords[0]), Number(coords[1])],
        },
        catalog,
        fleet,
        reviews,
        availableSlots,
        allTimeSlots: STANDARD_TIME_SLOTS,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/workshops/profile or PUT /api/workshops/:id
const updateWorkshopProfile = async (req, res, next) => {
  try {
    const {
      workshopId,
      ownerName,
      phone,
      workshopName,
      description,
      specialty,
      address,
      city,
      openHours,
      bayCount,
      image,
      offersRentals,
      offersRepairs,
      amenities,
      latitude,
      longitude,
    } = req.body;

    const targetId = req.params.id || workshopId;
    if (!targetId) {
      return res.status(400).json({
        success: false,
        message: 'workshopId is required to update profile.',
      });
    }

    const latCheck = parseOptionalCoordinate(latitude, -90, 90);
    const lngCheck = parseOptionalCoordinate(longitude, -180, 180);
    if (!latCheck.valid || !lngCheck.valid) {
      return res.status(400).json({
        success: false,
        message: 'Latitude must be between -90 and 90, and longitude between -180 and 180.',
      });
    }

    const { isMongoConnected } = getDbStatus();

    const applyUpdates = (user) => {
      if (ownerName !== undefined) user.name = ownerName;
      if (phone !== undefined) user.phone = phone;

      const currentProfile = user.workshopProfile?.toObject
        ? user.workshopProfile.toObject()
        : user.workshopProfile || {};
      const currentCoords =
        currentProfile.location && Array.isArray(currentProfile.location.coordinates)
          ? currentProfile.location.coordinates
          : [-73.9851, 40.7589];

      const nextLat = latCheck.provided ? latCheck.value : Number(currentCoords[1]);
      const nextLng = lngCheck.provided ? lngCheck.value : Number(currentCoords[0]);

      user.workshopProfile = {
        ...currentProfile,
        workshopName:
          workshopName !== undefined ? workshopName : currentProfile.workshopName,
        description:
          description !== undefined ? description : currentProfile.description,
        specialty: specialty !== undefined ? specialty : currentProfile.specialty,
        address: address !== undefined ? address : currentProfile.address,
        city: city !== undefined ? city : currentProfile.city,
        openHours: openHours !== undefined ? openHours : currentProfile.openHours,
        bayCount: bayCount !== undefined ? Number(bayCount) : currentProfile.bayCount,
        image: image !== undefined ? image : currentProfile.image,
        offersRentals:
          offersRentals !== undefined ? Boolean(offersRentals) : currentProfile.offersRentals,
        offersRepairs:
          offersRepairs !== undefined ? Boolean(offersRepairs) : currentProfile.offersRepairs,
        amenities: Array.isArray(amenities) ? amenities : currentProfile.amenities || [],
        location: {
          type: 'Point',
          coordinates: [nextLng, nextLat],
        },
      };
    };

    if (isMongoConnected) {
      const user = await User.findById(targetId);
      if (!user || user.role !== 'business_owner') {
        return res.status(404).json({
          success: false,
          message: 'Business Owner workshop not found.',
        });
      }

      applyUpdates(user);
      await user.save();

      if (workshopName) {
        await Promise.all([
          Booking.updateMany({ workshop: targetId }, { $set: { workshopName } }),
          RentalBooking.updateMany({ workshop: targetId }, { $set: { workshopName } }),
        ]);
      }

      const sanitized = sanitizeUser(user);
      const updatedCoords = sanitized.workshopProfile?.location?.coordinates || [];
      emitRealtimeEvent(
        'workshop:updated',
        {
          workshopId: String(targetId),
          workshopName: sanitized.workshopProfile?.workshopName || sanitized.name,
          address: sanitized.workshopProfile?.address || '',
          city: sanitized.workshopProfile?.city || '',
          latitude: Number(updatedCoords[1]),
          longitude: Number(updatedCoords[0]),
          user: sanitized,
          message: `Hub updated: ${sanitized.workshopProfile?.workshopName || sanitized.name}`,
        },
        { workshopId: String(targetId) }
      );

      return res.json({
        success: true,
        message: 'Workshop & Fleet Hub profile updated.',
        user: sanitized,
      });
    }

    const idx = memoryStore.users.findIndex(
      (u) => String(u._id) === String(targetId) && u.role === 'business_owner'
    );
    if (idx === -1) {
      return res.status(404).json({
        success: false,
        message: 'Business Owner workshop not found.',
      });
    }

    applyUpdates(memoryStore.users[idx]);
    if (workshopName) {
      memoryStore.bookings.forEach((b) => {
        if (String(b.workshop) === String(targetId)) b.workshopName = workshopName;
      });
      (memoryStore.rentalBookings || []).forEach((r) => {
        if (String(r.workshop) === String(targetId)) r.workshopName = workshopName;
      });
    }
    persistMemoryStore();

    const sanitizedMem = sanitizeUser(memoryStore.users[idx]);
    const memCoords = sanitizedMem.workshopProfile?.location?.coordinates || [];
    emitRealtimeEvent(
      'workshop:updated',
      {
        workshopId: String(targetId),
        workshopName: sanitizedMem.workshopProfile?.workshopName || sanitizedMem.name,
        address: sanitizedMem.workshopProfile?.address || '',
        city: sanitizedMem.workshopProfile?.city || '',
        latitude: Number(memCoords[1]),
        longitude: Number(memCoords[0]),
        user: sanitizedMem,
        message: `Hub updated: ${sanitizedMem.workshopProfile?.workshopName || sanitizedMem.name}`,
      },
      { workshopId: String(targetId) }
    );

    return res.json({
      success: true,
      message: 'Workshop & Fleet Hub profile updated.',
      user: sanitizedMem,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getWorkshops,
  getWorkshopById,
  updateWorkshopProfile,
};
