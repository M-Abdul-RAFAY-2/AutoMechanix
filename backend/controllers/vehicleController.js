const mongoose = require('mongoose');
const RentalVehicle = require('../models/RentalVehicle');
const RentalBooking = require('../models/RentalBooking');
const Booking = require('../models/Booking');
const User = require('../models/User');
const {
  getDbStatus,
  memoryStore,
  persistMemoryStore,
  getDateOffset,
} = require('../config/db');
const { emitRealtimeEvent } = require('../config/socket');

const datesOverlap = (startA, endA, startB, endB) => {
  if (!startA || !endA || !startB || !endB) return false;
  return startA <= endB && endA >= startB;
};

// GET /api/vehicles
const getVehicles = async (req, res, next) => {
  try {
    const {
      workshopId,
      category,
      status,
      fuelType,
      transmission,
      minSeats,
      maxDailyRate,
      search,
      pickupDate,
      returnDate,
      courtesyOnly,
      sort,
    } = req.query;

    const { isMongoConnected } = getDbStatus();

    const [rawVehicles, rawOwners, activeRentals] = isMongoConnected
      ? await Promise.all([
          RentalVehicle.find({}).lean(),
          User.find({ role: 'business_owner' }).lean(),
          RentalBooking.find({
            status: { $in: ['pending', 'confirmed', 'active', 'overdue'] },
          }).lean(),
        ])
      : [
          [...(memoryStore.rentalVehicles || [])],
          memoryStore.users.filter((u) => u.role === 'business_owner'),
          (memoryStore.rentalBookings || []).filter((r) =>
            ['pending', 'confirmed', 'active', 'overdue'].includes(r.status)
          ),
        ];

    const hubMap = {};
    rawOwners.forEach((owner) => {
      const p = owner.workshopProfile || {};
      const coords = p.location?.coordinates || [-73.9851, 40.7589];
      hubMap[String(owner._id)] = {
        _id: String(owner._id),
        workshopName: p.workshopName || `${owner.name}'s Hub`,
        address: p.address || '',
        city: p.city || '',
        rating: p.rating || 4.8,
        openHours: p.openHours || '08:00 AM - 06:00 PM',
        image: p.image || '/images/workshop-apex.jpg',
        latitude: Number(coords[1]),
        longitude: Number(coords[0]),
      };
    });

    let vehicles = rawVehicles.map((v) => {
      const vid = String(v._id);
      const wid = String(v.workshop);
      const vehicleRentals = activeRentals.filter((r) => String(r.vehicle) === vid);

      let dateConflict = false;
      if (pickupDate && returnDate) {
        dateConflict = vehicleRentals.some((r) =>
          datesOverlap(pickupDate, returnDate, r.pickupDate, r.returnDate)
        );
      }

      const milesUntilService =
        Number(v.nextServiceMileage || 20000) - Number(v.mileage || 0);
      const maintenanceAlert =
        v.status === 'in_maintenance' ||
        v.status === 'inspection_due' ||
        milesUntilService <= 1000;

      return {
        ...v,
        _id: vid,
        workshop: wid,
        milesUntilService,
        maintenanceAlert,
        dateConflict,
        isAvailableForDates:
          v.status !== 'in_maintenance' && !dateConflict,
        bookedDateRanges: vehicleRentals.map((r) => ({
          rentalCode: r.rentalCode,
          pickupDate: r.pickupDate,
          returnDate: r.returnDate,
          status: r.status,
        })),
        workshopInfo: hubMap[wid] || {
          _id: wid,
          workshopName: 'AutoMechanix Mobility Hub',
          address: 'Midtown, NY',
          city: 'New York, NY',
          rating: 4.8,
        },
      };
    });

    if (workshopId && workshopId !== 'all') {
      vehicles = vehicles.filter((v) => String(v.workshop) === String(workshopId));
    }
    if (category && category !== 'all') {
      vehicles = vehicles.filter(
        (v) => v.category.toLowerCase() === category.toLowerCase()
      );
    }
    if (status && status !== 'all') {
      vehicles = vehicles.filter((v) => v.status === status);
    }
    if (fuelType && fuelType !== 'all') {
      vehicles = vehicles.filter(
        (v) => v.fuelType.toLowerCase() === fuelType.toLowerCase()
      );
    }
    if (transmission && transmission !== 'all') {
      vehicles = vehicles.filter(
        (v) => v.transmission.toLowerCase() === transmission.toLowerCase()
      );
    }
    if (minSeats && Number.isFinite(Number(minSeats))) {
      vehicles = vehicles.filter((v) => Number(v.seats) >= Number(minSeats));
    }
    if (maxDailyRate && Number.isFinite(Number(maxDailyRate))) {
      vehicles = vehicles.filter(
        (v) => Number(v.dailyRate) <= Number(maxDailyRate)
      );
    }
    if (courtesyOnly === 'true') {
      vehicles = vehicles.filter((v) => Boolean(v.isCourtesyLoaner));
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      vehicles = vehicles.filter(
        (v) =>
          `${v.year} ${v.make} ${v.model} ${v.trim || ''}`.toLowerCase().includes(q) ||
          (v.licensePlate || '').toLowerCase().includes(q) ||
          (v.vin || '').toLowerCase().includes(q) ||
          (v.category || '').toLowerCase().includes(q) ||
          (v.fuelType || '').toLowerCase().includes(q) ||
          (v.workshopInfo?.workshopName || '').toLowerCase().includes(q) ||
          (v.workshopInfo?.city || '').toLowerCase().includes(q) ||
          (v.features || []).some((f) => f.toLowerCase().includes(q))
      );
    }

    if (sort === 'price_asc') {
      vehicles.sort((a, b) => Number(a.dailyRate) - Number(b.dailyRate));
    } else if (sort === 'price_desc') {
      vehicles.sort((a, b) => Number(b.dailyRate) - Number(a.dailyRate));
    } else if (sort === 'rating') {
      vehicles.sort((a, b) => Number(b.rating) - Number(a.rating));
    } else if (sort === 'mileage_asc') {
      vehicles.sort((a, b) => Number(a.mileage) - Number(b.mileage));
    } else {
      // Available first, then by rating
      vehicles.sort((a, b) => {
        if (a.status === 'available' && b.status !== 'available') return -1;
        if (a.status !== 'available' && b.status === 'available') return 1;
        return Number(b.rating) - Number(a.rating);
      });
    }

    return res.json({
      success: true,
      count: vehicles.length,
      summary: {
        total: vehicles.length,
        available: vehicles.filter((v) => v.status === 'available').length,
        rented: vehicles.filter((v) => v.status === 'rented').length,
        inMaintenance: vehicles.filter((v) => v.status === 'in_maintenance').length,
        inspectionDue: vehicles.filter((v) => v.status === 'inspection_due').length,
      },
      vehicles,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/vehicles
const createVehicle = async (req, res, next) => {
  try {
    const {
      workshop,
      make,
      model,
      year = 2024,
      trim = '',
      category = 'Sedan',
      licensePlate,
      vin = '',
      color = 'Metallic Silver',
      transmission = 'Automatic',
      fuelType = 'Gasoline',
      seats = 5,
      mileage = 5000,
      dailyRate,
      weeklyRate,
      securityDeposit = 250,
      image,
      features = [],
      fuelLevel = 100,
      nextServiceMileage,
      conditionNotes = 'Clean and ready for dispatch.',
      isCourtesyLoaner = false,
    } = req.body;

    if (!workshop || !make || !model || !licensePlate || dailyRate === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Workshop, make, model, license plate, and daily rate are required.',
      });
    }

    const rate = Number(dailyRate);
    if (!Number.isFinite(rate) || rate <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Daily rate must be a positive number.',
      });
    }

    const categoryDefaultImage = {
      Sedan: '/images/car-sedan.jpg',
      SUV: '/images/car-suv.jpg',
      'EV / Hybrid': '/images/car-ev.jpg',
      Truck: '/images/car-truck.jpg',
      Sports: '/images/car-coupe.jpg',
      Van: '/images/car-van.jpg',
      Compact: '/images/car-compact.jpg',
    };

    const parsedMileage = Math.max(0, Number(mileage) || 0);
    const parsedFeatures = Array.isArray(features)
      ? features
      : typeof features === 'string' && features.trim()
      ? features.split(',').map((s) => s.trim()).filter(Boolean)
      : ['Apple CarPlay', 'Backup Camera', 'Bluetooth'];

    const payload = {
      workshop,
      make: make.trim(),
      model: model.trim(),
      year: Number(year) || 2024,
      trim: trim.trim(),
      category,
      licensePlate: licensePlate.trim().toUpperCase(),
      vin: vin.trim().toUpperCase(),
      color: color.trim(),
      transmission,
      fuelType,
      seats: Math.max(2, Number(seats) || 5),
      mileage: parsedMileage,
      dailyRate: Number(rate.toFixed(2)),
      weeklyRate:
        weeklyRate && Number(weeklyRate) > 0
          ? Number(Number(weeklyRate).toFixed(2))
          : Number((rate * 6).toFixed(2)),
      securityDeposit: Math.max(0, Number(securityDeposit) || 250),
      image: image || categoryDefaultImage[category] || '/images/car-sedan.jpg',
      features: parsedFeatures,
      status: 'available',
      fuelLevel: Math.min(100, Math.max(0, Number(fuelLevel) || 100)),
      nextServiceMileage:
        Number(nextServiceMileage) > parsedMileage
          ? Number(nextServiceMileage)
          : parsedMileage + 5000,
      lastInspectionDate: getDateOffset(0),
      conditionNotes: conditionNotes.trim(),
      rating: 5.0,
      tripsCount: 0,
      isCourtesyLoaner: Boolean(isCourtesyLoaner),
    };

    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const created = await RentalVehicle.create(payload);
      const message = `${payload.year} ${payload.make} ${payload.model} added to rental fleet.`;
      emitRealtimeEvent(
        'vehicle:updated',
        { action: 'created', vehicle: created, message },
        { workshopId: workshop }
      );
      return res.status(201).json({
        success: true,
        message,
        vehicle: created,
      });
    }

    const memVehicle = {
      _id: new mongoose.Types.ObjectId().toString(),
      ...payload,
      createdAt: new Date().toISOString(),
    };
    memoryStore.rentalVehicles.unshift(memVehicle);
    persistMemoryStore();

    const message = `${payload.year} ${payload.make} ${payload.model} added to rental fleet.`;
    emitRealtimeEvent(
      'vehicle:updated',
      { action: 'created', vehicle: memVehicle, message },
      { workshopId: workshop }
    );

    return res.status(201).json({
      success: true,
      message,
      vehicle: memVehicle,
    });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/vehicles/:id
const updateVehicle = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body };

    if (updates.dailyRate !== undefined) {
      updates.dailyRate = Number(Number(updates.dailyRate).toFixed(2));
    }
    if (updates.weeklyRate !== undefined) {
      updates.weeklyRate = Number(Number(updates.weeklyRate).toFixed(2));
    }
    if (updates.mileage !== undefined) {
      updates.mileage = Math.max(0, Number(updates.mileage) || 0);
    }
    if (updates.fuelLevel !== undefined) {
      updates.fuelLevel = Math.min(100, Math.max(0, Number(updates.fuelLevel) || 0));
    }
    if (typeof updates.features === 'string') {
      updates.features = updates.features
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }

    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const updated = await RentalVehicle.findByIdAndUpdate(id, updates, {
        new: true,
        runValidators: true,
      });
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Vehicle not found.' });
      }
      emitRealtimeEvent(
        'vehicle:updated',
        { action: 'updated', vehicle: updated, message: 'Fleet vehicle updated.' },
        { workshopId: updated.workshop }
      );
      return res.json({
        success: true,
        message: 'Fleet vehicle updated.',
        vehicle: updated,
      });
    }

    const idx = (memoryStore.rentalVehicles || []).findIndex(
      (v) => String(v._id) === String(id)
    );
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Vehicle not found.' });
    }

    memoryStore.rentalVehicles[idx] = {
      ...memoryStore.rentalVehicles[idx],
      ...updates,
      _id: String(id),
    };
    persistMemoryStore();

    const updatedVehicle = memoryStore.rentalVehicles[idx];
    emitRealtimeEvent(
      'vehicle:updated',
      { action: 'updated', vehicle: updatedVehicle, message: 'Fleet vehicle updated.' },
      { workshopId: updatedVehicle.workshop }
    );

    return res.json({
      success: true,
      message: 'Fleet vehicle updated.',
      vehicle: updatedVehicle,
    });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/vehicles/:id
