const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const ServiceItem = require('../models/ServiceItem');
const User = require('../models/User');
const { getDbStatus, memoryStore, getDateOffset } = require('../config/db');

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

// GET /api/bookings
const getBookings = async (req, res) => {
  try {
    const { workshopId, customerId, date, status } = req.query;
    const { isMongoConnected } = getDbStatus();

    const rawBookings = isMongoConnected
      ? await Booking.find({}).sort({ scheduledDate: 1, timeSlot: 1 }).lean()
      : [...memoryStore.bookings];

    let scopedBookings = rawBookings.map((b) => ({
      ...b,
      _id: String(b._id),
      customer: String(b.customer),
      workshop: String(b.workshop),
    }));

    if (workshopId && workshopId !== 'all') {
      scopedBookings = scopedBookings.filter(
        (b) => String(b.workshop) === String(workshopId)
      );
    }

    if (customerId && customerId !== 'all') {
      scopedBookings = scopedBookings.filter(
        (b) => String(b.customer) === String(customerId)
      );
    }

    // Compute per-day customer schedule counts across all dates for this workshop/customer scope
    const dailyCountsMap = {};
    scopedBookings.forEach((b) => {
      if (b.status !== 'cancelled') {
        dailyCountsMap[b.scheduledDate] =
          (dailyCountsMap[b.scheduledDate] || 0) + 1;
      }
    });

    // Apply optional date and status filter for the returned bookings list
    let filteredBookings = [...scopedBookings];
    if (date && date !== 'all') {
      filteredBookings = filteredBookings.filter(
        (b) => b.scheduledDate === date
      );
    }
    if (status && status !== 'all') {
      filteredBookings = filteredBookings.filter((b) => b.status === status);
    }

    const activeDate = date && date !== 'all' ? date : getDateOffset(0);
    const activeDateBookings = scopedBookings.filter(
      (b) => b.scheduledDate === activeDate && b.status !== 'cancelled'
    );

    const summary = {
      totalBookings: scopedBookings.filter((b) => b.status !== 'cancelled')
        .length,
      scheduledOnSelectedDate: activeDateBookings.length,
      selectedDate: activeDate,
      pendingCount: filteredBookings.filter((b) => b.status === 'pending')
        .length,
      confirmedCount: filteredBookings.filter((b) => b.status === 'confirmed')
        .length,
      inProgressCount: filteredBookings.filter(
        (b) => b.status === 'in_progress'
      ).length,
      completedCount: filteredBookings.filter((b) => b.status === 'completed')
        .length,
      cancelledCount: filteredBookings.filter((b) => b.status === 'cancelled')
        .length,
      totalRevenue: Number(
        filteredBookings
          .filter((b) => b.status !== 'cancelled')
          .reduce((acc, b) => acc + Number(b.totalPrice || 0), 0)
          .toFixed(2)
      ),
    };

    return res.json({
      success: true,
      count: filteredBookings.length,
      summary,
      dailyScheduleCounts: dailyCountsMap,
      bookings: filteredBookings,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve bookings.',
      error: error.message,
    });
  }
};

// GET /api/bookings/availability?workshopId=...&date=YYYY-MM-DD
const getWorkshopAvailability = async (req, res) => {
  try {
    const { workshopId, date } = req.query;
    const targetDate = date || getDateOffset(0);

    if (!workshopId) {
      return res.status(400).json({
        success: false,
        message: 'workshopId query parameter is required.',
      });
    }

    const { isMongoConnected } = getDbStatus();

    const bookingsOnDate = isMongoConnected
      ? await Booking.find({
          workshop: workshopId,
          scheduledDate: targetDate,
          status: { $ne: 'cancelled' },
        }).lean()
      : memoryStore.bookings.filter(
          (b) =>
            String(b.workshop) === String(workshopId) &&
            b.scheduledDate === targetDate &&
            b.status !== 'cancelled'
        );

    const bookedSlots = bookingsOnDate.map((b) => b.timeSlot);
    const slots = STANDARD_TIME_SLOTS.map((slot) => ({
      timeSlot: slot,
      isBooked: bookedSlots.includes(slot),
      available: !bookedSlots.includes(slot),
    }));

    return res.json({
      success: true,
      workshopId,
      date: targetDate,
      scheduledCustomersCount: bookingsOnDate.length,
      availableSlots: STANDARD_TIME_SLOTS.filter(
        (s) => !bookedSlots.includes(s)
      ),
      bookedSlots,
      slots,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to check booking availability.',
      error: error.message,
    });
  }
};

