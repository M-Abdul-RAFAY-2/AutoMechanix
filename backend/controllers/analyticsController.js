const Booking = require('../models/Booking');
const RentalVehicle = require('../models/RentalVehicle');
const RentalBooking = require('../models/RentalBooking');
const ServiceItem = require('../models/ServiceItem');
const User = require('../models/User');
const { getDbStatus, memoryStore, getDateOffset } = require('../config/db');

// GET /api/analytics/owner/:workshopId
const getOwnerAnalytics = async (req, res) => {
  try {
    const { workshopId } = req.params;
    const { isMongoConnected } = getDbStatus();
    const today = getDateOffset(0);

    const [owner, bookings, vehicles, rentals, catalog] = isMongoConnected
      ? await Promise.all([
          User.findById(workshopId).lean(),
          Booking.find({ workshop: workshopId }).lean(),
          RentalVehicle.find({ workshop: workshopId }).lean(),
          RentalBooking.find({ workshop: workshopId }).lean(),
          ServiceItem.find({ workshop: workshopId }).lean(),
        ])
      : [
          memoryStore.users.find((u) => String(u._id) === String(workshopId)),
          memoryStore.bookings.filter((b) => String(b.workshop) === String(workshopId)),
          (memoryStore.rentalVehicles || []).filter(
            (v) => String(v.workshop) === String(workshopId)
          ),
          (memoryStore.rentalBookings || []).filter(
            (r) => String(r.workshop) === String(workshopId)
          ),
          memoryStore.serviceItems.filter((i) => String(i.workshop) === String(workshopId)),
        ];

    const bayCount = Number(owner?.workshopProfile?.bayCount) || 4;
    const activeRepairBookings = bookings.filter((b) => b.status !== 'cancelled');
    const activeRentalBookings = rentals.filter((r) => r.status !== 'cancelled');

    const repairRevenue = Number(
      activeRepairBookings
        .reduce((sum, b) => sum + Number(b.totalPrice || 0), 0)
        .toFixed(2)
    );
    const rentalRevenue = Number(
      activeRentalBookings
        .reduce(
          (sum, r) => sum + Number(r.totalPrice || 0) + Number(r.damageFee || 0),
          0
        )
        .toFixed(2)
    );
    const combinedRevenue = Number((repairRevenue + rentalRevenue).toFixed(2));

    const totalFleet = vehicles.length;
    const availableFleet = vehicles.filter((v) => v.status === 'available').length;
    const rentedFleet = vehicles.filter((v) => v.status === 'rented').length;
    const maintenanceFleet = vehicles.filter((v) => v.status === 'in_maintenance').length;
    const inspectionDueFleet = vehicles.filter((v) => v.status === 'inspection_due').length;

    const fleetUtilizationPct =
      totalFleet > 0 ? Math.round((rentedFleet / totalFleet) * 100) : 0;

    // Live Bay Board
    const bayBoard = Array.from({ length: bayCount }, (_, idx) => {
      const bayName = `Bay ${idx + 1}`;
      const currentJob =
        bookings.find(
          (b) => b.bayAssigned === bayName && b.status === 'in_progress'
        ) ||
        bookings.find(
          (b) =>
            b.bayAssigned === bayName &&
            b.scheduledDate === today &&
            b.status === 'confirmed'
        ) ||
        null;

      return {
        bayName,
        status: currentJob
          ? currentJob.status === 'in_progress'
            ? 'occupied'
            : 'queued'
          : 'idle',
        job: currentJob
          ? {
              _id: String(currentJob._id),
              bookingCode: currentJob.bookingCode,
              customerName: currentJob.customerName,
              vehicle: `${currentJob.vehicleDetails?.year || ''} ${
                currentJob.vehicleDetails?.make || ''
              } ${currentJob.vehicleDetails?.model || ''}`.trim(),
              licensePlate: currentJob.vehicleDetails?.licensePlate || '',
              timeSlot: currentJob.timeSlot,
              status: currentJob.status,
              isFleetMaintenance: Boolean(currentJob.isFleetMaintenance),
              assignedTechnician: currentJob.assignedTechnician || 'Master Tech',
            }
          : null,
      };
    });

    // Low-stock parts alerts
    const lowStockParts = catalog
      .filter(
        (i) =>
          i.category === 'part' &&
          Number(i.stockQuantity || 0) <= Number(i.lowStockThreshold ?? 10)
      )
      .map((i) => ({
        _id: String(i._id),
        name: i.name,
        sku: i.sku,
        stockQuantity: i.stockQuantity,
        lowStockThreshold: i.lowStockThreshold ?? 10,
      }));

    // Vehicles needing attention
    const fleetAlerts = vehicles
      .filter(
        (v) =>
          v.status === 'in_maintenance' ||
          v.status === 'inspection_due' ||
          Number(v.nextServiceMileage || 20000) - Number(v.mileage || 0) <= 1000
      )
      .map((v) => ({
        _id: String(v._id),
        label: `${v.year} ${v.make} ${v.model} (${v.licensePlate})`,
        status: v.status,
        mileage: v.mileage,
        nextServiceMileage: v.nextServiceMileage,
      }));

    // Actionable alerts/notifications list
    const alerts = [];
    lowStockParts.forEach((p) => {
      alerts.push({
        id: `stock-${p._id}`,
        severity: 'warning',
        category: 'inventory',
        title: `Low Stock: ${p.name}`,
        detail: `${p.stockQuantity} left (threshold: ${p.lowStockThreshold}) • SKU ${p.sku}`,
        actionTab: 'inventory',
      });
    });
    fleetAlerts.forEach((f) => {
      alerts.push({
        id: `fleet-${f._id}`,
        severity: f.status === 'in_maintenance' ? 'info' : 'warning',
        category: 'fleet',
        title:
          f.status === 'in_maintenance'
            ? `In Repair Bay: ${f.label}`
            : `Service Due Soon: ${f.label}`,
        detail: `${Number(f.mileage).toLocaleString()} mi / ${Number(
          f.nextServiceMileage
        ).toLocaleString()} mi interval`,
        actionTab: 'fleet',
      });
    });
    rentals
      .filter((r) => r.status === 'confirmed' && r.pickupDate <= today)
      .forEach((r) => {
        alerts.push({
          id: `pickup-${r._id}`,
          severity: 'info',
          category: 'rentals',
          title: `Ready for Pickup: ${r.rentalCode}`,
          detail: `${r.customerName} — ${r.vehicleSnapshot?.year} ${r.vehicleSnapshot?.make} ${r.vehicleSnapshot?.model}`,
          actionTab: 'rentals',
        });
      });
    rentals
      .filter((r) => r.status === 'active' && r.returnDate < today)
      .forEach((r) => {
        alerts.push({
          id: `overdue-${r._id}`,
          severity: 'critical',
          category: 'rentals',
          title: `Overdue Rental: ${r.rentalCode}`,
          detail: `${r.customerName} was due back on ${r.returnDate}`,
          actionTab: 'rentals',
        });
      });
    bookings
      .filter((b) => b.status === 'pending')
      .forEach((b) => {
        alerts.push({
          id: `pending-${b._id}`,
          severity: 'info',
          category: 'bookings',
          title: `Pending Repair Confirmation: ${b.bookingCode}`,
          detail: `${b.customerName} • ${b.scheduledDate} at ${b.timeSlot}`,
          actionTab: 'bookings',
        });
      });

    // 7-day activity overview
    const sevenDayActivity = Array.from({ length: 7 }, (_, i) => {
      const dateStr = getDateOffset(i - 2);
      const repCount = bookings.filter(
        (b) => b.scheduledDate === dateStr && b.status !== 'cancelled'
      ).length;
      const rntCount = rentals.filter(
        (r) =>
          r.status !== 'cancelled' &&
          r.pickupDate <= dateStr &&
          r.returnDate >= dateStr
      ).length;
      return {
        date: dateStr,
        label:
          dateStr === today
            ? 'Today'
            : new Date(`${dateStr}T12:00:00`).toLocaleDateString('en-US', {
                weekday: 'short',
              }),
        repairs: repCount,
        rentals: rntCount,
      };
    });

    return res.json({
      success: true,
      analytics: {
        combinedRevenue,
        repairRevenue,
        rentalRevenue,
        todayRepairsCount: bookings.filter(
          (b) => b.scheduledDate === today && b.status !== 'cancelled'
        ).length,
        inProgressRepairsCount: bookings.filter((b) => b.status === 'in_progress').length,
        pendingRepairsCount: bookings.filter((b) => b.status === 'pending').length,
        activeRentalsCount: rentals.filter(
          (r) => r.status === 'active' || r.status === 'overdue'
        ).length,
        confirmedPickupsCount: rentals.filter((r) => r.status === 'confirmed').length,
        fleet: {
          total: totalFleet,
          available: availableFleet,
          rented: rentedFleet,
          inMaintenance: maintenanceFleet,
          inspectionDue: inspectionDueFleet,
          utilizationPct: fleetUtilizationPct,
        },
        bayBoard,
        lowStockParts,
        fleetAlerts,
        alerts,
        sevenDayActivity,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to load owner analytics.',
      error: error.message,
    });
  }
};

module.exports = {
  getOwnerAnalytics,
};
