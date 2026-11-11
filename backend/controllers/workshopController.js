const User = require('../models/User');
const ServiceItem = require('../models/ServiceItem');
const Booking = require('../models/Booking');
const {
  getDbStatus,
  memoryStore,
  calculateDistanceKm,
  getDateOffset,
} = require('../config/db');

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

const sanitizeWorkshopUser = (u) => {
  const plain = u.toObject ? u.toObject() : { ...u };
  delete plain.password;
  return plain;
};

// GET /api/workshops
// Supports spatial query params: ?lat=40.7589&lng=-73.9851&radiusKm=25&search=&specialty=
const getWorkshops = async (req, res) => {
  try {
    const { lat, lng, radiusKm, search, specialty, date } = req.query;
    const targetDate = date || getDateOffset(0);
    const { isMongoConnected } = getDbStatus();

    const rawOwners = isMongoConnected
      ? await User.find({ role: 'business_owner' }).lean()
      : memoryStore.users.filter((u) => u.role === 'business_owner');

    const allItems = isMongoConnected
      ? await ServiceItem.find({}).lean()
      : memoryStore.serviceItems;

    const dateBookings = isMongoConnected
      ? await Booking.find({
          scheduledDate: targetDate,
          status: { $ne: 'cancelled' },
        }).lean()
      : memoryStore.bookings.filter(
          (b) => b.scheduledDate === targetDate && b.status !== 'cancelled'
        );

    const parsedLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const parsedLng = lng !== undefined && lng !== '' ? Number(lng) : null;
    const parsedRadius =
      radiusKm !== undefined && radiusKm !== '' ? Number(radiusKm) : null;

    let workshops = rawOwners.map((owner) => {
      const clean = sanitizeWorkshopUser(owner);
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

      const workshopItems = allItems.filter(
        (item) => String(item.workshop) === String(clean._id)
      );
      const services = workshopItems.filter((i) => i.category === 'service');
      const parts = workshopItems.filter((i) => i.category === 'part');

      const startingPrice =
        services.length > 0
          ? Math.min(...services.map((s) => Number(s.price)))
          : workshopItems.length > 0
          ? Math.min(...workshopItems.map((s) => Number(s.price)))
          : 59.99;

      const workshopBookingsToday = dateBookings.filter(
        (b) => String(b.workshop) === String(clean._id)
      );
      const bookedSlots = workshopBookingsToday.map((b) => b.timeSlot);
      const availableSlots = STANDARD_TIME_SLOTS.filter(
        (slot) => !bookedSlots.includes(slot)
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
        bayCount: profile.bayCount || 4,
        rating: profile.rating || 4.8,
        reviewCount: profile.reviewCount || 15,
        isVerified: profile.isVerified !== false,
        location: {
          type: 'Point',
          coordinates: [workshopLng, workshopLat],
        },
        latitude: workshopLat,
        longitude: workshopLng,
        distanceKm,
        serviceCount: services.length,
        partCount: parts.length,
        startingPrice,
        catalog: workshopItems,
        availableSlots,
        bookedSlotsCount: bookedSlots.length,
      };
    });

    // Spatial radius filter if lat, lng, and radiusKm are provided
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

    // Text search filter (workshop name, city, address, specialty, or catalog item name)
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      workshops = workshops.filter(
        (w) =>
          w.workshopName.toLowerCase().includes(q) ||
          w.address.toLowerCase().includes(q) ||
          w.city.toLowerCase().includes(q) ||
          w.specialty.toLowerCase().includes(q) ||
          w.catalog.some((item) => item.name.toLowerCase().includes(q))
      );
    }

    // Specialty filter
    if (specialty && specialty !== 'all') {
      workshops = workshops.filter(
        (w) => w.specialty.toLowerCase() === specialty.toLowerCase()
      );
    }

    // Sort by proximity when user coordinates are provided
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
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve workshops.',
      error: error.message,
    });
  }
};