// POST /api/bookings
const createBooking = async (req, res) => {
  try {
    const {
      customerId,
      customerName,
      customerEmail,
      customerPhone = '',
      workshopId,
      serviceItemId,
      itemIds = [],
      scheduledDate,
      timeSlot,
      vehicleDetails = {},
    } = req.body;

    if (!workshopId || !scheduledDate || !timeSlot) {
      return res.status(400).json({
        success: false,
        message: 'Workshop, scheduled date, and time slot are required.',
      });
    }

    const selectedIds =
      Array.isArray(itemIds) && itemIds.length > 0
        ? itemIds
        : serviceItemId
        ? [serviceItemId]
        : [];

    if (selectedIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one service or part to book.',
      });
    }

    const { isMongoConnected } = getDbStatus();

    // Look up workshop
    const workshopUser = isMongoConnected
      ? await User.findById(workshopId).lean()
      : memoryStore.users.find((u) => String(u._id) === String(workshopId));

    if (!workshopUser) {
      return res.status(404).json({
        success: false,
        message: 'Selected workshop not found.',
      });
    }

    // Look up selected service/part items
    const catalogItems = isMongoConnected
      ? await ServiceItem.find({ _id: { $in: selectedIds } }).lean()
      : memoryStore.serviceItems.filter((i) =>
          selectedIds.some((selId) => String(selId) === String(i._id))
        );

    if (catalogItems.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Selected service or part was not found in the catalog.',
      });
    }

    // Check existing bookings on that date & timeSlot
    const existingOnSlot = isMongoConnected
      ? await Booking.find({
          workshop: workshopId,
          scheduledDate,
          timeSlot,
          status: { $ne: 'cancelled' },
        }).lean()
      : memoryStore.bookings.filter(
          (b) =>
            String(b.workshop) === String(workshopId) &&
            b.scheduledDate === scheduledDate &&
            b.timeSlot === timeSlot &&
            b.status !== 'cancelled'
        );

    const bayCount = workshopUser.workshopProfile?.bayCount || 4;
    if (existingOnSlot.length >= bayCount) {
      return res.status(409).json({
        success: false,
        message:
          'All service bays are booked for this time slot. Please choose another slot.',
      });
    }

    const formattedItems = catalogItems.map((ci) => ({
      serviceItem: ci._id,
      name: ci.name,
      category: ci.category,
      sku: ci.sku || '',
      price: Number(ci.price),
      quantity: 1,
    }));

    const totalPrice = Number(
      formattedItems
        .reduce((acc, item) => acc + item.price * item.quantity, 0)
        .toFixed(2)
    );

    const bookingCode = `AMX-${Math.floor(1000 + Math.random() * 9000)}`;
    const bayNumber = (existingOnSlot.length % bayCount) + 1;

    const payload = {
      bookingCode,
      customer: customerId || '673200000000000000000201',
      customerName: customerName || 'Alex Mercer',
      customerEmail: customerEmail || 'alex.mercer@customer.io',
      customerPhone: customerPhone || '+1 (917) 555-0420',
      workshop: workshopId,
      workshopName:
        workshopUser.workshopProfile?.workshopName ||
        `${workshopUser.name}'s Workshop`,
      serviceItem: catalogItems[0]._id,
      items: formattedItems,
      scheduledDate,
      timeSlot,
      vehicleDetails: {
        make: vehicleDetails.make || 'Honda',
        model: vehicleDetails.model || 'Civic',
        year: Number(vehicleDetails.year) || 2023,
        licensePlate: vehicleDetails.licensePlate || 'NY-AUTO-2026',
        notes: vehicleDetails.notes || '',
      },
      totalPrice,
      status: 'confirmed',
      bayAssigned: `Bay ${bayNumber}`,
      mechanicNotes: '',
    };

    if (isMongoConnected) {
      const created = await Booking.create(payload);
      return res.status(201).json({
        success: true,
        message: `Booking ${bookingCode} confirmed for ${scheduledDate} at ${timeSlot}.`,
        booking: created,
      });
    }

    const memBooking = {
      _id: new mongoose.Types.ObjectId().toString(),
      ...payload,
      createdAt: new Date().toISOString(),
    };
    memoryStore.bookings.unshift(memBooking);

    return res.status(201).json({
      success: true,
      message: `Booking ${bookingCode} confirmed for ${scheduledDate} at ${timeSlot}.`,
      booking: memBooking,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to create booking.',
      error: error.message,
    });
  }
};

// PATCH /api/bookings/:id/status
const updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, bayAssigned, mechanicNotes, scheduledDate, timeSlot } =
      req.body;

    const validStatuses = [
      'pending',
      'confirmed',
      'in_progress',
      'completed',
      'cancelled',
    ];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${validStatuses.join(', ')}`,
      });
    }

    const updates = {};
    if (status !== undefined) updates.status = status;
    if (bayAssigned !== undefined) updates.bayAssigned = bayAssigned;
    if (mechanicNotes !== undefined) updates.mechanicNotes = mechanicNotes;
    if (scheduledDate !== undefined) updates.scheduledDate = scheduledDate;
    if (timeSlot !== undefined) updates.timeSlot = timeSlot;

    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const updated = await Booking.findByIdAndUpdate(id, updates, {
        new: true,
      });
      if (!updated) {
        return res.status(404).json({
          success: false,
          message: 'Booking not found.',
        });
      }
      return res.json({
        success: true,
        message: `Booking ${updated.bookingCode} updated to ${updated.status}.`,
        booking: updated,
      });
    }

    const idx = memoryStore.bookings.findIndex(
      (b) => String(b._id) === String(id)
    );
    if (idx === -1) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.',
      });
    }

    memoryStore.bookings[idx] = {
      ...memoryStore.bookings[idx],
      ...updates,
    };

    return res.json({
      success: true,
      message: `Booking ${memoryStore.bookings[idx].bookingCode} updated to ${memoryStore.bookings[idx].status}.`,
      booking: memoryStore.bookings[idx],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update booking status.',
      error: error.message,
    });
  }
};

module.exports = {
  getBookings,
  getWorkshopAvailability,
  createBooking,
  updateBookingStatus,
};
