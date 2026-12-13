import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Clock,
  Car,
  Wrench,
  Package,
  CheckCircle2,
  MapPin,
  AlertCircle,
  Check,
  Sparkles,
  KeyRound,
} from 'lucide-react';
import { apiRequest } from './apiClient';
import BrandLogo from './BrandLogo';

const getDateOffsetStr = (days = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

export default function BookingModal({
  isOpen,
  onClose,
  workshops = [],
  initialWorkshopId,
  initialServiceItem,
  initialVehicle,
  currentUser,
  onBookingConfirmed,
}) {
  const [selectedWorkshopId, setSelectedWorkshopId] = useState('');
  const [selectedItemIds, setSelectedItemIds] = useState([]);
  const [scheduledDate, setScheduledDate] = useState(getDateOffsetStr(0));
  const [timeSlot, setTimeSlot] = useState('09:00 AM');
  const [availability, setAvailability] = useState({ slots: [], loading: false });

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [vehicleMake, setVehicleMake] = useState('Honda');
  const [vehicleModel, setVehicleModel] = useState('Civic Touring');
  const [vehicleYear, setVehicleYear] = useState(2023);
  const [licensePlate, setLicensePlate] = useState('');
  const [odometer, setOdometer] = useState('');
  const [notes, setNotes] = useState('');

  // Courtesy Loaner Rental Add-on
  const [needsLoanerCar, setNeedsLoanerCar] = useState(false);
  const [loanerVehicleId, setLoanerVehicleId] = useState('');
  const [loanerReturnDate, setLoanerReturnDate] = useState(getDateOffsetStr(1));

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedData, setConfirmedData] = useState(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setConfirmedData(null);
    setErrorMsg('');
    setNeedsLoanerCar(false);
    setLoanerVehicleId('');
    setScheduledDate(getDateOffsetStr(0));
    setLoanerReturnDate(getDateOffsetStr(1));

    const targetWId =
      initialServiceItem?.workshop ||
      initialWorkshopId ||
      workshops[0]?._id ||
      '';
    setSelectedWorkshopId(String(targetWId));

    if (initialServiceItem?._id) {
      setSelectedItemIds([String(initialServiceItem._id)]);
    } else {
      const targetW = workshops.find((w) => String(w._id) === String(targetWId));
      if (targetW && targetW.catalog?.length > 0) {
        setSelectedItemIds([String(targetW.catalog[0]._id)]);
      } else {
        setSelectedItemIds([]);
      }
    }

    if (currentUser) {
      setCustomerName(currentUser.name || '');
      setCustomerEmail(currentUser.email || '');
      setCustomerPhone(currentUser.phone || '');
      const defaultCar =
        initialVehicle ||
        currentUser.savedVehicles?.[0] ||
        currentUser.vehicleInfo;
      if (defaultCar?.make) {
        setVehicleMake(defaultCar.make);
        setVehicleModel(defaultCar.model || '');
        setVehicleYear(defaultCar.year || 2023);
        setLicensePlate(defaultCar.licensePlate || '');
        setOdometer(defaultCar.mileage ? String(defaultCar.mileage) : '');
      }
    }
  }, [isOpen, initialWorkshopId, initialServiceItem, initialVehicle, currentUser, workshops]);

  useEffect(() => {
    if (!isOpen || confirmedData || selectedWorkshopId || workshops.length === 0) return;
    const targetWId = initialServiceItem?.workshop || initialWorkshopId || workshops[0]?._id || '';
    if (!targetWId) return;
    setSelectedWorkshopId(String(targetWId));
    if (initialServiceItem?._id) {
      setSelectedItemIds([String(initialServiceItem._id)]);
    } else {
      const targetW = workshops.find((w) => String(w._id) === String(targetWId));
      if (targetW && targetW.catalog?.length > 0) {
        setSelectedItemIds([String(targetW.catalog[0]._id)]);
      }
    }
  }, [isOpen, confirmedData, selectedWorkshopId, workshops, initialWorkshopId, initialServiceItem]);

  useEffect(() => {
    if (!isOpen || !selectedWorkshopId || !scheduledDate) return;
    let active = true;
    const loadSlots = async () => {
      setAvailability((prev) => ({ ...prev, loading: true }));
      try {
        const data = await apiRequest(
          `/bookings/availability?workshopId=${selectedWorkshopId}&date=${scheduledDate}`
        );
        if (!active) return;
        const slots = data.slots || [];
        setAvailability({ slots, loading: false });
        const firstOpen = slots.find((s) => s.available);
        if (firstOpen) setTimeSlot(firstOpen.timeSlot);
      } catch {
        if (!active) return;
        setAvailability({
          slots: [
            '08:30 AM',
            '09:00 AM',
            '10:30 AM',
            '11:00 AM',
            '01:00 PM',
            '02:30 PM',
            '04:00 PM',
            '05:00 PM',
          ].map((s) => ({ timeSlot: s, available: true, remainingBays: 4 })),
          loading: false,
        });
      }
    };
    loadSlots();
    return () => {
      active = false;
    };
  }, [isOpen, selectedWorkshopId, scheduledDate]);

  if (!isOpen) return null;

  const activeWorkshop = workshops.find(
    (w) => String(w._id) === String(selectedWorkshopId)
  );
  const workshopCatalog = activeWorkshop?.catalog || [];
  const availableLoaners = (activeWorkshop?.fleet || []).filter(
    (v) => v.status === 'available'
  );
  const savedVehicles = currentUser?.savedVehicles || [];

  const toggleItemSelection = (itemId) => {
    const strId = String(itemId);
    setSelectedItemIds((prev) =>
      prev.includes(strId) ? prev.filter((id) => id !== strId) : [...prev, strId]
    );
  };

  const selectedItems = workshopCatalog.filter((item) =>
    selectedItemIds.includes(String(item._id))
  );
  const repairTotal = selectedItems.reduce(
    (sum, item) => sum + Number(item.price || 0),
    0
  );

  const selectedLoaner = availableLoaners.find(
    (v) => String(v._id) === String(loanerVehicleId)
  );
  const loanerDays = Math.max(
    1,
    Math.round(
      (new Date(`${loanerReturnDate}T12:00:00`).getTime() -
        new Date(`${scheduledDate}T12:00:00`).getTime()) /
        (1000 * 60 * 60 * 24)
    ) || 1
  );
  const loanerTotal =
    needsLoanerCar && selectedLoaner
      ? Math.max(0, (Number(selectedLoaner.dailyRate) - 20) * loanerDays)
      : 0;

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (selectedItemIds.length === 0) {
      setErrorMsg('Please select at least one repair service or replacement part.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await apiRequest('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          customerId: currentUser?._id,
          customerName,
          customerEmail,
          customerPhone,
          workshopId: selectedWorkshopId,
          serviceItemId: selectedItemIds[0],
          itemIds: selectedItemIds,
          scheduledDate,
          timeSlot,
          vehicleDetails: {
            make: vehicleMake,
            model: vehicleModel,
            year: Number(vehicleYear),
            licensePlate,
            odometer: Number(odometer) || 0,
            notes,
          },
          needsLoanerCar,
          loanerVehicleId: needsLoanerCar ? loanerVehicleId : '',
          loanerReturnDate,
          driverLicenseNumber: currentUser?.driverLicense?.number || '',
        }),
      });

      setConfirmedData(response);
      if (onBookingConfirmed) onBookingConfirmed(response.booking);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to confirm booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-floating overflow-hidden my-6">
        {/* Header */}
        <div className="px-6 py-4 bg-obsidian-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo variant="mark" size="sm" />
            <div>
              <h2 className="text-base font-display font-bold">Schedule Repair &amp; Service Bay</h2>
              <p className="text-xs text-slate-300">
                Choose services, reserve your lift time, and optionally add a courtesy loaner car
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmedData?.booking ? (
          <div className="p-6 space-y-5">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-emerald-950">
                    Repair Work Order Confirmed
                  </h3>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-200/80 text-emerald-900 font-mono text-xs font-bold">
                    {confirmedData.booking.bookingCode}
                  </span>
                </div>
                <p className="text-xs text-emerald-800 mt-1">
                  Booked at <strong>{confirmedData.booking.workshopName}</strong> • Assigned{' '}
                  <strong>{confirmedData.booking.bayAssigned}</strong>.
                </p>
              </div>
            </div>

            {confirmedData.loanerRental && (
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-start gap-3">
                <KeyRound className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-xs text-blue-900">
                  <div className="flex items-center gap-2 font-bold">
                    <span>Courtesy Loaner Reserved</span>
                    <span className="px-2 py-0.5 rounded bg-blue-200 font-mono">
                      {confirmedData.loanerRental.rentalCode}
                    </span>
                  </div>
                  <p className="mt-1">
                    {confirmedData.loanerRental.vehicleSnapshot?.year}{' '}
                    {confirmedData.loanerRental.vehicleSnapshot?.make}{' '}
                    {confirmedData.loanerRental.vehicleSnapshot?.model} ({confirmedData.loanerRental.pickupDate} →{' '}
                    {confirmedData.loanerRental.returnDate}) • Discounted Total:{' '}
                    <strong className="font-mono">
                      ${Number(confirmedData.loanerRental.totalPrice).toFixed(2)}
                    </strong>
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Appointment Time</span>
                <span className="text-slate-900 font-semibold">
                  {confirmedData.booking.scheduledDate} at {confirmedData.booking.timeSlot}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Service Bay</span>
                <span className="text-slate-900 font-semibold">
                  {confirmedData.booking.bayAssigned} ({confirmedData.booking.status})
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Vehicle</span>
                <span className="text-slate-900 font-semibold">
                  {confirmedData.booking.vehicleDetails?.year}{' '}
                  {confirmedData.booking.vehicleDetails?.make}{' '}
                  {confirmedData.booking.vehicleDetails?.model}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Repair Estimate</span>
                <span className="text-slate-900 font-mono font-bold text-sm">
                  ${Number(confirmedData.booking.totalPrice).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors"
              >
                Done &amp; View My Appointments
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleConfirmBooking}
            className="p-5 sm:p-6 space-y-5 max-h-[78vh] overflow-y-auto"
          >
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Hub Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Select Service Hub
              </label>
              <select
                value={selectedWorkshopId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedWorkshopId(nextId);
                  setLoanerVehicleId('');
                  const nextW = workshops.find((w) => String(w._id) === String(nextId));
                  if (nextW?.catalog?.length > 0) {
                    setSelectedItemIds([String(nextW.catalog[0]._id)]);
                  } else {
                    setSelectedItemIds([]);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600"
              >
                {workshops.map((w) => (
                  <option key={w._id} value={w._id}>
                    {w.workshopName} — {w.address}, {w.city}
                  </option>
                ))}
              </select>
              {activeWorkshop && (
                <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>
                    {activeWorkshop.address}, {activeWorkshop.city} • {activeWorkshop.openHours} •{' '}
                    {activeWorkshop.bayCount} Certified Lift Bays
                  </span>
                </p>
              )}
            </div>

            {/* Services & Parts */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Services &amp; OEM Replacement Parts
                </label>
                <span className="text-[11px] font-medium text-blue-600">
                  {selectedItemIds.length} selected
                </span>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {workshopCatalog.map((item) => {
                  const checked = selectedItemIds.includes(String(item._id));
                  return (
                    <div
                      key={item._id}
                      onClick={() => toggleItemSelection(item._id)}
                      className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                        checked
                          ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold truncate">
                              {item.name}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 inline-flex items-center gap-1 shrink-0">
                              {item.category === 'part' ? (
                                <>
                                  <Package className="w-2.5 h-2.5" /> Part
                                </>
                              ) : (
                                <>
                                  <Wrench className="w-2.5 h-2.5" /> Service
                                </>
                              )}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {item.sku} •{' '}
                            {item.category === 'service'
                              ? `${item.estimatedDuration} mins`
                              : `${item.stockQuantity} in stock`}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono font-bold text-xs text-slate-900 shrink-0">
                        ${Number(item.price).toFixed(2)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Date & Bay-Aware Time Slots */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Appointment Date
                </label>
                <input
                  type="date"
                  value={scheduledDate}
                  min={getDateOffsetStr(0)}
                  onChange={(e) => {
                    setScheduledDate(e.target.value);
                    if (loanerReturnDate < e.target.value) {
                      setLoanerReturnDate(e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 font-mono focus:outline-none focus:border-blue-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Available Bay Slots
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(availability.slots || []).map((slotObj) => {
                    const isSelected = timeSlot === slotObj.timeSlot;
                    return (
                      <button
                        key={slotObj.timeSlot}
                        type="button"
                        disabled={!slotObj.available}
                        onClick={() => setTimeSlot(slotObj.timeSlot)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-mono border transition-colors flex items-center justify-center gap-1 ${
                          !slotObj.available
                            ? 'bg-slate-50 border-slate-200 text-slate-300 line-through cursor-not-allowed'
                            : isSelected
                            ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-blue-400'
                        }`}
                      >
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{slotObj.timeSlot}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Courtesy Loaner Rental Add-On */}
            {availableLoaners.length > 0 && (
              <div className="p-4 rounded-xl bg-gradient-to-r from-blue-50/80 to-indigo-50/70 border border-blue-200/80 space-y-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={needsLoanerCar}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setNeedsLoanerCar(next);
                      if (next && !loanerVehicleId && availableLoaners[0]) {
                        setLoanerVehicleId(String(availableLoaners[0]._id));
                      }
                    }}
                    className="mt-0.5 w-4 h-4 rounded border-blue-300 text-blue-600"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                      <span>Add a Courtesy Loaner Rental Car ($20/day Repair Discount!)</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Stay mobile while your car is on the lift. Pick up your loaner right at{' '}
                      {activeWorkshop?.workshopName}.
                    </p>
                  </div>
                </label>

                {needsLoanerCar && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {availableLoaners.map((v) => {
                        const chosen = String(v._id) === String(loanerVehicleId);
                        const discounted = Math.max(0, Number(v.dailyRate) - 20);
                        return (
                          <button
                            key={v._id}
                            type="button"
                            onClick={() => setLoanerVehicleId(String(v._id))}
                            className={`p-2 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                              chosen
                                ? 'bg-white border-blue-600 ring-2 ring-blue-600/20'
                                : 'bg-white/70 border-slate-200 hover:bg-white'
                            }`}
                          >
                            <img
                              src={v.image}
                              alt={`${v.make} ${v.model}`}
                              className="w-14 h-10 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {v.year} {v.make} {v.model}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                                <span className="line-through text-slate-400">
                                  ${v.dailyRate}
                                </span>
                                <span className="font-mono font-bold text-blue-700">
                                  ${discounted}/day
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <label className="text-slate-600 font-medium shrink-0">
                        Loaner Return Date:
                      </label>
                      <input
                        type="date"
                        min={scheduledDate}
                        value={loanerReturnDate}
                        onChange={(e) => setLoanerReturnDate(e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-mono text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Vehicle Information (with 1-click My Garage selector!) */}
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Car className="w-4 h-4 text-blue-600" />
                  <span>Your Vehicle Details</span>
                </div>
                {savedVehicles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {savedVehicles.map((sv) => (
                      <button
                        key={sv._id || sv.licensePlate}
                        type="button"
                        onClick={() => {
                          setVehicleMake(sv.make);
                          setVehicleModel(sv.model);
                          setVehicleYear(sv.year);
                          setLicensePlate(sv.licensePlate);
                          setOdometer(sv.mileage ? String(sv.mileage) : '');
                        }}
                        className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-[11px] font-medium text-slate-700 border border-slate-200"
                      >
                        Use {sv.year} {sv.make} {sv.model}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <input
                  type="text"
                  value={vehicleMake}
                  onChange={(e) => setVehicleMake(e.target.value)}
                  placeholder="Make *"
                  required
                  className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="Model *"
                  required
                  className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                />
                <input
                  type="number"
                  value={vehicleYear}
                  onChange={(e) => setVehicleYear(e.target.value)}
                  placeholder="Year *"
                  required
                  className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 font-mono"
                />
                <input
                  type="text"
                  value={licensePlate}
                  onChange={(e) => setLicensePlate(e.target.value)}
                  placeholder="Plate"
                  className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 font-mono uppercase"
                />
                <input
                  type="number"
                  value={odometer}
                  onChange={(e) => setOdometer(e.target.value)}
                  placeholder="Miles"
                  className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 font-mono col-span-2 sm:col-span-1"
                />
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe symptoms, warning lights, or special requests for technician..."
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
              />
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[11px] text-slate-500 block">
                  Estimated Total {loanerTotal > 0 ? '(Repair + Loaner)' : '(Repair)'}
                </span>
                <span className="text-xl font-bold font-mono text-slate-900">
                  ${(repairTotal + loanerTotal).toFixed(2)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-xs shadow-sm shadow-blue-600/20 transition-colors"
                >
                  {submitting ? 'Confirming...' : 'Confirm Repair Appointment'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
