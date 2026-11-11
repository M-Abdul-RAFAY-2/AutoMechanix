import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  Wrench,
  Package,
  MapPin,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  Clock,
  Users,
  DollarSign,
  Car,
  Phone,
  Mail,
  Save,
  X,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from './apiClient';
import LocalityMap from './LocalityMap';

const getDateOffsetStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function OwnerPortal({
  activeWorkshop,
  workshops = [],
  activeTab = 'bookings',
  onCatalogOrProfileChanged,
}) {
  const [selectedDate, setSelectedDate] = useState(getDateOffsetStr(0));
  const [statusFilter, setStatusFilter] = useState('all');

  const [bookingsData, setBookingsData] = useState({
    bookings: [],
    summary: {
      totalBookings: 0,
      scheduledOnSelectedDate: 0,
      pendingCount: 0,
      confirmedCount: 0,
      inProgressCount: 0,
      completedCount: 0,
      totalRevenue: 0,
    },
    dailyScheduleCounts: {},
  });
  const [loadingBookings, setLoadingBookings] = useState(false);

  const [catalogItems, setCatalogItems] = useState([]);
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState('all');
  const [editingItem, setEditingItem] = useState(null);
  const [isItemFormOpen, setIsItemFormOpen] = useState(false);
  const [itemForm, setItemForm] = useState({
    name: '',
    category: 'service',
    subCategory: 'Maintenance',
    sku: '',
    price: '',
    estimatedDuration: 45,
    stockQuantity: 25,
    warrantyMonths: 12,
    description: '',
  });

  const [profileForm, setProfileForm] = useState({
    workshopName: '',
    ownerName: '',
    phone: '',
    specialty: '',
    address: '',
    city: '',
    openHours: '',
    bayCount: 4,
    description: '',
    latitude: 40.7589,
    longitude: -73.9934,
  });

  const [toastMsg, setToastMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const workshopId = activeWorkshop?._id;

  const fetchWorkshopBookings = useCallback(async () => {
    if (!workshopId) return;
    setLoadingBookings(true);
    try {
      const res = await apiRequest(
        `/bookings?workshopId=${workshopId}&date=${selectedDate}&status=${statusFilter}`
      );
      setBookingsData({
        bookings: res.bookings || [],
        summary: res.summary || {},
        dailyScheduleCounts: res.dailyScheduleCounts || {},
      });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingBookings(false);
    }
  }, [workshopId, selectedDate, statusFilter]);

  const fetchWorkshopInventory = useCallback(async () => {
    if (!workshopId) return;
    try {
      const res = await apiRequest(`/services?workshopId=${workshopId}`);
      setCatalogItems(res.items || []);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }, [workshopId]);

  useEffect(() => {
    fetchWorkshopBookings();
    fetchWorkshopInventory();
  }, [fetchWorkshopBookings, fetchWorkshopInventory]);

  useEffect(() => {
    if (!activeWorkshop) return;
    setProfileForm({
      workshopName: activeWorkshop.workshopName || '',
      ownerName: activeWorkshop.ownerName || '',
      phone: activeWorkshop.phone || '',
      specialty: activeWorkshop.specialty || 'General Repair & Diagnostics',
      address: activeWorkshop.address || '',
      city: activeWorkshop.city || 'New York, NY',
      openHours: activeWorkshop.openHours || '08:00 AM - 06:00 PM',
      bayCount: activeWorkshop.bayCount || 4,
      description: activeWorkshop.description || '',
      latitude: activeWorkshop.latitude ?? 40.7589,
      longitude: activeWorkshop.longitude ?? -73.9934,
    });
  }, [activeWorkshop]);

  const handleUpdateBooking = async (bookingId, updates) => {
    try {
      const res = await apiRequest(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      showToast(res.message || 'Booking updated.');
      fetchWorkshopBookings();
      if (onCatalogOrProfileChanged) onCatalogOrProfileChanged();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const openCreateItemForm = (defaultCategory = 'service') => {
    setEditingItem(null);
    setItemForm({
      name: '',
      category: defaultCategory,
      subCategory:
        defaultCategory === 'part' ? 'Filters & Fluids' : 'Maintenance',
      sku: '',
      price: '',
      estimatedDuration: defaultCategory === 'part' ? 0 : 45,
      stockQuantity: defaultCategory === 'part' ? 25 : 99,
      warrantyMonths: 12,
      description: '',
    });
    setIsItemFormOpen(true);
  };

  const openEditItemForm = (item) => {
    setEditingItem(item);
    setItemForm({
      name: item.name || '',
      category: item.category || 'service',
      subCategory: item.subCategory || 'Maintenance',
      sku: item.sku || '',
      price: item.price ?? '',
      estimatedDuration: item.estimatedDuration ?? 45,
      stockQuantity: item.stockQuantity ?? 25,
      warrantyMonths: item.warrantyMonths ?? 12,
      description: item.description || '',
    });
    setIsItemFormOpen(true);
  };

  const handleSaveCatalogItem = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      if (editingItem) {
        await apiRequest(`/services/${editingItem._id}`, {
          method: 'PUT',
          body: JSON.stringify({
            ...itemForm,
            price: Number(itemForm.price),
            estimatedDuration: Number(itemForm.estimatedDuration),
            stockQuantity: Number(itemForm.stockQuantity),
            warrantyMonths: Number(itemForm.warrantyMonths),
          }),
        });
        showToast(`Updated "${itemForm.name}"`);
      } else {
        await apiRequest('/services', {
          method: 'POST',
          body: JSON.stringify({
            ...itemForm,
            workshop: workshopId,
            price: Number(itemForm.price),
            estimatedDuration: Number(itemForm.estimatedDuration),
            stockQuantity: Number(itemForm.stockQuantity),
            warrantyMonths: Number(itemForm.warrantyMonths),
          }),
        });
        showToast(`Added "${itemForm.name}" to catalog`);
      }
      setIsItemFormOpen(false);
      fetchWorkshopInventory();
      if (onCatalogOrProfileChanged) onCatalogOrProfileChanged();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteCatalogItem = async (item) => {
    try {
      await apiRequest(`/services/${item._id}`, {
        method: 'DELETE',
      });
      showToast(`Deleted "${item.name}"`);
      fetchWorkshopInventory();
      if (onCatalogOrProfileChanged) onCatalogOrProfileChanged();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await apiRequest(`/workshops/${workshopId}`, {
        method: 'PUT',
        body: JSON.stringify({
          workshopId,
          ...profileForm,
          bayCount: Number(profileForm.bayCount),
          latitude: Number(profileForm.latitude),
          longitude: Number(profileForm.longitude),
        }),
      });
      showToast(res.message || 'Workshop profile saved.');
      if (onCatalogOrProfileChanged) onCatalogOrProfileChanged();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const upcomingDays = Array.from({ length: 7 }, (_, idx) => {
    const dateStr = getDateOffsetStr(idx);
    const count = bookingsData.dailyScheduleCounts?.[dateStr] || 0;
    const dateObj = new Date(`${dateStr}T12:00:00`);
    const label =
      idx === 0
        ? 'Today'
        : idx === 1
        ? 'Tomorrow'
        : dateObj.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          });
    return { dateStr, label, count };
  });

  const filteredCatalog = catalogItems.filter((item) =>
    inventoryCategoryFilter === 'all'
      ? true
      : item.category === inventoryCategoryFilter
  );

  const tabMeta = {
    bookings: {
      title: 'Booking Dashboard',
      subtitle:
        'Monitor daily scheduled customer counts, bay assignments, and appointment statuses.',
    },
    inventory: {
      title: 'Inventory & Pricing Management',
      subtitle:
        'Create, update, and remove workshop services and replacement parts with displayable prices.',
    },
    profile: {
      title: 'Workshop Profile & Map Location',
      subtitle:
        'Configure your shop address, operating hours, and geographical coordinates for the customer map.',
    },
  }[activeTab] || {
    title: 'Workshop Management',
    subtitle: '',
  };

  return (
    <div className="space-y-6">
      {/* Contextual Page Header */}
      <div className="pb-5 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-medium text-zinc-500 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-zinc-400" />
            <span>
              {activeWorkshop?.workshopName} • {activeWorkshop?.address},{' '}
              {activeWorkshop?.city}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-zinc-900">
            {tabMeta.title}
          </h1>
          <p className="text-xs text-zinc-500">{tabMeta.subtitle}</p>
        </div>

        {activeTab === 'inventory' && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openCreateItemForm('service')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Service</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateItemForm('part')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-white hover:bg-zinc-50 text-zinc-800 border border-zinc-300 font-medium text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Part</span>
            </button>
          </div>
        )}
      </div>

      {/* Notifications */}
      {toastMsg && (
        <div className="p-3 rounded-md bg-zinc-50 border border-zinc-300 text-zinc-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-zinc-700 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button type="button" onClick={() => setToastMsg('')}>
            <X className="w-4 h-4 text-zinc-400" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-md bg-zinc-50 border border-zinc-300 text-zinc-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-zinc-700 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg('')}>
            <X className="w-4 h-4 text-zinc-400" />
          </button>
        </div>
      )}

      {/* TAB 1: BOOKING DASHBOARD */}
      {activeTab === 'bookings' && (
        <div className="space-y-6">
          {/* Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-white border border-zinc-200">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Scheduled Customers</span>
                <Users className="w-4 h-4 text-zinc-400" />
              </div>
              <div className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
                {selectedDate === 'all'
                  ? bookingsData.summary.totalBookings || 0
                  : bookingsData.dailyScheduleCounts?.[selectedDate] || 0}
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                {selectedDate === 'all'
                  ? 'All upcoming dates'
                  : `Date: ${selectedDate}`}
              </p>
            </div>

            <div className="p-4 rounded-lg bg-white border border-zinc-200">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Active Service Bays</span>
                <Wrench className="w-4 h-4 text-zinc-400" />
              </div>
              <div className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
                {bookingsData.summary.inProgressCount || 0}{' '}
                <span className="text-sm text-zinc-400 font-normal">
                  / {activeWorkshop?.bayCount || 4}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                {bookingsData.summary.confirmedCount || 0} confirmed in queue
              </p>
            </div>

            <div className="p-4 rounded-lg bg-white border border-zinc-200">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Pending Confirmation</span>
                <Clock className="w-4 h-4 text-zinc-400" />
              </div>
              <div className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
                {bookingsData.summary.pendingCount || 0}
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                {bookingsData.summary.completedCount || 0} completed
              </p>
            </div>

            <div className="p-4 rounded-lg bg-white border border-zinc-200">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Scheduled Revenue</span>
                <DollarSign className="w-4 h-4 text-zinc-400" />
              </div>
              <div className="text-2xl font-semibold font-mono text-zinc-900 mt-1 tabular-nums">
                ${Number(bookingsData.summary.totalRevenue || 0).toFixed(2)}
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                Services &amp; parts combined
              </p>
            </div>
          </div>

          {/* Daily Customer Schedule Strip */}
          <div className="p-4 rounded-lg bg-white border border-zinc-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">
                  Daily Customer Schedule
                </h2>
                <p className="text-xs text-zinc-500">
                  Select any date to inspect scheduled customers for that day
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={
                    selectedDate === 'all' ? getDateOffsetStr(0) : selectedDate
                  }
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-1.5 rounded-md bg-white border border-zinc-300 text-xs font-mono text-zinc-800"
                />
                <button
                  type="button"
                  onClick={() => setSelectedDate('all')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                    selectedDate === 'all'
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                  }`}
                >
                  All Upcoming ({bookingsData.summary.totalBookings || 0})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2">
              {upcomingDays.map((d) => {
                const isSelected = selectedDate === d.dateStr;
                return (
                  <button
                    key={d.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(d.dateStr)}
                    className={`p-3 rounded-md border text-left transition-colors ${
                      isSelected
                        ? 'bg-zinc-900 border-zinc-900 text-white'
                        : 'bg-zinc-50/70 border-zinc-200 text-zinc-700 hover:bg-zinc-100/80'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-medium ${
                        isSelected ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      {d.label}
                    </div>
                    <div
                      className={`text-xs font-mono mt-0.5 ${
                        isSelected ? 'text-zinc-200' : 'text-zinc-600'
                      }`}
                    >
                      {d.dateStr}
                    </div>
                    <div className="mt-2">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded ${
                          isSelected
                            ? 'bg-zinc-800 text-white'
                            : d.count > 0
                            ? 'bg-zinc-200/80 text-zinc-800'
                            : 'bg-zinc-100 text-zinc-400'
                        }`}
                      >
                        {d.count} {d.count === 1 ? 'Customer' : 'Customers'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bookings Table / Queue */}
          <div className="rounded-lg bg-white border border-zinc-200 overflow-hidden">
            <div className="p-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-zinc-900">
                  Customer Appointments
                </h3>
                <span className="px-2 py-0.5 rounded bg-zinc-100 text-xs font-mono text-zinc-600">
                  {bookingsData.bookings.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'confirmed', label: 'Confirmed' },
                  { id: 'in_progress', label: 'In Progress' },
                  { id: 'completed', label: 'Completed' },
                  { id: 'cancelled', label: 'Cancelled' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFilter(st.id)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      statusFilter === st.id
                        ? 'bg-zinc-900 text-white'
                        : 'bg-white text-zinc-500 hover:text-zinc-800 border border-zinc-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingBookings ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                Loading appointments...
              </div>
            ) : bookingsData.bookings.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <Calendar className="w-6 h-6 text-zinc-400 mx-auto" />
                <p className="text-sm font-medium text-zinc-700">
                  No appointments scheduled for this date
                </p>
                <p className="text-xs text-zinc-400">
                  Select another date above or click &ldquo;All Upcoming&rdquo;.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-200">
                {bookingsData.bookings.map((booking) => (
                  <div
                    key={booking._id}
                    className="p-4 hover:bg-zinc-50/60 transition-colors flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 font-mono text-xs font-medium text-zinc-800">
                          {booking.bookingCode}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 text-[11px] font-medium uppercase">
                          {booking.status.replace('_', ' ')}
                        </span>
                        <span className="text-xs font-mono text-zinc-600">
                          {booking.scheduledDate} • {booking.timeSlot}
                        </span>
                        <span className="text-xs font-mono text-zinc-500">
                          • {booking.bayAssigned || 'Bay 1'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600">
                        <span className="font-semibold text-sm text-zinc-900">
                          {booking.customerName}
                        </span>
                        <span className="flex items-center gap-1 text-zinc-500">
                          <Mail className="w-3.5 h-3.5 text-zinc-400" />
                          {booking.customerEmail}
                        </span>
                        {booking.customerPhone && (
                          <span className="flex items-center gap-1 text-zinc-500">
                            <Phone className="w-3.5 h-3.5 text-zinc-400" />
                            {booking.customerPhone}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600">
                        <span className="inline-flex items-center gap-1.5 text-zinc-700 font-medium">
                          <Car className="w-3.5 h-3.5 text-zinc-400" />
                          {booking.vehicleDetails?.year}{' '}
                          {booking.vehicleDetails?.make}{' '}
                          {booking.vehicleDetails?.model}
                          {booking.vehicleDetails?.licensePlate && (
                            <span className="font-mono text-zinc-500">
                              ({booking.vehicleDetails.licensePlate})
                            </span>
                          )}
                        </span>
                        {booking.vehicleDetails?.notes && (
                          <span className="text-zinc-400">
                            — {booking.vehicleDetails.notes}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {(booking.items || []).map((it, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-zinc-50 border border-zinc-200 text-xs text-zinc-700"
                          >
                            {it.category === 'part' ? (
                              <Package className="w-3 h-3 text-zinc-400" />
                            ) : (
                              <Wrench className="w-3 h-3 text-zinc-400" />
                            )}
                            <span>{it.name}</span>
                            <span className="font-mono text-zinc-900 font-medium">
                              ${Number(it.price).toFixed(2)}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row xl:flex-col items-start sm:items-center xl:items-end justify-between gap-2.5 pt-3 xl:pt-0 border-t xl:border-t-0 border-zinc-100">
                      <div className="text-left xl:text-right">
                        <span className="text-[11px] text-zinc-400 block">
                          Total
                        </span>
                        <span className="text-base font-semibold font-mono text-zinc-900">
                          ${Number(booking.totalPrice || 0).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={booking.bayAssigned || 'Bay 1'}
                          onChange={(e) =>
                            handleUpdateBooking(booking._id, {
                              bayAssigned: e.target.value,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-md bg-white border border-zinc-300 text-xs text-zinc-700"
                        >
                          {Array.from(
                            { length: activeWorkshop?.bayCount || 5 },
                            (_, i) => `Bay ${i + 1}`
                          ).map((bay) => (
                            <option key={bay} value={bay}>
                              {bay}
                            </option>
                          ))}
                        </select>

                        <select
                          value={booking.status}
                          onChange={(e) =>
                            handleUpdateBooking(booking._id, {
                              status: e.target.value,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-md bg-zinc-900 text-white text-xs font-medium focus:outline-none"
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: INVENTORY & PRICING MANAGEMENT */}
      {activeTab === 'inventory' && (
        <div className="space-y-5">
          <div className="p-4 rounded-lg bg-white border border-zinc-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: `All (${catalogItems.length})` },
                {
                  id: 'service',
                  label: `Services (${
                    catalogItems.filter((i) => i.category === 'service').length
                  })`,
                },
                {
                  id: 'part',
                  label: `Replacement Parts (${
                    catalogItems.filter((i) => i.category === 'part').length
                  })`,
                },
              ].map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setInventoryCategoryFilter(tabItem.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    inventoryCategoryFilter === tabItem.id
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-50 text-zinc-600 hover:text-zinc-900 border border-zinc-200'
                  }`}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>
          </div>

          {isItemFormOpen && (
            <form
              onSubmit={handleSaveCatalogItem}
              className="p-5 rounded-lg bg-zinc-50 border border-zinc-300 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
                <h3 className="text-sm font-semibold text-zinc-900">
                  {editingItem
                    ? `Edit ${editingItem.name}`
                    : 'New Service or Replacement Part'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsItemFormOpen(false)}
                  className="text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Item Name
                  </label>
                  <input
                    type="text"
                    required
                    value={itemForm.name}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, name: e.target.value })
                    }
                    placeholder="e.g. Full Synthetic Oil Change"
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Category
                  </label>
                  <select
                    value={itemForm.category}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                  >
                    <option value="service">Service</option>
                    <option value="part">Replacement Part</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Price ($ USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={itemForm.price}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, price: e.target.value })
                    }
                    placeholder="89.99"
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-900 font-mono font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Sub-Category
                  </label>
                  <select
                    value={itemForm.subCategory}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, subCategory: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                  >
                    <option value="Maintenance">Maintenance</option>
                    <option value="Filters & Fluids">Filters &amp; Fluids</option>
                    <option value="Brakes">Brakes</option>
                    <option value="Diagnostics">Diagnostics</option>
                    <option value="Tires & Suspension">Tires &amp; Suspension</option>
                    <option value="Engine">Engine</option>
                    <option value="Electrical">Electrical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={itemForm.sku}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, sku: e.target.value })
                    }
                    placeholder="Optional SKU"
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    {itemForm.category === 'service'
                      ? 'Duration (Mins)'
                      : 'Stock Quantity'}
                  </label>
                  {itemForm.category === 'service' ? (
                    <input
                      type="number"
                      min="0"
                      value={itemForm.estimatedDuration}
                      onChange={(e) =>
                        setItemForm({
                          ...itemForm,
                          estimatedDuration: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 font-mono"
                    />
                  ) : (
                    <input
                      type="number"
                      min="0"
                      value={itemForm.stockQuantity}
                      onChange={(e) =>
                        setItemForm({
                          ...itemForm,
                          stockQuantity: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 font-mono"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Warranty (Months)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={itemForm.warrantyMonths}
                    onChange={(e) =>
                      setItemForm({
                        ...itemForm,
                        warrantyMonths: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={itemForm.description}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, description: e.target.value })
                  }
                  placeholder="Included labor or part specifications..."
                  className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsItemFormOpen(false)}
                  className="px-4 py-1.5 rounded-md bg-white border border-zinc-300 text-zinc-600 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingItem ? 'Save Changes' : 'Create Item'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Inventory List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCatalog.map((item) => (
              <div
                key={item._id}
                className="p-4 rounded-lg bg-white border border-zinc-200 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                        <span className="inline-flex items-center gap-1 font-medium text-zinc-700">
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
                        <span>•</span>
                        <span className="font-mono">{item.sku}</span>
                        <span>•</span>
                        <span>{item.subCategory}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-zinc-900 mt-0.5">
                        {item.name}
                      </h4>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-base font-semibold font-mono text-zinc-900">
                        ${Number(item.price).toFixed(2)}
                      </span>
                      <span className="block text-[11px] text-zinc-400">
                        {item.category === 'service'
                          ? `${item.estimatedDuration} mins`
                          : `${item.stockQuantity} in stock`}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-500 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-zinc-100 flex items-center justify-between">
                  <span className="text-[11px] text-zinc-400">
                    {item.warrantyMonths}-month warranty
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditItemForm(item)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCatalogItem(item)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-500 hover:text-zinc-900 text-xs font-medium"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: PROFILE & MAP COORDINATES */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="xl:col-span-5 p-5 rounded-lg bg-white border border-zinc-200 space-y-4"
          >
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">
                Workshop Details &amp; Coordinates
              </h3>
              <p className="text-xs text-zinc-500">
                Set your physical address and coordinates for the customer map
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Workshop Name
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.workshopName}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      workshopName: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Specialty
                  </label>
                  <input
                    type="text"
                    value={profileForm.specialty}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        specialty: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Service Bays
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={profileForm.bayCount}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        bayCount: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.address}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        address: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    City &amp; State
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.city}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, city: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Operating Hours
                  </label>
                  <input
                    type="text"
                    value={profileForm.openHours}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        openHours: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={profileForm.phone}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                  />
                </div>
              </div>

              <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200 space-y-2">
                <span className="text-xs font-medium text-zinc-700 block">
                  Map Coordinates
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={profileForm.latitude}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          latitude: e.target.value,
                        })
                      }
                      className="w-full px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs font-mono text-zinc-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={profileForm.longitude}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          longitude: e.target.value,
                        })
                      }
                      className="w-full px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs font-mono text-zinc-800"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={profileForm.description}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      description: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs flex items-center justify-center gap-2"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Workshop Profile</span>
              </button>
            </div>
          </form>

          <div className="xl:col-span-7 space-y-2">
            <LocalityMap
              workshops={workshops}
              selectedWorkshopId={workshopId}
              pickerMode={true}
              pickerCoords={{
                lat: Number(profileForm.latitude) || 40.7589,
                lng: Number(profileForm.longitude) || -73.9934,
              }}
              onPickCoordinates={(coords) => {
                setProfileForm((prev) => ({
                  ...prev,
                  latitude: coords.lat,
                  longitude: coords.lng,
                }));
              }}
            />
            <p className="text-xs text-zinc-500">
              Click anywhere on the map to set your workshop&apos;s pin coordinates, then save your profile.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
