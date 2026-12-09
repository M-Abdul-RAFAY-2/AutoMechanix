const mongoose = require('mongoose');
const RentalBooking = require('../models/RentalBooking');
const RentalVehicle = require('../models/RentalVehicle');
const Booking = require('../models/Booking');
const User = require('../models/User');
const {
  getDbStatus,
  memoryStore,
  persistMemoryStore,
  getDateOffset,
} = require('../config/db');
const { emitRealtimeEvent } = require('../config/socket');

const INSURANCE_RATES = {
  basic: 0,
  standard: 15,
  premium: 28,
};

const ADDON_CATALOG = {
  gps: { id: 'gps', name: 'Turn-by-Turn GPS Unit', pricePerDay: 8 },
  child_seat: { id: 'child_seat', name: 'ISOFIX Child Safety Seat', pricePerDay: 10 },
  unlimited_miles: { id: 'unlimited_miles', name: 'Unlimited Mileage', pricePerDay: 12 },
  roadside: { id: 'roadside', name: '24/7 Priority Roadside', pricePerDay: 9 },
  ez_pass: { id: 'ez_pass', name: 'Toll Transponder (E-ZPass)', pricePerDay: 6 },
};

const computeRentalDays = (pickupDate, returnDate) => {
  const start = new Date(`${pickupDate}T12:00:00`).getTime();
  const end = new Date(`${returnDate}T12:00:00`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1;
  return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
};

const datesOverlap = (startA, endA, startB, endB) =>
  startA <= endB && endA >= startB;

// GET /api/rentals
const getRentals = async (req, res, next) => {
  try {
    const { workshopId, customerId, status, search, vehicleId } = req.query;
    const { isMongoConnected } = getDbStatus();

    const rawRentals = isMongoConnected
      ? await RentalBooking.find({}).sort({ pickupDate: -1, createdAt: -1 }).lean()
      : [...(memoryStore.rentalBookings || [])];

    const today = getDateOffset(0);
    let rentals = rawRentals.map((r) => {
      const effectiveStatus =
        r.status === 'active' && r.returnDate < today ? 'overdue' : r.status;
      return {
        ...r,
        _id: String(r._id),
        customer: String(r.customer),
        workshop: String(r.workshop),
        vehicle: String(r.vehicle),
        status: effectiveStatus,
      };
    });

    if (workshopId && workshopId !== 'all') {
      rentals = rentals.filter((r) => String(r.workshop) === String(workshopId));
    }
    if (customerId && customerId !== 'all') {
      rentals = rentals.filter((r) => String(r.customer) === String(customerId));
    }
    if (vehicleId && vehicleId !== 'all') {
      rentals = rentals.filter((r) => String(r.vehicle) === String(vehicleId));
    }

    const summary = {
      totalRentals: rentals.filter((r) => r.status !== 'cancelled').length,
      pendingCount: rentals.filter((r) => r.status === 'pending').length,
      confirmedCount: rentals.filter((r) => r.status === 'confirmed').length,
      activeCount: rentals.filter((r) => r.status === 'active').length,
      overdueCount: rentals.filter((r) => r.status === 'overdue').length,
      returnedCount: rentals.filter((r) => r.status === 'returned').length,
      cancelledCount: rentals.filter((r) => r.status === 'cancelled').length,
      totalRevenue: Number(
        rentals
          .filter((r) => r.status !== 'cancelled')
          .reduce((acc, r) => acc + Number(r.totalPrice || 0) + Number(r.damageFee || 0), 0)
          .toFixed(2)
      ),
    };

    if (status && status !== 'all') {
      rentals = rentals.filter((r) => r.status === status);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      rentals = rentals.filter(
        (r) =>
          (r.rentalCode || '').toLowerCase().includes(q) ||
          (r.customerName || '').toLowerCase().includes(q) ||
          (r.customerEmail || '').toLowerCase().includes(q) ||
          (r.driverLicenseNumber || '').toLowerCase().includes(q) ||
          (r.workshopName || '').toLowerCase().includes(q) ||
          `${r.vehicleSnapshot?.year || ''} ${r.vehicleSnapshot?.make || ''} ${
            r.vehicleSnapshot?.model || ''
          } ${r.vehicleSnapshot?.licensePlate || ''}`
            .toLowerCase()
            .includes(q)
      );
    }

    return res.json({
      success: true,
      count: rentals.length,
      summary,
      rentals,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/rentals
const createRental = async (req, res, next) => {
  try {
    const {
      customerId,
      customerName,
      customerEmail,
      customerPhone = '',
      driverLicenseNumber = '',
      vehicleId,
      pickupDate,
      returnDate,
      pickupTime = '09:00 AM',
      returnTime = '05:00 PM',
      insurancePlan = 'standard',
      addOnIds = [],
      customerNotes = '',
      linkedRepairBookingId = '',
    } = req.body;

    if (!vehicleId || !pickupDate || !returnDate) {
      return res.status(400).json({
        success: false,
        message: 'Vehicle, pickup date, and return date are required.',
      });
    }

    if (returnDate < pickupDate) {
      return res.status(400).json({
        success: false,
        message: 'Return date cannot be earlier than pickup date.',
      });
    }

    const { isMongoConnected } = getDbStatus();

    const vehicle = isMongoConnected
      ? await RentalVehicle.findById(vehicleId).lean()
      : (memoryStore.rentalVehicles || []).find(
          (v) => String(v._id) === String(vehicleId)
        );

    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: 'Selected rental vehicle not found.',
      });
    }

    if (vehicle.status === 'in_maintenance') {
      return res.status(409).json({
        success: false,
        message:
          'This vehicle is currently in a repair bay for maintenance. Please choose another vehicle.',
      });
    }

    const overlappingRentals = isMongoConnected
      ? await RentalBooking.find({
          vehicle: vehicleId,
          status: { $in: ['pending', 'confirmed', 'active', 'overdue'] },
        }).lean()
      : (memoryStore.rentalBookings || []).filter(
          (r) =>
            String(r.vehicle) === String(vehicleId) &&
            ['pending', 'confirmed', 'active', 'overdue'].includes(r.status)
        );

    const hasConflict = overlappingRentals.some((r) =>
      datesOverlap(pickupDate, returnDate, r.pickupDate, r.returnDate)
    );

    if (hasConflict) {
      return res.status(409).json({
        success: false,
        message:
          'This vehicle is already reserved during those dates. Please pick different dates or another vehicle.',
      });
    }

    const workshopOwner = isMongoConnected
      ? await User.findById(vehicle.workshop).lean()
      : memoryStore.users.find((u) => String(u._id) === String(vehicle.workshop));

    const days = computeRentalDays(pickupDate, returnDate);
    const fullWeeks = Math.floor(days / 7);
    const remDays = days % 7;
    const weeklyRate = Number(vehicle.weeklyRate) || Number(vehicle.dailyRate) * 6;
    const subtotal = Number(
      (fullWeeks * weeklyRate + remDays * Number(vehicle.dailyRate)).toFixed(2)
    );

    const insDaily = INSURANCE_RATES[insurancePlan] ?? 15;
    const insuranceCost = Number((insDaily * days).toFixed(2));

    const resolvedAddOns = (Array.isArray(addOnIds) ? addOnIds : [])
      .map((id) => ADDON_CATALOG[id])
      .filter(Boolean)
      .map((a) => ({
        ...a,
        total: Number((a.pricePerDay * days).toFixed(2)),
      }));
    const addOnsCost = Number(
      resolvedAddOns.reduce((sum, a) => sum + a.total, 0).toFixed(2)
    );

    const discountAmount = linkedRepairBookingId
      ? Math.min(subtotal, Number((days * 20).toFixed(2)))
      : 0;
    const totalPrice = Number(
      Math.max(0, subtotal + insuranceCost + addOnsCost - discountAmount).toFixed(2)
    );
    const rentalCode = `RNT-${Math.floor(1000 + Math.random() * 9000)}`;

    const payload = {
      rentalCode,
      customer: customerId || '673200000000000000000201',
      customerName: customerName || 'Customer',
      customerEmail: customerEmail || 'customer@automechanix.io',
      customerPhone,
      driverLicenseNumber: (driverLicenseNumber || '').trim().toUpperCase(),
      workshop: vehicle.workshop,
      workshopName:
        workshopOwner?.workshopProfile?.workshopName || 'AutoMechanix Mobility Hub',
      vehicle: vehicle._id,
      vehicleSnapshot: {
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        licensePlate: vehicle.licensePlate,
        category: vehicle.category,
        image: vehicle.image,
        dailyRate: vehicle.dailyRate,
        transmission: vehicle.transmission,
        fuelType: vehicle.fuelType,
      },
      pickupDate,
      returnDate,
      pickupTime,
      returnTime,
      days,
      insurancePlan,
      insuranceCost,
      addOns: resolvedAddOns,
      addOnsCost,
      subtotal,
      discountAmount,
      depositAmount: Number(vehicle.securityDeposit || 250),
      damageFee: 0,
      totalPrice,
      paymentStatus: 'paid',
      status: 'confirmed',
      linkedRepairBookingId,
      pickupInspection: {},
      returnInspection: {},
      customerNotes,
      staffNotes: '',
      reviewed: false,
    };

    if (isMongoConnected) {
      const created = await RentalBooking.create(payload);
      const message = `Rental ${rentalCode} confirmed for ${vehicle.year} ${vehicle.make} ${vehicle.model} (${days} day${days > 1 ? 's' : ''}).`;
      emitRealtimeEvent(
        'rental:updated',
        { action: 'created', rental: created, message },
        { workshopId: vehicle.workshop, userId: payload.customer }
      );
      return res.status(201).json({
        success: true,
        message,
        rental: created,
      });
    }

    const memRental = {
      _id: new mongoose.Types.ObjectId().toString(),
      ...payload,
      createdAt: new Date().toISOString(),
    };
    memoryStore.rentalBookings.unshift(memRental);
    persistMemoryStore();

    const message = `Rental ${rentalCode} confirmed for ${vehicle.year} ${vehicle.make} ${vehicle.model} (${days} day${days > 1 ? 's' : ''}).`;
    emitRealtimeEvent(
      'rental:updated',
      { action: 'created', rental: memRental, message },
      { workshopId: vehicle.workshop, userId: payload.customer }
    );

    return res.status(201).json({
      success: true,
      message,
      rental: memRental,
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/rentals/:id/status
const updateRentalStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, returnDate, staffNotes, paymentStatus } = req.body;

    // Enforce RBAC: customers can only cancel or extend their own rental dates
    if (req.user?.role === 'customer') {
      const hasOwnerFields = staffNotes !== undefined || paymentStatus !== undefined;
      const hasDisallowedStatus = status && status !== 'cancelled';
      if (hasOwnerFields || hasDisallowedStatus) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Only workshop owners can modify rental payment or staff status.',
        });
      }
    }
    const { isMongoConnected } = getDbStatus();

    const rental = isMongoConnected
      ? await RentalBooking.findById(id)
      : (memoryStore.rentalBookings || []).find((r) => String(r._id) === String(id));

    if (!rental) {
      return res.status(404).json({ success: false, message: 'Rental reservation not found.' });
    }

    if (status) rental.status = status;
    if (staffNotes !== undefined) rental.staffNotes = staffNotes;
    if (paymentStatus) rental.paymentStatus = paymentStatus;

    // Support extending rental return date with automatic price recalculation
    if (returnDate && returnDate !== rental.returnDate && returnDate >= rental.pickupDate) {
      const newDays = computeRentalDays(rental.pickupDate, returnDate);
      const dailyRate = Number(rental.vehicleSnapshot?.dailyRate || 85);
      const insDaily = INSURANCE_RATES[rental.insurancePlan] ?? 15;
      const newAddOns = (rental.addOns || []).map((a) => ({
        ...a,
        total: Number((Number(a.pricePerDay || 0) * newDays).toFixed(2)),
      }));
      const newSubtotal = Number((newDays * dailyRate).toFixed(2));
      const newInsCost = Number((newDays * insDaily).toFixed(2));
      const newAddOnsCost = Number(
        newAddOns.reduce((s, a) => s + a.total, 0).toFixed(2)
      );

      rental.returnDate = returnDate;
      rental.days = newDays;
      rental.subtotal = newSubtotal;
      rental.insuranceCost = newInsCost;
      rental.addOns = newAddOns;
      rental.addOnsCost = newAddOnsCost;
      rental.totalPrice = Number(
        Math.max(
          0,
          newSubtotal + newInsCost + newAddOnsCost - Number(rental.discountAmount || 0)
        ).toFixed(2)
      );
    }

    if (status === 'cancelled') {
      rental.paymentStatus = 'refunded';
      // Ensure vehicle is freed if it was somehow marked rented by this booking
      if (isMongoConnected) {
        const v = await RentalVehicle.findById(rental.vehicle);
        if (v && v.status === 'rented') {
          v.status = 'available';
          await v.save();
        }
      } else {
        const v = (memoryStore.rentalVehicles || []).find(
          (item) => String(item._id) === String(rental.vehicle)
        );
        if (v && v.status === 'rented') v.status = 'available';
      }
    }

    if (isMongoConnected) {
      await rental.save();
    } else {
      persistMemoryStore();
    }

    const message = `Rental ${rental.rentalCode} updated.`;
    emitRealtimeEvent(
      'rental:updated',
      { action: 'status_updated', rental, message },
      { workshopId: rental.workshop, userId: rental.customer }
    );

    return res.json({
      success: true,
      message,
      rental,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/rentals/:id/checkout (Pickup inspection & key handoff)
const checkoutRental = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { odometer, fuelLevel = 100, exteriorCondition = 'Clean, no damage', notes = '' } =
      req.body;
    const { isMongoConnected } = getDbStatus();

    const rental = isMongoConnected
      ? await RentalBooking.findById(id)
      : (memoryStore.rentalBookings || []).find((r) => String(r._id) === String(id));

    if (!rental) {
      return res.status(404).json({ success: false, message: 'Rental not found.' });
    }

    const vehicle = isMongoConnected
      ? await RentalVehicle.findById(rental.vehicle)
      : (memoryStore.rentalVehicles || []).find(
          (v) => String(v._id) === String(rental.vehicle)
        );

    const startOdometer =
      odometer !== undefined && odometer !== ''
        ? Number(odometer)
        : Number(vehicle?.mileage || 10000);

    rental.status = 'active';
    rental.paymentStatus = 'deposit_held';
    rental.pickupInspection = {
      odometer: startOdometer,
      fuelLevel: Math.min(100, Math.max(0, Number(fuelLevel) || 100)),
      exteriorCondition,
      notes,
      checkedAt: new Date().toISOString(),
    };

    if (vehicle) {
      vehicle.status = 'rented';
      vehicle.mileage = startOdometer;
      vehicle.fuelLevel = rental.pickupInspection.fuelLevel;
      vehicle.conditionNotes = `Active rental ${rental.rentalCode} with ${rental.customerName}.`;
    }

    if (isMongoConnected) {
      await rental.save();
      if (vehicle) await vehicle.save();
    } else {
      persistMemoryStore();
    }

    const message = `Checked out ${rental.rentalCode} — keys handed over and vehicle marked Rented.`;
    emitRealtimeEvent(
      'rental:updated',
      { action: 'checkout', rental, vehicle, message },
      { workshopId: rental.workshop, userId: rental.customer }
    );
    if (vehicle) {
      emitRealtimeEvent(
        'vehicle:updated',
        { action: 'rented', vehicle },
        { workshopId: rental.workshop }
      );
    }

    return res.json({
      success: true,
      message,
      rental,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/rentals/:id/checkin (Return inspection + optional Damage Report & Auto-Repair Work Order!)
const checkinRental = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      odometer,
      fuelLevel = 90,
      exteriorCondition = 'Returned clean',
      damageReported = false,
      damageFee = 0,
      notes = '',
      autoCreateRepairOrder = false,
    } = req.body;

    const { isMongoConnected } = getDbStatus();

    const rental = isMongoConnected
      ? await RentalBooking.findById(id)
      : (memoryStore.rentalBookings || []).find((r) => String(r._id) === String(id));

    if (!rental) {
      return res.status(404).json({ success: false, message: 'Rental not found.' });
    }

    const vehicle = isMongoConnected
      ? await RentalVehicle.findById(rental.vehicle)
      : (memoryStore.rentalVehicles || []).find(
          (v) => String(v._id) === String(rental.vehicle)
        );

    const parsedDamageFee = damageReported ? Math.max(0, Number(damageFee) || 0) : 0;
    const returnOdometer =
      odometer !== undefined && odometer !== ''
        ? Number(odometer)
        : Number(vehicle?.mileage || 10000) + 120;
    const returnFuel = Math.min(100, Math.max(0, Number(fuelLevel) || 90));

    rental.status = 'returned';
    rental.damageFee = parsedDamageFee;
    rental.paymentStatus = parsedDamageFee > 0 ? 'paid' : 'refunded';
    rental.returnInspection = {
      odometer: returnOdometer,
      fuelLevel: returnFuel,
      exteriorCondition,
      damageReported: Boolean(damageReported),
      damageFee: parsedDamageFee,
      notes,
      checkedAt: new Date().toISOString(),
    };

    let createdRepairOrder = null;

    if (vehicle) {
      vehicle.mileage = Math.max(Number(vehicle.mileage || 0), returnOdometer);
      vehicle.fuelLevel = returnFuel;
      vehicle.tripsCount = Number(vehicle.tripsCount || 0) + 1;
      vehicle.lastInspectionDate = getDateOffset(0);

      if (damageReported && autoCreateRepairOrder) {
        vehicle.status = 'in_maintenance';
        vehicle.conditionNotes = `Post-rental damage inspection from ${rental.rentalCode}: ${notes || exteriorCondition}`;

        const repairPayload = {
          bookingCode: `DMG-${Math.floor(1000 + Math.random() * 9000)}`,
          customer: vehicle.workshop,
          customerName: `${rental.workshopName} (Damage Turnaround)`,
          customerEmail: rental.customerEmail,
          customerPhone: rental.customerPhone,
          workshop: vehicle.workshop,
          workshopName: rental.workshopName,
          items: [
            {
              name: `Post-Rental Damage Repair (${rental.rentalCode})`,
              category: 'service',
              sku: 'DMG-REP',
              price: parsedDamageFee > 0 ? parsedDamageFee : 185,
              quantity: 1,
            },
          ],
          scheduledDate: getDateOffset(0),
          timeSlot: '04:00 PM',
          vehicleDetails: {
            make: vehicle.make,
            model: vehicle.model,
            year: vehicle.year,
            licensePlate: vehicle.licensePlate,
            vin: vehicle.vin || '',
            odometer: returnOdometer,
            notes: `Auto-generated from return check-in of ${rental.rentalCode}: ${notes || exteriorCondition}`,
          },
          totalPrice: parsedDamageFee > 0 ? parsedDamageFee : 185,
          status: 'in_progress',
          priority: 'urgent',
          bayAssigned: 'Bay 1',
          assignedTechnician: 'Lead Body & Mechanical Tech',
          mechanicNotes: `Reported at check-in: ${exteriorCondition}. ${notes}`,
          paymentStatus: 'paid',
          isFleetMaintenance: true,
          fleetVehicleId: String(vehicle._id),
          diagnosticChecklist: [
            { area: 'Exterior / Reported Damage', status: 'fail', notes: exteriorCondition },
            { area: 'Safety & Roadworthiness', status: 'attention', notes: 'Post-rental verification required' },
          ],
          additionalWorkEstimate: { description: '', amount: 0, status: 'none' },
        };

        if (isMongoConnected) {
          createdRepairOrder = await Booking.create(repairPayload);
        } else {
          createdRepairOrder = {
            _id: new mongoose.Types.ObjectId().toString(),
            ...repairPayload,
            createdAt: new Date().toISOString(),
          };
          memoryStore.bookings.unshift(createdRepairOrder);
        }
      } else {
        const needsService =
          Number(vehicle.mileage) >= Number(vehicle.nextServiceMileage || 999999) - 250;
        vehicle.status = needsService ? 'inspection_due' : 'available';
        vehicle.conditionNotes = needsService
          ? `Returned from ${rental.rentalCode} — approaching scheduled service mileage.`
          : `Returned cleanly from ${rental.rentalCode}. Ready for next reservation.`;
      }
    }

    if (isMongoConnected) {
      await rental.save();
      if (vehicle) await vehicle.save();
    } else {
      persistMemoryStore();
    }

    const message = createdRepairOrder
      ? `Rental ${rental.rentalCode} returned. Damage work order ${createdRepairOrder.bookingCode} automatically dispatched to shop!`
      : `Rental ${rental.rentalCode} checked in cleanly. Deposit processed.`;

    emitRealtimeEvent(
      'rental:updated',
      { action: 'checkin', rental, vehicle, repairOrder: createdRepairOrder, message },
      { workshopId: rental.workshop, userId: rental.customer }
    );
    if (vehicle) {
      emitRealtimeEvent(
        'vehicle:updated',
        { action: vehicle.status, vehicle },
        { workshopId: rental.workshop }
      );
    }
    if (createdRepairOrder) {
      emitRealtimeEvent(
        'booking:created',
        { booking: createdRepairOrder, message },
        { workshopId: rental.workshop }
      );
    }

    return res.json({
      success: true,
      message,
      rental,
      repairOrder: createdRepairOrder,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getRentals,
  createRental,
  updateRentalStatus,
  checkoutRental,
  checkinRental,
};
