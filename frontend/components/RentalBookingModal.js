import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Calendar,
  Car,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Fuel,
  Users,
  Settings2,
  CreditCard,
  Check,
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

const INSURANCE_PLANS = [
  {
    id: 'basic',
    name: 'Basic Liability',
    pricePerDay: 0,
    desc: 'State minimum coverage • $1,500 deductible',
  },
  {
    id: 'standard',
    name: 'Standard Protection',
    pricePerDay: 15,
    desc: 'Collision + theft waiver • $250 deductible',
  },
  {
    id: 'premium',
    name: 'Zero-Deductible Shield',
    pricePerDay: 28,
    desc: 'Full coverage + glass/tire + zero deductible',
  },
];

const ADDONS = [
  { id: 'unlimited_miles', name: 'Unlimited Mileage', pricePerDay: 12 },
  { id: 'roadside', name: '24/7 Priority Roadside', pricePerDay: 9 },
  { id: 'gps', name: 'Turn-by-Turn GPS Unit', pricePerDay: 8 },
  { id: 'child_seat', name: 'ISOFIX Child Seat', pricePerDay: 10 },
  { id: 'ez_pass', name: 'E-ZPass Toll Transponder', pricePerDay: 6 },
];

export default function RentalBookingModal({
  isOpen,
  onClose,
  vehicle,
  currentUser,
  initialPickupDate,
  initialReturnDate,
  onRentalConfirmed,
}) {
  const [pickupDate, setPickupDate] = useState(getDateOffsetStr(0));
  const [returnDate, setReturnDate] = useState(getDateOffsetStr(2));
  const [pickupTime, setPickupTime] = useState('09:00 AM');
  const [returnTime, setReturnTime] = useState('05:00 PM');
  const [insurancePlan, setInsurancePlan] = useState('standard');
  const [selectedAddOns, setSelectedAddOns] = useState(['unlimited_miles']);
  const [driverLicenseNumber, setDriverLicenseNumber] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedRental, setConfirmedRental] = useState(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setConfirmedRental(null);
    setErrorMsg('');
    setPickupDate(initialPickupDate || getDateOffsetStr(0));
    setReturnDate(initialReturnDate || getDateOffsetStr(2));
    setInsurancePlan('standard');
    setSelectedAddOns(['unlimited_miles']);
    setCustomerNotes('');
    if (currentUser) {
      setDriverLicenseNumber(currentUser.driverLicense?.number || '');
      setCustomerPhone(currentUser.phone || '');
    }
  }, [isOpen, vehicle, currentUser, initialPickupDate, initialReturnDate]);

  if (!isOpen || !vehicle) return null;

  const days = Math.max(
    1,
    Math.round(
      (new Date(`${returnDate}T12:00:00`).getTime() -
        new Date(`${pickupDate}T12:00:00`).getTime()) /
        (1000 * 60 * 60 * 24)
    ) || 1
  );

  const fullWeeks = Math.floor(days / 7);
  const remDays = days % 7;
  const weeklyRate = Number(vehicle.weeklyRate) || Number(vehicle.dailyRate) * 6;
  const baseSubtotal = fullWeeks * weeklyRate + remDays * Number(vehicle.dailyRate);
  const insDaily =
    INSURANCE_PLANS.find((p) => p.id === insurancePlan)?.pricePerDay ?? 15;
  const insuranceCost = insDaily * days;
  const addOnsCost = selectedAddOns.reduce((sum, id) => {
    const found = ADDONS.find((a) => a.id === id);
    return sum + (found ? found.pricePerDay * days : 0);
  }, 0);
  const grandTotal = baseSubtotal + insuranceCost + addOnsCost;

  const toggleAddOn = (id) => {
    setSelectedAddOns((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (returnDate < pickupDate) {
      setErrorMsg('Return date cannot be before pickup date.');
      return;
    }
    if (!driverLicenseNumber.trim()) {
      setErrorMsg('Please provide your Driver License number for rental verification.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/rentals', {
        method: 'POST',
        body: JSON.stringify({
          customerId: currentUser?._id,
          customerName: currentUser?.name,
          customerEmail: currentUser?.email,
          customerPhone,
          driverLicenseNumber: driverLicenseNumber.trim().toUpperCase(),
          vehicleId: vehicle._id,
          pickupDate,
          returnDate,
          pickupTime,
          returnTime,
          insurancePlan,
          addOnIds: selectedAddOns,
          customerNotes,
        }),
      });
      setConfirmedRental(res.rental);
      if (onRentalConfirmed) onRentalConfirmed(res.rental);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to complete rental reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-floating overflow-hidden my-6">
        {/* Visual Header */}
        <div className="relative h-44 bg-slate-900 overflow-hidden">
          <img
            src={vehicle.image || '/images/car-sedan.jpg'}
            alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
          <div className="absolute top-3.5 left-4 z-10">
            <BrandLogo variant="compact" theme="dark" size="sm" showBadge={false} />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 p-2 rounded-xl bg-obsidian-950/65 hover:bg-obsidian-950 text-white backdrop-blur transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3 text-white">
            <div>
              <span className="px-2 py-0.5 rounded-md bg-blue-600 text-[10px] font-bold uppercase tracking-wider">
                {vehicle.category}
              </span>
              <h2 className="text-lg sm:text-xl font-bold mt-1">
                {vehicle.year} {vehicle.make} {vehicle.model}
              </h2>
              <p className="text-xs text-slate-300 flex items-center gap-2 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-blue-400" />
                <span>{vehicle.workshopInfo?.workshopName}</span>
                <span>•</span>
                <span className="font-mono">{vehicle.licensePlate}</span>
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xl font-bold font-mono">${vehicle.dailyRate}</div>
              <div className="text-[11px] text-slate-300">per day</div>
            </div>
          </div>
        </div>

        {confirmedRental ? (
          <div className="p-6 space-y-5">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-emerald-950">
                    Vehicle Reservation Confirmed!
                  </h3>
                  <span className="px-2 py-0.5 rounded bg-emerald-200 text-emerald-950 font-mono text-xs font-bold">
                    {confirmedRental.rentalCode}
                  </span>
                </div>
                <p className="text-xs text-emerald-800 mt-1">
                  Your {vehicle.year} {vehicle.make} {vehicle.model} is reserved at{' '}
                  <strong>{confirmedRental.workshopName}</strong>. Bring your driver&apos;s license
                  at pickup for a quick walkaround inspection.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <span className="text-slate-400 block">Pickup</span>
                <strong className="text-slate-900">
                  {confirmedRental.pickupDate} • {confirmedRental.pickupTime}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Return</span>
                <strong className="text-slate-900">
                  {confirmedRental.returnDate} • {confirmedRental.returnTime}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Duration</span>
                <strong className="text-slate-900">{confirmedRental.days} Days</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Total Paid</span>
                <strong className="text-slate-900 font-mono text-sm">
                  ${Number(confirmedRental.totalPrice).toFixed(2)}
                </strong>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs"
              >
                Done &amp; View My Rentals
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="p-5 sm:p-6 space-y-5 max-h-[65vh] overflow-y-auto"
          >
            {/* Quick Spec Strip */}
            <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
              <div className="flex items-center justify-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-600" />
                <span>{vehicle.seats} Seats</span>
              </div>
              <div className="flex items-center justify-center gap-1.5">
                <Settings2 className="w-3.5 h-3.5 text-blue-600" />
                <span>{vehicle.transmission}</span>
              </div>
              <div className="flex items-center justify-center gap-1.5">
                <Fuel className="w-3.5 h-3.5 text-blue-600" />
                <span>{vehicle.fuelType}</span>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Rental Dates & Times */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pickup Date
                </label>
                <input
                  type="date"
                  required
                  min={getDateOffsetStr(0)}
                  value={pickupDate}
                  onChange={(e) => {
                    setPickupDate(e.target.value);
                    if (returnDate < e.target.value) setReturnDate(e.target.value);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pickup Time
                </label>
                <select
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  {['08:00 AM', '09:00 AM', '10:30 AM', '12:00 PM', '02:00 PM', '04:00 PM'].map(
                    (t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Return Date
                </label>
                <input
                  type="date"
                  required
                  min={pickupDate}
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Return Time
                </label>
                <select
                  value={returnTime}
                  onChange={(e) => setReturnTime(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  {['10:00 AM', '12:00 PM', '02:00 PM', '04:00 PM', '05:00 PM', '06:30 PM'].map(
                    (t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            {/* Insurance Tier */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>Protection &amp; Coverage Plan</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {INSURANCE_PLANS.map((plan) => {
                  const selected = insurancePlan === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setInsurancePlan(plan.id)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selected
                          ? 'bg-blue-50/70 border-blue-600 ring-1 ring-blue-600'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">
                          {plan.name}
                        </span>
                        <span className="font-mono text-xs font-bold text-blue-700">
                          {plan.pricePerDay === 0 ? 'Free' : `+$${plan.pricePerDay}/d`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                        {plan.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Add-ons */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Optional Trip Add-Ons
              </label>
              <div className="flex flex-wrap gap-2">
                {ADDONS.map((addon) => {
                  const active = selectedAddOns.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddOn(addon.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        active
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 text-blue-400" />}
                      <span>{addon.name}</span>
                      <span className="font-mono opacity-80">+${addon.pricePerDay}/d</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Driver Verification */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Driver License Number *
                </label>
                <div className="relative">
                  <CreditCard className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={driverLicenseNumber}
                    onChange={(e) => setDriverLicenseNumber(e.target.value)}
                    placeholder="NY-849-201-773"
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs font-mono uppercase"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Phone
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+1 (917) 555-0420"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            </div>

            <input
              type="text"
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="Special requests (e.g., full EV charge, child seat installation, late pickup)..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />

            {/* Price Summary */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>
                  Rental Rate ({days} {days === 1 ? 'day' : 'days'}
                  {fullWeeks > 0 ? ' • Weekly discount applied' : ''})
                </span>
                <span className="font-mono font-medium">${baseSubtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Protection Plan ({insurancePlan})</span>
                <span className="font-mono font-medium">${insuranceCost.toFixed(2)}</span>
              </div>
              {addOnsCost > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Selected Add-Ons ({selectedAddOns.length})</span>
                  <span className="font-mono font-medium">${addOnsCost.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500 text-[11px]">
                <span>Refundable Security Deposit (held at pickup)</span>
                <span className="font-mono">${Number(vehicle.securityDeposit || 250).toFixed(2)}</span>
              </div>
              <div className="pt-2 mt-1 border-t border-slate-200 flex justify-between items-center text-sm font-bold text-slate-900">
                <span>Total Rental Price</span>
                <span className="font-mono text-lg text-blue-700">
                  ${grandTotal.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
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
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-xs shadow-sm shadow-blue-600/20"
              >
                {submitting ? 'Reserving Vehicle...' : `Confirm Reservation • $${grandTotal.toFixed(2)}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
