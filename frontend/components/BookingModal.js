import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  Car,
  Wrench,
  Package,
  CheckCircle2,
  MapPin,
  AlertCircle,
  Check,
} from 'lucide-react';
import { apiRequest } from './apiClient';

const getTodayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function BookingModal({
  isOpen,
  onClose,
  workshops = [],
  initialWorkshopId,
  initialServiceItem,
  currentUser,
  onBookingConfirmed,
}) {
  const [selectedWorkshopId, setSelectedWorkshopId] = useState('');
  const [selectedItemIds, setSelectedItemIds] = useState([]);
  const [scheduledDate, setScheduledDate] = useState(getTodayStr());
  const [timeSlot, setTimeSlot] = useState('09:00 AM');
  const [availability, setAvailability] = useState({
    slots: [],
    loading: false,
  });

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [vehicleMake, setVehicleMake] = useState('Honda');
  const [vehicleModel, setVehicleModel] = useState('Civic Touring');
  const [vehicleYear, setVehicleYear] = useState(2023);
  const [licensePlate, setLicensePlate] = useState('NY-KXZ-4821');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedReceipt, setConfirmedReceipt] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmedReceipt(null);
    setErrorMsg('');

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
      if (currentUser.vehicleInfo?.make) {
        setVehicleMake(currentUser.vehicleInfo.make);
        setVehicleModel(currentUser.vehicleInfo.model || '');
        setVehicleYear(currentUser.vehicleInfo.year || 2023);
        setLicensePlate(currentUser.vehicleInfo.licensePlate || '');
      }
    }
  }, [isOpen, initialWorkshopId, initialServiceItem, currentUser, workshops]);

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
        if (firstOpen) {
          setTimeSlot(firstOpen.timeSlot);
        }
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
          ].map((s) => ({ timeSlot: s, available: true })),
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

  const toggleItemSelection = (itemId) => {
    const strId = String(itemId);
    setSelectedItemIds((prev) =>
      prev.includes(strId)
        ? prev.filter((id) => id !== strId)
        : [...prev, strId]
    );
  };

  const selectedItems = workshopCatalog.filter((item) =>
    selectedItemIds.includes(String(item._id))
  );
  const totalAmount = selectedItems.reduce(
    (sum, item) => sum + Number(item.price || 0),
    0
  );

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (selectedItemIds.length === 0) {
      setErrorMsg('Please select at least one service or replacement part.');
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
            notes,
          },
        }),
      });

      setConfirmedReceipt(response.booking);
      if (onBookingConfirmed) {
        onBookingConfirmed(response.booking);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to confirm booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 backdrop-blur-[2px] p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white border border-zinc-200 rounded-xl shadow-floating overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              Schedule Service Appointment
            </h2>
            <p className="text-xs text-zinc-500">
              Select services, choose a time slot, and confirm your vehicle details
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Confirmed Receipt */}
        {confirmedReceipt ? (
          <div className="p-6 space-y-5">
            <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-zinc-800 shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-zinc-900">
                    Appointment Confirmed
                  </h3>
                  <span className="px-2 py-0.5 rounded bg-zinc-200/80 text-zinc-800 font-mono text-xs font-medium">
                    {confirmedReceipt.bookingCode}
                  </span>
                </div>
                <p className="text-xs text-zinc-600 mt-1">
                  Scheduled with{' '}
                  <strong className="text-zinc-900">
                    {confirmedReceipt.workshopName}
                  </strong>{' '}
                  in {confirmedReceipt.bayAssigned}.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-white p-4 rounded-lg border border-zinc-200 text-xs">
              <div>
                <span className="text-zinc-400 block mb-0.5">Date &amp; Time</span>
                <span className="text-zinc-800 font-medium">
                  {confirmedReceipt.scheduledDate} at {confirmedReceipt.timeSlot}
                </span>
              </div>
              <div>
                <span className="text-zinc-400 block mb-0.5">Service Bay</span>
                <span className="text-zinc-800 font-medium">
                  {confirmedReceipt.bayAssigned} ({confirmedReceipt.status})
                </span>
              </div>
              <div>
                <span className="text-zinc-400 block mb-0.5">Vehicle</span>
                <span className="text-zinc-800 font-medium">
                  {confirmedReceipt.vehicleDetails?.year}{' '}
                  {confirmedReceipt.vehicleDetails?.make}{' '}
                  {confirmedReceipt.vehicleDetails?.model}
                </span>
              </div>
              <div>
                <span className="text-zinc-400 block mb-0.5">Total Amount</span>
                <span className="text-zinc-900 font-mono font-semibold text-sm">
                  ${Number(confirmedReceipt.totalPrice).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleConfirmBooking}
            className="p-6 space-y-5 max-h-[80vh] overflow-y-auto"
          >
            {errorMsg && (
              <div className="p-3 rounded-md bg-zinc-50 border border-zinc-300 text-zinc-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Workshop Selection */}
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Workshop
              </label>
              <select
                value={selectedWorkshopId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedWorkshopId(nextId);
                  const nextW = workshops.find(
                    (w) => String(w._id) === String(nextId)
                  );
                  if (nextW?.catalog?.length > 0) {
                    setSelectedItemIds([String(nextW.catalog[0]._id)]);
                  } else {
                    setSelectedItemIds([]);
                  }
                }}
                className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 focus:outline-none focus:border-zinc-800"
              >
                {workshops.map((w) => (
                  <option key={w._id} value={w._id}>
                    {w.workshopName} — {w.address}, {w.city}
                  </option>
                ))}
              </select>
              {activeWorkshop && (
                <p className="text-[11px] text-zinc-500 mt-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-zinc-400" />
                  <span>
                    {activeWorkshop.address}, {activeWorkshop.city} •{' '}
                    {activeWorkshop.openHours}
                  </span>
                </p>
              )}
            </div>

            {/* Services & Parts */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-zinc-700">
                  Services &amp; Replacement Parts
                </label>
                <span className="text-[11px] text-zinc-500">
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
                      className={`p-2.5 rounded-md border cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                        checked
                          ? 'bg-zinc-50 border-zinc-800 text-zinc-900'
                          : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-zinc-900 border-zinc-900 text-white'
                              : 'border-zinc-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium truncate">
                              {item.name}
                            </span>
                            <span className="text-[10px] text-zinc-500 inline-flex items-center gap-1">
                              {item.category === 'part' ? (
                                <>
                                  <Package className="w-3 h-3" /> Part
                                </>
                              ) : (
                                <>
                                  <Wrench className="w-3 h-3" /> Service
                                </>
                              )}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400">
                            {item.sku} •{' '}
                            {item.category === 'service'
                              ? `${item.estimatedDuration} mins`
                              : `${item.stockQuantity} in stock`}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-xs text-zinc-900 shrink-0">
                        ${Number(item.price).toFixed(2)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Date & Time Slot */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Date
                </label>
                <input
                  type="date"
                  value={scheduledDate}
                  min={getTodayStr()}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 font-mono focus:outline-none focus:border-zinc-800"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Available Time Slots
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
                        className={`px-2 py-1.5 rounded text-xs font-mono border transition-colors flex items-center justify-center gap-1 ${
                          !slotObj.available
                            ? 'bg-zinc-50 border-zinc-200 text-zinc-300 line-through cursor-not-allowed'
                            : isSelected
                            ? 'bg-zinc-900 text-white border-zinc-900 font-medium'
                            : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-400'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        <span>{slotObj.timeSlot}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Vehicle Information */}
            <div className="pt-3 border-t border-zinc-200 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                <Car className="w-3.5 h-3.5 text-zinc-500" />
                <span>Vehicle &amp; Contact Information</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={vehicleMake}
                  onChange={(e) => setVehicleMake(e.target.value)}
                  placeholder="Make"
                  required
                  className="px-3 py-1.5 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                />
                <input
                  type="text"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="Model"
                  required
                  className="px-3 py-1.5 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                />
                <input
                  type="number"
                  value={vehicleYear}
                  onChange={(e) => setVehicleYear(e.target.value)}
                  placeholder="Year"
                  required
                  className="px-3 py-1.5 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 font-mono"
                />
                <input
                  type="text"
                  value={licensePlate}
                  onChange={(e) => setLicensePlate(e.target.value)}
                  placeholder="Plate"
                  className="px-3 py-1.5 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 font-mono uppercase"
                />
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes for mechanic (optional)"
                className="w-full px-3 py-1.5 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
              />
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-zinc-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-zinc-500 block">
                  Estimated Total
                </span>
                <span className="text-lg font-semibold font-mono text-zinc-900">
                  ${totalAmount.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-md bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-600 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs transition-colors"
                >
                  {submitting ? 'Confirming...' : 'Confirm Booking'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
