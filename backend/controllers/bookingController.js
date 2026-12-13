const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const ServiceItem = require('../models/ServiceItem');
const RentalVehicle = require('../models/RentalVehicle');
const RentalBooking = require('../models/RentalBooking');
const User = require('../models/User');
const {
  getDbStatus,
  memoryStore,
  persistMemoryStore,
  getDateOffset,
} = require('../config/db');
const {
  emitRealtimeEvent,
  loadBookingMessages,
  persistBookingMessage,
  broadcastBookingMessage,
} = require('../config/socket');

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
const getBookings = async (req, res, next) => {
  try {
    const {
      workshopId,
      customerId,
      date,
      status,
      search,
      priority,
      isFleetMaintenance,
    } = req.query;
    const { isMongoConnected } = getDbStatus();

    const rawBookings = isMongoConnected
      ? await Booking.find({}).sort({ scheduledDate: -1, createdAt: -1 }).lean()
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

    const dailyCountsMap = {};
    scopedBookings.forEach((b) => {
      if (b.status !== 'cancelled') {
        dailyCountsMap[b.scheduledDate] = (dailyCountsMap[b.scheduledDate] || 0) + 1;
      }
    });

    let filteredBookings = [...scopedBookings];
    if (date && date !== 'all') {
      filteredBookings = filteredBookings.filter((b) => b.scheduledDate === date);
    }
    if (status && status !== 'all') {
      filteredBookings = filteredBookings.filter((b) => b.status === status);
    }
    if (priority && priority !== 'all') {
      filteredBookings = filteredBookings.filter((b) => (b.priority || 'normal') === priority);
    }
    if (isFleetMaintenance === 'true') {
      filteredBookings = filteredBookings.filter((b) => Boolean(b.isFleetMaintenance));
    } else if (isFleetMaintenance === 'false') {
      filteredBookings = filteredBookings.filter((b) => !b.isFleetMaintenance);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filteredBookings = filteredBookings.filter(
        (b) =>
          (b.bookingCode || '').toLowerCase().includes(q) ||
          (b.customerName || '').toLowerCase().includes(q) ||
          (b.customerEmail || '').toLowerCase().includes(q) ||
          (b.workshopName || '').toLowerCase().includes(q) ||
          (b.assignedTechnician || '').toLowerCase().includes(q) ||
          (b.bayAssigned || '').toLowerCase().includes(q) ||
          `${b.vehicleDetails?.year || ''} ${b.vehicleDetails?.make || ''} ${
            b.vehicleDetails?.model || ''
          } ${b.vehicleDetails?.licensePlate || ''}`
            .toLowerCase()
            .includes(q) ||
          (b.items || []).some((it) => (it.name || '').toLowerCase().includes(q))
      );
    }

    const activeDate = date && date !== 'all' ? date : getDateOffset(0);
    const activeDateBookings = scopedBookings.filter(
      (b) => b.scheduledDate === activeDate && b.status !== 'cancelled'
    );

    const summary = {
      totalBookings: scopedBookings.filter((b) => b.status !== 'cancelled').length,
      scheduledOnSelectedDate: activeDateBookings.length,
      selectedDate: activeDate,
      pendingCount: filteredBookings.filter((b) => b.status === 'pending').length,
      confirmedCount: filteredBookings.filter((b) => b.status === 'confirmed').length,
      inProgressCount: filteredBookings.filter((b) => b.status === 'in_progress').length,
      completedCount: filteredBookings.filter((b) => b.status === 'completed').length,
      cancelledCount: filteredBookings.filter((b) => b.status === 'cancelled').length,
      fleetMaintenanceCount: scopedBookings.filter(
        (b) => b.isFleetMaintenance && b.status !== 'completed' && b.status !== 'cancelled'
      ).length,
      pendingApprovalsCount: scopedBookings.filter(
        (b) => b.additionalWorkEstimate?.status === 'pending_approval'
      ).length,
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
    return next(error);
  }
};

// GET /api/bookings/availability?workshopId=...&date=YYYY-MM-DD
const getWorkshopAvailability = async (req, res, next) => {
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

    const [workshopUser, bookingsOnDate] = isMongoConnected
      ? await Promise.all([
          User.findById(workshopId).lean(),
          Booking.find({
            workshop: workshopId,
            scheduledDate: targetDate,
            status: { $ne: 'cancelled' },
          }).lean(),
        ])
      : [
          memoryStore.users.find((u) => String(u._id) === String(workshopId)),
          memoryStore.bookings.filter(
            (b) =>
              String(b.workshop) === String(workshopId) &&
              b.scheduledDate === targetDate &&
              b.status !== 'cancelled'
          ),
        ];

    const bayCount = Number(workshopUser?.workshopProfile?.bayCount) || 4;
    const slotCounts = {};
    bookingsOnDate.forEach((b) => {
      slotCounts[b.timeSlot] = (slotCounts[b.timeSlot] || 0) + 1;
    });

    const slots = STANDARD_TIME_SLOTS.map((slot) => {
      const used = slotCounts[slot] || 0;
      const remaining = Math.max(0, bayCount - used);
      return {
        timeSlot: slot,
        bookedCount: used,
        bayCount,
        remainingBays: remaining,
        isBooked: remaining === 0,
        available: remaining > 0,
      };
    });

    return res.json({
      success: true,
      workshopId,
      date: targetDate,
      bayCount,
      scheduledCustomersCount: bookingsOnDate.length,
      availableSlots: slots.filter((s) => s.available).map((s) => s.timeSlot),
      bookedSlots: slots.filter((s) => !s.available).map((s) => s.timeSlot),
      slots,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/bookings
const createBooking = async (req, res, next) => {
  try {
    const {
      customerId,
      customerName,
      customerEmail,
      customerPhone = '',
      workshopId,
      serviceItemId,
      itemIds = [],
      customItems = [],
      scheduledDate,
      timeSlot,
      vehicleDetails = {},
      priority = 'normal',
      assignedTechnician = 'Master Tech',
      isFleetMaintenance = false,
      fleetVehicleId = '',
      needsLoanerCar = false,
      loanerVehicleId = '',
      loanerReturnDate = '',
      driverLicenseNumber = '',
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

    if (selectedIds.length === 0 && (!Array.isArray(customItems) || customItems.length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one service or replacement part.',
      });
    }

    const { isMongoConnected } = getDbStatus();

    const workshopUser = isMongoConnected
      ? await User.findById(workshopId).lean()
      : memoryStore.users.find((u) => String(u._id) === String(workshopId));

    if (!workshopUser) {
      return res.status(404).json({
        success: false,
        message: 'Selected workshop hub not found.',
      });
    }

    let formattedItems = [];
    if (selectedIds.length > 0) {
      const catalogItems = isMongoConnected
        ? await ServiceItem.find({ _id: { $in: selectedIds } }).lean()
        : memoryStore.serviceItems.filter((i) =>
            selectedIds.some((selId) => String(selId) === String(i._id))
          );
      formattedItems = catalogItems.map((ci) => ({
        serviceItem: ci._id,
        name: ci.name,
        category: ci.category,
        sku: ci.sku || '',
        price: Number(ci.price),
        quantity: 1,
      }));
    }

    if (Array.isArray(customItems) && customItems.length > 0) {
      customItems.forEach((ci) => {
        if (ci.name) {
          formattedItems.push({
            name: ci.name,
            category: ci.category || 'service',
            sku: ci.sku || 'CUSTOM',
            price: Number(ci.price) || 0,
            quantity: Number(ci.quantity) || 1,
          });
        }
      });
    }

    if (formattedItems.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Selected service or part was not found in the catalog.',
      });
    }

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

    const totalPrice = Number(
      formattedItems
        .reduce((acc, item) => acc + Number(item.price) * (item.quantity || 1), 0)
        .toFixed(2)
    );

    const bookingCode = `AMX-${Math.floor(1000 + Math.random() * 9000)}`;
    const bayNumber = (existingOnSlot.length % bayCount) + 1;
    const workshopName =
      workshopUser.workshopProfile?.workshopName || `${workshopUser.name}'s Workshop`;

    const bookingId = new mongoose.Types.ObjectId().toString();
    let createdLoanerRental = null;

    // Optional simultaneous Courtesy Loaner Rental while customer's vehicle is in repair
    if (needsLoanerCar && loanerVehicleId && !isFleetMaintenance) {
      const loanerVehicle = isMongoConnected
        ? await RentalVehicle.findById(loanerVehicleId).lean()
        : (memoryStore.rentalVehicles || []).find(
            (v) => String(v._id) === String(loanerVehicleId)
          );

      if (loanerVehicle && loanerVehicle.status === 'available') {
        const retDate = loanerReturnDate || getDateOffset(1);
        const startMs = new Date(`${scheduledDate}T12:00:00`).getTime();
        const endMs = new Date(`${retDate}T12:00:00`).getTime();
        const days = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));
        const subtotal = Number((days * Number(loanerVehicle.dailyRate)).toFixed(2));
        const discountAmount = Math.min(subtotal, Number((days * 20).toFixed(2))); // $20/day repair customer courtesy discount
        const rentalPayload = {
          rentalCode: `RNT-${Math.floor(1000 + Math.random() * 9000)}`,
          customer: customerId || '673200000000000000000201',
          customerName: customerName || 'Customer',
          customerEmail: customerEmail || 'customer@automechanix.io',
          customerPhone,
          driverLicenseNumber: driverLicenseNumber || '',
          workshop: workshopId,
          workshopName,
          vehicle: loanerVehicle._id,
          vehicleSnapshot: {
            make: loanerVehicle.make,
            model: loanerVehicle.model,
            year: loanerVehicle.year,
            licensePlate: loanerVehicle.licensePlate,
            category: loanerVehicle.category,
            image: loanerVehicle.image,
            dailyRate: loanerVehicle.dailyRate,
            transmission: loanerVehicle.transmission,
            fuelType: loanerVehicle.fuelType,
          },
          pickupDate: scheduledDate,
          returnDate: retDate,
          pickupTime: timeSlot,
          returnTime: '05:00 PM',
          days,
          insurancePlan: 'basic',
          insuranceCost: 0,
          addOns: [],
          addOnsCost: 0,
          subtotal,
          discountAmount,
          depositAmount: Number(loanerVehicle.securityDeposit || 250),
          damageFee: 0,
          totalPrice: Number(Math.max(0, subtotal - discountAmount).toFixed(2)),
          paymentStatus: 'paid',
          status: 'confirmed',
          linkedRepairBookingId: bookingId,
          pickupInspection: {},
          returnInspection: {},
          customerNotes: `Courtesy loaner linked to repair order ${bookingCode}.`,
          staffNotes: `Applied $${discountAmount.toFixed(2)} Repair-Customer Courtesy Loaner discount.`,
          reviewed: false,
        };

        if (isMongoConnected) {
          createdLoanerRental = await RentalBooking.create(rentalPayload);
        } else {
          createdLoanerRental = {
            _id: new mongoose.Types.ObjectId().toString(),
            ...rentalPayload,
            createdAt: new Date().toISOString(),
          };
          memoryStore.rentalBookings.unshift(createdLoanerRental);
        }
      }
    }

    const payload = {
      bookingCode,
      customer: customerId || workshopId,
      customerName: customerName || 'Walk-in Customer',
      customerEmail: customerEmail || workshopUser.email || 'walkin@automechanix.io',
      customerPhone: customerPhone || '',
      workshop: workshopId,
      workshopName,
      serviceItem: formattedItems[0]?.serviceItem,
      items: formattedItems,
      scheduledDate,
      timeSlot,
      vehicleDetails: {
        make: vehicleDetails.make || 'Honda',
        model: vehicleDetails.model || 'Civic',
        year: Number(vehicleDetails.year) || 2023,
        licensePlate: (vehicleDetails.licensePlate || 'NY-AUTO-2026').toUpperCase(),
        vin: (vehicleDetails.vin || '').toUpperCase(),
        odometer: Number(vehicleDetails.odometer) || 0,
        notes: vehicleDetails.notes || '',
      },
      totalPrice,
      status: isFleetMaintenance ? 'in_progress' : 'confirmed',
      priority: isFleetMaintenance ? 'fleet_turnaround' : priority,
      bayAssigned: `Bay ${bayNumber}`,
      assignedTechnician,
      mechanicNotes: isFleetMaintenance
        ? 'Internal fleet maintenance work order created.'
        : '',
      paymentStatus: isFleetMaintenance ? 'paid' : 'unpaid',
      isFleetMaintenance: Boolean(isFleetMaintenance),
      fleetVehicleId: fleetVehicleId || '',
      needsLoanerCar: Boolean(needsLoanerCar),
      linkedRentalId: createdLoanerRental ? String(createdLoanerRental._id) : '',
      diagnosticChecklist: [],
      additionalWorkEstimate: {
        description: '',
        amount: 0,
        status: 'none',
        requestedAt: '',
        respondedAt: '',
      },
      reviewed: false,
    };

    // Deduct stock quantity for ordered parts
    const partItemIds = formattedItems
      .filter((i) => i.category === 'part' && i.serviceItem)
      .map((i) => String(i.serviceItem));

    if (isMongoConnected) {
      const created = await Booking.create({ _id: bookingId, ...payload });
      if (isFleetMaintenance && fleetVehicleId) {
        await RentalVehicle.findByIdAndUpdate(fleetVehicleId, {
          status: 'in_maintenance',
          conditionNotes: `In service bay (${bookingCode}) for scheduled maintenance.`,
        });
      }
      for (const pid of partItemIds) {
        await ServiceItem.findByIdAndUpdate(pid, { $inc: { stockQuantity: -1 } });
      }

      const responseMessage = createdLoanerRental
        ? `Repair ${bookingCode} & courtesy loaner ${createdLoanerRental.rentalCode} confirmed!`
        : `Work order ${bookingCode} confirmed for ${scheduledDate} at ${timeSlot}.`;

      emitRealtimeEvent(
        'booking:created',
        { booking: created, loanerRental: createdLoanerRental, message: responseMessage },
        { workshopId, userId: payload.customer }
      );
      if (createdLoanerRental) {
        emitRealtimeEvent(
          'rental:updated',
          { action: 'created', rental: createdLoanerRental, message: responseMessage },
          { workshopId, userId: payload.customer }
        );
      }
      if (isFleetMaintenance && fleetVehicleId) {
        emitRealtimeEvent(
          'vehicle:updated',
          { action: 'maintenance', vehicleId: fleetVehicleId, workOrder: created },
          { workshopId }
        );
      }

      return res.status(201).json({
        success: true,
        message: responseMessage,
        booking: created,
        loanerRental: createdLoanerRental,
      });
    }

    const memBooking = {
      _id: bookingId,
      ...payload,
      createdAt: new Date().toISOString(),
    };
    memoryStore.bookings.unshift(memBooking);

    if (isFleetMaintenance && fleetVehicleId) {
      const fv = (memoryStore.rentalVehicles || []).find(
        (v) => String(v._id) === String(fleetVehicleId)
      );
      if (fv) {
        fv.status = 'in_maintenance';
        fv.conditionNotes = `In service bay (${bookingCode}) for scheduled maintenance.`;
      }
    }
    partItemIds.forEach((pid) => {
      const part = memoryStore.serviceItems.find((i) => String(i._id) === pid);
      if (part && part.stockQuantity > 0) {
        part.stockQuantity -= 1;
        part.inStock = part.stockQuantity > 0;
      }
    });
    persistMemoryStore();

    const responseMessage = createdLoanerRental
      ? `Repair ${bookingCode} & courtesy loaner ${createdLoanerRental.rentalCode} confirmed!`
      : `Work order ${bookingCode} confirmed for ${scheduledDate} at ${timeSlot}.`;

    emitRealtimeEvent(
      'booking:created',
      { booking: memBooking, loanerRental: createdLoanerRental, message: responseMessage },
      { workshopId, userId: payload.customer }
    );
    if (createdLoanerRental) {
      emitRealtimeEvent(
        'rental:updated',
        { action: 'created', rental: createdLoanerRental, message: responseMessage },
        { workshopId, userId: payload.customer }
      );
    }
    if (isFleetMaintenance && fleetVehicleId) {
      emitRealtimeEvent(
        'vehicle:updated',
        { action: 'maintenance', vehicleId: fleetVehicleId, workOrder: memBooking },
        { workshopId }
      );
    }

    return res.status(201).json({
      success: true,
      message: responseMessage,
      booking: memBooking,
      loanerRental: createdLoanerRental,
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/bookings/:id/status
const updateBookingStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      status,
      bayAssigned,
      assignedTechnician,
      priority,
      mechanicNotes,
      scheduledDate,
      timeSlot,
      paymentStatus,
      diagnosticChecklist,
      additionalWorkEstimate,
    } = req.body;

    // Enforce RBAC: customers can only cancel or reschedule their appointment
    if (req.user?.role === 'customer') {
      const hasOwnerOnlyFields =
        bayAssigned !== undefined ||
        assignedTechnician !== undefined ||
        priority !== undefined ||
        mechanicNotes !== undefined ||
        paymentStatus !== undefined ||
        diagnosticChecklist !== undefined ||
        additionalWorkEstimate !== undefined;
      const hasDisallowedStatus = status && !['cancelled', 'confirmed'].includes(status);

      if (hasOwnerOnlyFields || hasDisallowedStatus) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Only workshop owners can update bays, technicians, diagnostics, or estimates.',
        });
      }
    }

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
    if (assignedTechnician !== undefined) updates.assignedTechnician = assignedTechnician;
    if (priority !== undefined) updates.priority = priority;
    if (mechanicNotes !== undefined) updates.mechanicNotes = mechanicNotes;
    if (scheduledDate !== undefined) updates.scheduledDate = scheduledDate;
    if (timeSlot !== undefined) updates.timeSlot = timeSlot;
    if (paymentStatus !== undefined) updates.paymentStatus = paymentStatus;
    if (Array.isArray(diagnosticChecklist)) {
      updates.diagnosticChecklist = diagnosticChecklist;
    }
    if (additionalWorkEstimate !== undefined) {
      updates.additionalWorkEstimate = {
        ...additionalWorkEstimate,
        amount: Number(additionalWorkEstimate.amount) || 0,
        requestedAt:
          additionalWorkEstimate.requestedAt || new Date().toISOString(),
      };
    }

    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const updated = await Booking.findByIdAndUpdate(id, updates, { new: true });
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Booking not found.' });
      }
      // If a fleet maintenance job completes, automatically release the rental vehicle back to 'available'
      if (status === 'completed' && updated.isFleetMaintenance && updated.fleetVehicleId) {
        await RentalVehicle.findByIdAndUpdate(updated.fleetVehicleId, {
          status: 'available',
          lastInspectionDate: getDateOffset(0),
          conditionNotes: `Maintenance completed (${updated.bookingCode}). Ready for rental dispatch.`,
        });
        emitRealtimeEvent(
          'vehicle:updated',
          { action: 'available', vehicleId: updated.fleetVehicleId },
          { workshopId: updated.workshop }
        );
      }

      const updateMessage =
        status === 'completed' && updated.isFleetMaintenance
          ? `Fleet work order ${updated.bookingCode} completed — vehicle released to Available pool!`
          : `Work order ${updated.bookingCode} updated.`;

      emitRealtimeEvent(
        'booking:updated',
        { booking: updated, message: updateMessage },
        { workshopId: updated.workshop, userId: updated.customer }
      );

      return res.json({
        success: true,
        message: updateMessage,
        booking: updated,
      });
    }

    const idx = memoryStore.bookings.findIndex((b) => String(b._id) === String(id));
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    memoryStore.bookings[idx] = {
      ...memoryStore.bookings[idx],
      ...updates,
    };
    const updated = memoryStore.bookings[idx];

    if (status === 'completed' && updated.isFleetMaintenance && updated.fleetVehicleId) {
      const fv = (memoryStore.rentalVehicles || []).find(
        (v) => String(v._id) === String(updated.fleetVehicleId)
      );
      if (fv) {
        fv.status = 'available';
        fv.lastInspectionDate = getDateOffset(0);
        fv.conditionNotes = `Maintenance completed (${updated.bookingCode}). Ready for rental dispatch.`;
        emitRealtimeEvent(
          'vehicle:updated',
          { action: 'available', vehicle: fv },
          { workshopId: updated.workshop }
        );
      }
    }
    persistMemoryStore();

    const updateMessage =
      status === 'completed' && updated.isFleetMaintenance
        ? `Fleet work order ${updated.bookingCode} completed — vehicle released to Available pool!`
        : `Work order ${updated.bookingCode} updated.`;

    emitRealtimeEvent(
      'booking:updated',
      { booking: updated, message: updateMessage },
      { workshopId: updated.workshop, userId: updated.customer }
    );

    return res.json({
      success: true,
      message: updateMessage,
      booking: updated,
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/bookings/:id/estimate-response
const respondToEstimate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { decision } = req.body; // 'approved' | 'declined'

    if (!['approved', 'declined'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be "approved" or "declined".',
      });
    }

    const { isMongoConnected } = getDbStatus();
    const booking = isMongoConnected
      ? await Booking.findById(id)
      : memoryStore.bookings.find((b) => String(b._id) === String(id));

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Work order not found.' });
    }

    if (
      !booking.additionalWorkEstimate ||
      booking.additionalWorkEstimate.status !== 'pending_approval'
    ) {
      return res.status(400).json({
        success: false,
        message: 'No pending repair estimate to respond to.',
      });
    }

    const estAmount = Number(booking.additionalWorkEstimate.amount) || 0;
    booking.additionalWorkEstimate.status = decision;
    booking.additionalWorkEstimate.respondedAt = new Date().toISOString();

    if (decision === 'approved' && estAmount > 0) {
      booking.items.push({
        name: `Approved Add-On: ${booking.additionalWorkEstimate.description}`,
        category: 'service',
        sku: 'EST-ADDON',
        price: estAmount,
        quantity: 1,
      });
      booking.totalPrice = Number((Number(booking.totalPrice) + estAmount).toFixed(2));
    }

    if (isMongoConnected) {
      await booking.save();
    } else {
      persistMemoryStore();
    }

    const estimateMessage =
      decision === 'approved'
        ? `Additional work approved (+$${estAmount.toFixed(2)}). Mechanic notified.`
        : 'Additional work estimate declined. Original quote unchanged.';

    emitRealtimeEvent(
      'estimate:responded',
      {
        booking,
        decision,
        amount: estAmount,
        message: estimateMessage,
      },
      { workshopId: booking.workshop, userId: booking.customer }
    );

    return res.json({
      success: true,
      message: estimateMessage,
      booking,
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/bookings/:id/messages
const getBookingMessages = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isMongoConnected } = getDbStatus();

    const booking = isMongoConnected
      ? mongoose.Types.ObjectId.isValid(id)
        ? await Booking.findById(id).lean()
        : null
      : (memoryStore.bookings || []).find((b) => String(b._id) === String(id));

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const requesterId = String(req.user?.id || '');
    const isParticipant =
      requesterId === String(booking.customer) || requesterId === String(booking.workshop);
    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only booking participants can view chat messages.',
      });
    }

    const messages = await loadBookingMessages(String(booking._id));
    return res.json({
      success: true,
      bookingId: String(booking._id),
      messages,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/bookings/:id/messages
const postBookingMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      return res.status(400).json({
        success: false,
        message: 'Message text is required.',
      });
    }

    const { isMongoConnected } = getDbStatus();
    const booking = isMongoConnected
      ? mongoose.Types.ObjectId.isValid(id)
        ? await Booking.findById(id).lean()
        : null
      : (memoryStore.bookings || []).find((b) => String(b._id) === String(id));

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const requesterId = String(req.user?.id || '');
    const isParticipant =
      requesterId === String(booking.customer) || requesterId === String(booking.workshop);
    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only booking participants can send chat messages.',
      });
    }

    const senderRole = req.user?.role === 'business_owner' ? 'business_owner' : 'customer';
    const fallbackSenderName =
      senderRole === 'business_owner'
        ? booking.workshopName || 'Workshop Hub'
        : booking.customerName || 'Customer';

    const messageObj = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      bookingId: String(booking._id),
      bookingCode: booking.bookingCode || '',
      workshopId: String(booking.workshop),
      customerId: String(booking.customer),
      senderId: requesterId,
      senderName:
        typeof req.body?.senderName === 'string' && req.body.senderName.trim()
          ? req.body.senderName.trim()
          : fallbackSenderName,
      senderRole,
      text: rawText,
      timestamp: new Date().toISOString(),
      ...(req.body?.clientTempId ? { clientTempId: String(req.body.clientTempId) } : {}),
    };

    await persistBookingMessage(String(booking._id), messageObj);
    broadcastBookingMessage(messageObj);

    return res.status(201).json({
      success: true,
      message: messageObj,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getBookings,
  getWorkshopAvailability,
  createBooking,
  updateBookingStatus,
  respondToEstimate,
  getBookingMessages,
  postBookingMessage,
};