// GET /api/workshops/:id
const getWorkshopById = async (req, res) => {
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
        message: 'Workshop not found.',
      });
    }

    const catalog = isMongoConnected
      ? await ServiceItem.find({ workshop: id }).lean()
      : memoryStore.serviceItems.filter(
          (item) => String(item.workshop) === String(id)
        );

    const bookingsOnDate = isMongoConnected
      ? await Booking.find({
          workshop: id,
          scheduledDate: targetDate,
          status: { $ne: 'cancelled' },
        }).lean()
      : memoryStore.bookings.filter(
          (b) =>
            String(b.workshop) === String(id) &&
            b.scheduledDate === targetDate &&
            b.status !== 'cancelled'
        );

    const bookedSlots = bookingsOnDate.map((b) => b.timeSlot);
    const availableSlots = STANDARD_TIME_SLOTS.filter(
      (slot) => !bookedSlots.includes(slot)
    );

    const profile = owner.workshopProfile || {};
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
        bayCount: profile.bayCount || 4,
        rating: profile.rating || 4.8,
        reviewCount: profile.reviewCount || 15,
        latitude: Number(coords[1]),
        longitude: Number(coords[0]),
        location: {
          type: 'Point',
          coordinates: [Number(coords[0]), Number(coords[1])],
        },
        catalog,
        availableSlots,
        bookedSlots,
        allTimeSlots: STANDARD_TIME_SLOTS,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve workshop details.',
      error: error.message,
    });
  }
};

// PUT /api/workshops/profile
// Updates Business Owner workshop profile and physical coordinates on the map
const updateWorkshopProfile = async (req, res) => {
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

    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const user = await User.findById(targetId);
      if (!user || user.role !== 'business_owner') {
        return res.status(404).json({
          success: false,
          message: 'Business Owner workshop not found.',
        });
      }

      if (ownerName !== undefined) user.name = ownerName;
      if (phone !== undefined) user.phone = phone;

      const currentProfile = user.workshopProfile || {};
      const currentCoords =
        currentProfile.location && Array.isArray(currentProfile.location.coordinates)
          ? currentProfile.location.coordinates
          : [-73.9851, 40.7589];

      const nextLat =
        latitude !== undefined && latitude !== '' && Number.isFinite(Number(latitude))
          ? Number(latitude)
          : Number(currentCoords[1]);
      const nextLng =
        longitude !== undefined &&
        longitude !== '' &&
        Number.isFinite(Number(longitude))
          ? Number(longitude)
          : Number(currentCoords[0]);

      user.workshopProfile = {
        ...currentProfile.toObject?.() || currentProfile,
        workshopName:
          workshopName !== undefined ? workshopName : currentProfile.workshopName,
        description:
          description !== undefined ? description : currentProfile.description,
        specialty: specialty !== undefined ? specialty : currentProfile.specialty,
        address: address !== undefined ? address : currentProfile.address,
        city: city !== undefined ? city : currentProfile.city,
        openHours: openHours !== undefined ? openHours : currentProfile.openHours,
        bayCount:
          bayCount !== undefined ? Number(bayCount) : currentProfile.bayCount,
        location: {
          type: 'Point',
          coordinates: [nextLng, nextLat],
        },
      };

      await user.save();

      // Update workshopName on existing bookings if changed
      if (workshopName) {
        await Booking.updateMany(
          { workshop: targetId },
          { $set: { workshopName } }
        );
      }

      return res.json({
        success: true,
        message: 'Workshop profile and map coordinates updated.',
        user: sanitizeWorkshopUser(user),
      });
    }

    // In-memory store update
    const idx = memoryStore.users.findIndex(
      (u) => String(u._id) === String(targetId) && u.role === 'business_owner'
    );
    if (idx === -1) {
      return res.status(404).json({
        success: false,
        message: 'Business Owner workshop not found.',
      });
    }

    const user = memoryStore.users[idx];
    if (ownerName !== undefined) user.name = ownerName;
    if (phone !== undefined) user.phone = phone;

    const currentProfile = user.workshopProfile || {};
    const currentCoords =
      currentProfile.location && Array.isArray(currentProfile.location.coordinates)
        ? currentProfile.location.coordinates
        : [-73.9851, 40.7589];

    const nextLat =
      latitude !== undefined && latitude !== '' && Number.isFinite(Number(latitude))
        ? Number(latitude)
        : Number(currentCoords[1]);
    const nextLng =
      longitude !== undefined &&
      longitude !== '' &&
      Number.isFinite(Number(longitude))
        ? Number(longitude)
        : Number(currentCoords[0]);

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
      location: {
        type: 'Point',
        coordinates: [nextLng, nextLat],
      },
    };

    if (workshopName) {
      memoryStore.bookings.forEach((b) => {
        if (String(b.workshop) === String(targetId)) {
          b.workshopName = workshopName;
        }
      });
    }

    return res.json({
      success: true,
      message: 'Workshop profile and map coordinates updated.',
      user: sanitizeWorkshopUser(user),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update workshop profile.',
      error: error.message,
    });
  }
};

module.exports = {
  getWorkshops,
  getWorkshopById,
  updateWorkshopProfile,
};
