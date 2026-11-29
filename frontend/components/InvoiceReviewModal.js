import React, { useState } from 'react';
import {
  X,
  Printer,
  Star,
  CheckCircle2,
  Wrench,
  Car,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from './apiClient';
import BrandLogo from './BrandLogo';

export function InvoiceModal({ isOpen, onClose, type = 'repair', record }) {
  if (!isOpen || !record) return null;

  const isRental = type === 'rental';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-floating overflow-hidden my-6">
        <div className="px-6 py-4 bg-obsidian-950 text-white flex items-center justify-between no-print">
          <div className="flex items-center gap-2.5">
            <BrandLogo variant="mark" size="xs" />
            <span className="text-sm font-display font-bold">
              {isRental ? 'Vehicle Rental Agreement & Receipt' : 'Certified Repair Work Order Invoice'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="printable-invoice" className="p-6 sm:p-8 space-y-6 text-xs text-slate-800">
          {/* Top Brand & Code */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="space-y-2">
              <BrandLogo
                variant="full"
                theme="light"
                size="sm"
                subtitle="Certified Mobility & Repair Network"
              />
              <div className="text-base font-display font-bold text-slate-900">
                {record.workshopName || 'AutoMechanix Mobility & Repair Hub'}
              </div>
            </div>
            <div className="text-left sm:text-right">
              <div className="font-mono text-base font-bold text-slate-900">
                {isRental ? record.rentalCode : record.bookingCode}
              </div>
              <span className="inline-block mt-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold uppercase text-[10px]">
                Status: {String(record.status || '').replace('_', ' ')} • Payment:{' '}
                {String(record.paymentStatus || 'paid').replace('_', ' ')}
              </span>
            </div>
          </div>

          {/* Parties & Vehicle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Customer Details
              </div>
              <div className="font-bold text-slate-900 text-sm">{record.customerName}</div>
              <div className="text-slate-600">{record.customerEmail}</div>
              {record.customerPhone && <div className="text-slate-600">{record.customerPhone}</div>}
              {isRental && record.driverLicenseNumber && (
                <div className="font-mono text-slate-700">
                  DL#: {record.driverLicenseNumber}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Vehicle &amp; Schedule
              </div>
              {isRental ? (
                <>
                  <div className="font-bold text-slate-900 text-sm">
                    {record.vehicleSnapshot?.year} {record.vehicleSnapshot?.make}{' '}
                    {record.vehicleSnapshot?.model}
                  </div>
                  <div className="font-mono text-slate-600">
                    Plate: {record.vehicleSnapshot?.licensePlate} • {record.vehicleSnapshot?.category}
                  </div>
                  <div className="text-slate-600">
                    Pickup: {record.pickupDate} ({record.pickupTime})
                  </div>
                  <div className="text-slate-600">
                    Return: {record.returnDate} ({record.returnTime}) • {record.days} Days
                  </div>
                </>
              ) : (
                <>
                  <div className="font-bold text-slate-900 text-sm">
                    {record.vehicleDetails?.year} {record.vehicleDetails?.make}{' '}
                    {record.vehicleDetails?.model}
                  </div>
                  <div className="font-mono text-slate-600">
                    Plate: {record.vehicleDetails?.licensePlate || 'N/A'}
                    {record.vehicleDetails?.odometer
                      ? ` • ${Number(record.vehicleDetails.odometer).toLocaleString()} mi`
                      : ''}
                  </div>
                  <div className="text-slate-600">
                    Date: {record.scheduledDate} at {record.timeSlot}
                  </div>
                  <div className="text-slate-600">
                    Bay: {record.bayAssigned} • Tech: {record.assignedTechnician || 'Master Tech'}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Line Items */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-100 text-[11px] text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Description</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {isRental ? (
                  <>
                    <tr>
                      <td className="px-4 py-2.5">
                        Vehicle Base Rental ({record.days} days @ ${record.vehicleSnapshot?.dailyRate}/day)
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">
                        ${Number(record.subtotal || 0).toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 capitalize">
                        Protection Coverage ({record.insurancePlan} Plan)
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">
                        ${Number(record.insuranceCost || 0).toFixed(2)}
                      </td>
                    </tr>
                    {(record.addOns || []).map((a, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2.5">
                          Add-On: {a.name} (${a.pricePerDay}/day)
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold">
                          ${Number(a.total || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                    {Number(record.discountAmount) > 0 && (
                      <tr className="text-emerald-700">
                        <td className="px-4 py-2.5">Repair-Customer Courtesy Discount</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold">
                          -${Number(record.discountAmount).toFixed(2)}
                        </td>
                      </tr>
                    )}
                    {Number(record.damageFee) > 0 && (
                      <tr className="text-rose-700">
                        <td className="px-4 py-2.5">Return Inspection Damage Assessment Fee</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold">
                          +${Number(record.damageFee).toFixed(2)}
                        </td>
                      </tr>
                    )}
                  </>
                ) : (
                  (record.items || []).map((it, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2.5">
                        <span className="font-semibold text-slate-900">{it.name}</span>
                        <span className="ml-2 font-mono text-[10px] text-slate-400">
                          {it.sku}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">
                        ${Number(it.price || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-sm">
                <tr>
                  <td className="px-4 py-3 text-slate-900">Grand Total</td>
                  <td className="px-4 py-3 text-right font-mono text-blue-700">
                    $
                    {(
                      Number(record.totalPrice || 0) +
                      (isRental ? Number(record.damageFee || 0) : 0)
                    ).toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Inspection Notes */}
          {!isRental && record.diagnosticChecklist?.length > 0 && (
            <div className="space-y-2">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Digital Multi-Point Inspection Summary</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {record.diagnosticChecklist.map((c, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg border border-slate-200 flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-800">{c.area}</div>
                      <div className="text-[11px] text-slate-500">{c.notes}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                        c.status === 'pass'
                          ? 'bg-emerald-100 text-emerald-700'
                          : c.status === 'attention'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isRental &&
            (record.pickupInspection?.odometer || record.returnInspection?.odometer) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                {record.pickupInspection?.odometer && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="font-bold text-slate-800 mb-1">Pickup Inspection</div>
                    <div>Odometer: {Number(record.pickupInspection.odometer).toLocaleString()} mi</div>
                    <div>Fuel/Charge: {record.pickupInspection.fuelLevel}%</div>
                    <div>Condition: {record.pickupInspection.exteriorCondition}</div>
                  </div>
                )}
                {record.returnInspection?.odometer && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="font-bold text-slate-800 mb-1">Return Inspection</div>
                    <div>Odometer: {Number(record.returnInspection.odometer).toLocaleString()} mi</div>
                    <div>Fuel/Charge: {record.returnInspection.fuelLevel}%</div>
                    <div>Condition: {record.returnInspection.exteriorCondition}</div>
                  </div>
                )}
              </div>
            )}

          {record.mechanicNotes && (
            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-slate-700">
              <strong className="text-slate-900">Technician Notes:</strong> {record.mechanicNotes}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ReviewModal({
  isOpen,
  onClose,
  target,
  currentUser,
  onReviewSubmitted,
}) {
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !target) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          customerId: currentUser?._id,
          customerName: currentUser?.name,
          targetType: target.targetType,
          targetId: target.targetId,
          workshopId: target.workshopId,
          bookingId: target.bookingId || '',
          rentalId: target.rentalId || '',
          rating,
          title,
          comment,
        }),
      });
      setTitle('');
      setComment('');
      setRating(5);
      if (onReviewSubmitted) onReviewSubmitted();
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-floating overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Leave a Verified Review</h3>
            <p className="text-xs text-slate-500">{target.label}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Overall Rating
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 focus:outline-none transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-7 h-7 ${
                      star <= rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 text-xs font-bold text-slate-700">{rating} / 5</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Headline
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Fast turnaround and spotless rental car"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Your Experience
            </label>
            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share details about service quality, pricing transparency, or vehicle condition..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{submitting ? 'Publishing...' : 'Publish Review'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