const deleteVehicle = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const deleted = await RentalVehicle.findByIdAndDelete(id);
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Vehicle not found.' });
      }
      emitRealtimeEvent(
        'vehicle:updated',
        { action: 'deleted', vehicleId: id, message: 'Vehicle removed from fleet.' },
        { workshopId: deleted.workshop }
      );
      return res.json({
        success: true,
        message: 'Vehicle removed from fleet.',
        deletedId: id,
      });
    }

    const idx = (memoryStore.rentalVehicles || []).findIndex(
      (v) => String(v._id) === String(id)
    );
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Vehicle not found.' });
    }
    const [removedVehicle] = memoryStore.rentalVehicles.splice(idx, 1);
    persistMemoryStore();

    emitRealtimeEvent(
      'vehicle:updated',
      { action: 'deleted', vehicleId: id, message: 'Vehicle removed from fleet.' },
      { workshopId: removedVehicle?.workshop }
    );

    return res.json({
      success: true,
      message: 'Vehicle removed from fleet.',
      deletedId: id,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/vehicles/:id/send-to-maintenance
const sendVehicleToMaintenance = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      serviceName = 'Fleet Turnaround Multi-Point Inspection & Service',
      estimatedCost = 95,
      bayAssigned = 'Bay 1',
      assignedTechnician = 'Lead Fleet Tech',
      notes = 'Dispatched from Rental Fleet to Repair Bay.',
      timeSlot = '02:30 PM',
      scheduledDate,
    } = req.body;

    const { isMongoConnected } = getDbStatus();
    const vehicle = isMongoConnected
      ? await RentalVehicle.findById(id)
      : (memoryStore.rentalVehicles || []).find((v) => String(v._id) === String(id));

    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Fleet vehicle not found.' });
    }

    const owner = isMongoConnected
      ? await User.findById(vehicle.workshop).lean()
      : memoryStore.users.find((u) => String(u._id) === String(vehicle.workshop));

    const bookingCode = `FLT-${Math.floor(1000 + Math.random() * 9000)}`;
    const workOrderPayload = {
      bookingCode,
      customer: vehicle.workshop,
      customerName: `${owner?.workshopProfile?.workshopName || 'Fleet'} (Internal)`,
      customerEmail: owner?.email || 'fleet@automechanix.io',
      customerPhone: owner?.phone || '',
      workshop: vehicle.workshop,
      workshopName: owner?.workshopProfile?.workshopName || 'AutoMechanix Hub',
      items: [
        {
          name: serviceName,
          category: 'service',
          sku: 'FLT-MAINT',
          price: Number(estimatedCost) || 95,
          quantity: 1,
        },
      ],
      scheduledDate: scheduledDate || getDateOffset(0),
      timeSlot,
      vehicleDetails: {
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        licensePlate: vehicle.licensePlate,
        vin: vehicle.vin || '',
        odometer: vehicle.mileage || 0,
        notes,
      },
      totalPrice: Number(estimatedCost) || 95,
      status: 'in_progress',
      priority: 'fleet_turnaround',
      bayAssigned,
      assignedTechnician,
      mechanicNotes: notes,
      paymentStatus: 'paid',
      isFleetMaintenance: true,
      fleetVehicleId: String(vehicle._id),
      needsLoanerCar: false,
      diagnosticChecklist: [
        { area: 'Brakes & Rotors', status: 'pass', notes: 'Pending check' },
        { area: 'Fluids & Oil', status: 'attention', notes: 'Fleet interval inspection' },
        { area: 'Tires & Pressure', status: 'pass', notes: 'Pending check' },
      ],
      additionalWorkEstimate: {
        description: '',
        amount: 0,
        status: 'none',
      },
    };

    let createdOrder;
    if (isMongoConnected) {
      vehicle.status = 'in_maintenance';
      vehicle.conditionNotes = `In ${bayAssigned} (${bookingCode}): ${serviceName}`;
      await vehicle.save();
      createdOrder = await Booking.create(workOrderPayload);
    } else {
      vehicle.status = 'in_maintenance';
      vehicle.conditionNotes = `In ${bayAssigned} (${bookingCode}): ${serviceName}`;
      createdOrder = {
        _id: new mongoose.Types.ObjectId().toString(),
        ...workOrderPayload,
        createdAt: new Date().toISOString(),
      };
      memoryStore.bookings.unshift(createdOrder);
      persistMemoryStore();
    }

    const message = `${vehicle.year} ${vehicle.make} ${vehicle.model} dispatched to ${bayAssigned} (${bookingCode}).`;
    emitRealtimeEvent(
      'vehicle:updated',
      { action: 'maintenance', vehicle, workOrder: createdOrder, message },
      { workshopId: vehicle.workshop }
    );
    emitRealtimeEvent(
      'booking:created',
      { booking: createdOrder, message },
      { workshopId: vehicle.workshop }
    );

    return res.status(201).json({
      success: true,
      message,
      vehicle,
      workOrder: createdOrder,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  sendVehicleToMaintenance,
};
