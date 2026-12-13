import React, { useState, useEffect, useRef } from 'react';
import {
  MapPin,
  Search,
  Wrench,
  Package,
  Calendar,
  Star,
  Filter,
  Car,
  ArrowRight,
  Fuel,
  Users,
  Settings2,
  ShieldCheck,
  CheckCircle2,
  Clock,
  FileText,
  Sparkles,
  X,
  Plus,
  Trash2,
  Edit3,
  AlertTriangle,
  KeyRound,
  CreditCard,
  Save,
  ChevronDown,
  ChevronUp,
  Ban,
  MessageSquare,
  Wifi,
} from 'lucide-react';
import LocalityMap from './LocalityMap';
import { apiRequest } from './apiClient';
import BrandLogo from './BrandLogo';
import { getSocket } from './socketClient';
import BookingChatDrawer from './BookingChatDrawer';

const getDateOffsetStr = (days = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const STATUS_BADGE = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  in_progress: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  returned: 'bg-slate-100 text-slate-700 border-slate-200',
  overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-400 border-slate-200 line-through',
};

const REPAIR_STEPS = ['pending', 'confirmed', 'in_progress', 'completed'];

export default function CustomerPortal({
  currentUser,
  activeTab,
  setActiveTab,
  workshops = [],
  vehicles = [],
  allCatalogItems = [],
  customerBookings = [],
  customerRentals = [],
  userLocation,
  userLocationAddress = '',
  setUserLocation,
  onUserAddressResolved,
  radiusKm,
  setRadiusKm,
  selectedWorkshopId,
  setSelectedWorkshopId,
  catalogWorkshopFilter,
  setCatalogWorkshopFilter,
  rentalWorkshopFilter,
  setRentalWorkshopFilter,
  onOpenRepairBooking,
  onOpenRentalBooking,
  onOpenInvoice,
  onOpenReview,
  onDataChanged,
  onUserUpdated,
  externalSearchHint,
  isSocketConnected = false,
  unreadChatCounts = null,
  onChatOpen = null,
  onChatClose = null,
  openChatRequest = null,
}) {
  // Discover / Hub Map search & filter state
  const [hubSearch, setHubSearch] = useState('');
  const [hubFilterType, setHubFilterType] = useState('all'); // 'all' | 'rentals' | 'repairs'

  // Rental Fleet Marketplace search & filter state
  const [fleetSearch, setFleetSearch] = useState('');
  const [fleetCategory, setFleetCategory] = useState('all');
  const [fleetFuel, setFleetFuel] = useState('all');
  const [fleetSort, setFleetSort] = useState('recommended');
  const [fleetPickupDate, setFleetPickupDate] = useState(getDateOffsetStr(0));
  const [fleetReturnDate, setFleetReturnDate] = useState(getDateOffsetStr(2));
  const [onlyAvailableFleet, setOnlyAvailableFleet] = useState(false);

  // Repair Catalog search & filter state
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState('all');
  const [catalogSubCategory, setCatalogSubCategory] = useState('all');
  const [catalogSort, setCatalogSort] = useState('popular');

  // My Activity (Rentals & Repairs) state
  const [activitySubTab, setActivitySubTab] = useState('all'); // 'all' | 'rentals' | 'repairs'
  const [activitySearch, setActivitySearch] = useState('');
  const [activityStatusFilter, setActivityStatusFilter] = useState('all');
  const [expandedDviId, setExpandedDviId] = useState(null);
  const [rescheduleId, setRescheduleId] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(getDateOffsetStr(1));
  const [rescheduleSlot, setRescheduleSlot] = useState('10:30 AM');
  const [extendRentalId, setExtendRentalId] = useState(null);
  const [extendReturnDate, setExtendReturnDate] = useState('');

  // Garage & Profile state
  const [profileName, setProfileName] = useState(currentUser?.name || '');
  const [profilePhone, setProfilePhone] = useState(currentUser?.phone || '');
  const [dlNumber, setDlNumber] = useState(currentUser?.driverLicense?.number || '');
  const [dlState, setDlState] = useState(currentUser?.driverLicense?.state || 'NY');
  const [dlExpiry, setDlExpiry] = useState(
    currentUser?.driverLicense?.expiryDate || '2029-12-31'
  );
  const [garageVehicles, setGarageVehicles] = useState(
    currentUser?.savedVehicles || []
  );
  const [addingGarageCar, setAddingGarageCar] = useState(false);
  const [editingGarageIndex, setEditingGarageIndex] = useState(null);
  const [garageForm, setGarageForm] = useState({
    make: '',
    model: '',
    year: 2024,
    licensePlate: '',
    vin: '',
    color: '',
    mileage: 15000,
  });

  const [toastMsg, setToastMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [realtimeBanner, setRealtimeBanner] = useState('');
  const [bannerChatBookingId, setBannerChatBookingId] = useState('');
  const [chatBooking, setChatBooking] = useState(null);
  const [unreadByBooking, setUnreadByBooking] = useState({});

  const chatBookingIdRef = useRef('');
  chatBookingIdRef.current = chatBooking?._id ? String(chatBooking._id) : '';
  const customerBookingsRef = useRef(customerBookings);
  customerBookingsRef.current = customerBookings;
  const bannerTimerRef = useRef(null);

  useEffect(() => {
    setProfileName(currentUser?.name || '');
    setProfilePhone(currentUser?.phone || '');
    setDlNumber(currentUser?.driverLicense?.number || '');
    setDlState(currentUser?.driverLicense?.state || 'NY');
    setDlExpiry(currentUser?.driverLicense?.expiryDate || '2029-12-31');
    setGarageVehicles(currentUser?.savedVehicles || []);
  }, [currentUser]);

  // Apply external search jump from Sticky Header Global Search
  useEffect(() => {
    if (!externalSearchHint) return;
    if (externalSearchHint.tab === 'rentals') {
      setFleetSearch(externalSearchHint.query || '');
    } else if (externalSearchHint.tab === 'catalog') {
      setCatalogSearch(externalSearchHint.query || '');
    } else if (externalSearchHint.tab === 'discover') {
      setHubSearch(externalSearchHint.query || '');
    } else if (externalSearchHint.tab === 'my-bookings') {
      setActivitySearch(externalSearchHint.query || '');
    }
  }, [externalSearchHint]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setErrorMsg('');
    setTimeout(() => setToastMsg(''), 4000);
  };

  const showRealtimeBanner = (msg, chatBId = '') => {
    if (!msg) return;
    setRealtimeBanner(msg);
    setBannerChatBookingId(chatBId);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => {
      setRealtimeBanner('');
      setBannerChatBookingId('');
    }, 6000);
  };

  const openChatForBooking = (bookingObj) => {
    if (!bookingObj?._id) return;
    const bKey = String(bookingObj._id);
    setUnreadByBooking((prev) => {
      if (!prev[bKey]) return prev;
      const next = { ...prev };
      delete next[bKey];
      return next;
    });
    if (bannerChatBookingId === bKey) {
      setBannerChatBookingId('');
    }
    if (onChatOpen) onChatOpen(bKey);
    setChatBooking(bookingObj);
  };

  useEffect(() => {
    if (!openChatRequest?.bookingId) return;
    const target = customerBookingsRef.current.find(
      (b) => String(b._id) === String(openChatRequest.bookingId)
    );
    if (target) {
      openChatForBooking(target);
    }
  }, [openChatRequest]);

  // Subscribe to real-time Socket.IO events for the Customer Portal
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;

    const handleBookingUpdated = (payload) => {
      const b = payload?.booking;
      if (b && currentUser?._id && String(b.customer) !== String(currentUser._id)) {
        return;
      }
      const statusLabel = b?.status ? String(b.status).replace('_', ' ') : 'updated';
      const msg =
        b?.additionalWorkEstimate?.status === 'pending_approval'
          ? `New repair estimate received for ${b.bookingCode}: ${b.additionalWorkEstimate.description}`
          : `Booking ${b?.bookingCode || ''} status changed to ${statusLabel}`;
      showRealtimeBanner(msg);
      if (onDataChanged) onDataChanged();
    };

    const handleBookingCreated = (payload) => {
      const b = payload?.booking;
      if (b && currentUser?._id && String(b.customer) === String(currentUser._id)) {
        showRealtimeBanner(`Repair work order ${b.bookingCode} confirmed!`);
        if (onDataChanged) onDataChanged();
      }
    };

    const handleRentalUpdated = (payload) => {
      const r = payload?.rental;
      if (r && currentUser?._id && String(r.customer) !== String(currentUser._id)) {
        return;
      }
      const actionText =
        payload?.action === 'checkout'
          ? `Rental ${r?.rentalCode || ''} checked out — enjoy your trip!`
          : payload?.action === 'checkin'
          ? `Rental ${r?.rentalCode || ''} checked in cleanly.`
          : `Rental ${r?.rentalCode || ''} updated.`;
      showRealtimeBanner(actionText);
      if (onDataChanged) onDataChanged();
    };

    const handleVehicleUpdated = () => {
      if (onDataChanged) onDataChanged();
    };

    const handleWorkshopCreated = (payload) => {
      showRealtimeBanner(
        payload?.message ||
          `New workshop hub joined: ${payload?.workshopName || 'AutoMechanix Partner'}`
      );
      if (onDataChanged) onDataChanged();
    };

    const handleWorkshopUpdated = (payload) => {
      if (payload?.message) {
        showRealtimeBanner(payload.message);
      }
      if (onDataChanged) onDataChanged();
    };

    const handleServiceUpdated = () => {
      if (onDataChanged) onDataChanged();
    };

    const handleIncomingChat = (msg) => {
      if (!msg || String(msg.senderId) === String(currentUser?._id)) return;
      if (msg.customerId && currentUser?._id && String(msg.customerId) !== String(currentUser._id)) {
        return;
      }
      if (msg.senderRole === 'business_owner') {
        const bKey = String(msg.bookingId || '');
        if (bKey && chatBookingIdRef.current !== bKey) {
          setUnreadByBooking((prev) => ({
            ...prev,
            [bKey]: (prev[bKey] || 0) + 1,
          }));
        }
        showRealtimeBanner(
          `New shop message on ${msg.bookingCode || 'Work Order'}: "${msg.text}"`,
          bKey
        );
      }
    };

    socket.on('booking:updated', handleBookingUpdated);
    socket.on('booking:created', handleBookingCreated);
    socket.on('rental:updated', handleRentalUpdated);
    socket.on('vehicle:updated', handleVehicleUpdated);
    socket.on('workshop:created', handleWorkshopCreated);
    socket.on('workshop:updated', handleWorkshopUpdated);
    socket.on('service:updated', handleServiceUpdated);
    socket.on('booking:message', handleIncomingChat);

    return () => {
      socket.off('booking:updated', handleBookingUpdated);
      socket.off('booking:created', handleBookingCreated);
      socket.off('rental:updated', handleRentalUpdated);
      socket.off('vehicle:updated', handleVehicleUpdated);
      socket.off('workshop:created', handleWorkshopCreated);
      socket.off('workshop:updated', handleWorkshopUpdated);
      socket.off('service:updated', handleServiceUpdated);
      socket.off('booking:message', handleIncomingChat);
    };
  }, [currentUser?._id, onDataChanged, isSocketConnected]);

  // --- ACTIONS ---
  const handleEstimateDecision = async (bookingId, decision) => {
    try {
      const res = await apiRequest(`/bookings/${bookingId}/estimate-response`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      showToast(res.message);
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleCancelRepair = async (bookingId) => {
    try {
      const res = await apiRequest(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      });
      showToast(res.message || 'Repair appointment cancelled.');
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleSaveReschedule = async (bookingId) => {
    try {
      const res = await apiRequest(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          scheduledDate: rescheduleDate,
          timeSlot: rescheduleSlot,
          status: 'confirmed',
        }),
      });
      setRescheduleId(null);
      showToast(res.message || 'Appointment rescheduled.');
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleCancelRental = async (rentalId) => {
    try {
      const res = await apiRequest(`/rentals/${rentalId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      });
      showToast(res.message || 'Rental reservation cancelled & deposit released.');
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleExtendRental = async (rentalId) => {
    if (!extendReturnDate) return;
    try {
      const res = await apiRequest(`/rentals/${rentalId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ returnDate: extendReturnDate }),
      });
      setExtendRentalId(null);
      showToast(res.message || 'Rental return date updated with recalculated pricing.');
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleSaveProfileAndGarage = async (nextVehicles = garageVehicles) => {
    try {
      const res = await apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          userId: currentUser._id,
          name: profileName,
          phone: profilePhone,
          driverLicense: {
            number: dlNumber,
            state: dlState,
            expiryDate: dlExpiry,
          },
          savedVehicles: nextVehicles,
        }),
      });
      if (res.user && onUserUpdated) onUserUpdated(res.user);
      showToast(res.message || 'Profile and garage saved.');
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleSaveGarageCar = async (e) => {
    e.preventDefault();
    const updated = [...garageVehicles];
    const cleanCar = {
      ...garageForm,
      year: Number(garageForm.year) || 2023,
      mileage: Number(garageForm.mileage) || 0,
      licensePlate: (garageForm.licensePlate || '').toUpperCase(),
      vin: (garageForm.vin || '').toUpperCase(),
    };
    if (editingGarageIndex !== null) {
      updated[editingGarageIndex] = { ...updated[editingGarageIndex], ...cleanCar };
    } else {
      updated.push(cleanCar);
    }
    setGarageVehicles(updated);
    setAddingGarageCar(false);
    setEditingGarageIndex(null);
    setGarageForm({
      make: '',
      model: '',
      year: 2024,
      licensePlate: '',
      vin: '',
      color: '',
      mileage: 15000,
    });
    await handleSaveProfileAndGarage(updated);
  };

  const handleDeleteGarageCar = async (idx) => {
    const updated = garageVehicles.filter((_, i) => i !== idx);
    setGarageVehicles(updated);
    await handleSaveProfileAndGarage(updated);
  };

  // --- FILTERED DATASETS ---
  const filteredWorkshops = workshops.filter((w) => {
    if (hubFilterType === 'rentals' && !(w.offersRentals && w.fleetCount > 0)) {
      return false;
    }
    if (hubFilterType === 'repairs' && !w.offersRepairs) {
      return false;
    }
    if (hubSearch.trim()) {
      const q = hubSearch.trim().toLowerCase();
      return (
        w.workshopName.toLowerCase().includes(q) ||
        w.address.toLowerCase().includes(q) ||
        w.city.toLowerCase().includes(q) ||
        w.specialty.toLowerCase().includes(q) ||
        (w.amenities || []).some((a) => a.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const filteredVehicles = vehicles
    .filter((v) => {
      if (
        rentalWorkshopFilter !== 'all' &&
        String(v.workshop) !== String(rentalWorkshopFilter)
      ) {
        return false;
      }
      if (fleetCategory !== 'all' && v.category !== fleetCategory) return false;
      if (fleetFuel !== 'all' && v.fuelType !== fleetFuel) return false;
      if (onlyAvailableFleet && v.status !== 'available') return false;
      if (fleetSearch.trim()) {
        const q = fleetSearch.trim().toLowerCase();
        const hay = `${v.year} ${v.make} ${v.model} ${v.trim || ''} ${v.category} ${
          v.fuelType
        } ${v.licensePlate} ${v.workshopInfo?.workshopName || ''} ${
          v.workshopInfo?.city || ''
        } ${(v.features || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (fleetSort === 'price_asc') return Number(a.dailyRate) - Number(b.dailyRate);
      if (fleetSort === 'price_desc') return Number(b.dailyRate) - Number(a.dailyRate);
      if (fleetSort === 'rating') return Number(b.rating) - Number(a.rating);
      if (a.status === 'available' && b.status !== 'available') return -1;
      if (a.status !== 'available' && b.status === 'available') return 1;
      return Number(b.rating) - Number(a.rating);
    });

  const filteredCatalog = allCatalogItems
    .filter((item) => {
      if (
        catalogWorkshopFilter !== 'all' &&
        String(item.workshop) !== String(catalogWorkshopFilter)
      ) {
        return false;
      }
      if (catalogCategoryFilter !== 'all' && item.category !== catalogCategoryFilter) {
        return false;
      }
      if (
        catalogSubCategory !== 'all' &&
        (item.subCategory || '').toLowerCase() !== catalogSubCategory.toLowerCase()
      ) {
        return false;
      }
      if (catalogSearch.trim()) {
        const q = catalogSearch.trim().toLowerCase();
        const hay = `${item.name} ${item.description || ''} ${item.sku || ''} ${
          item.subCategory || ''
        } ${item.workshopInfo?.workshopName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (catalogSort === 'price_asc') return Number(a.price) - Number(b.price);
      if (catalogSort === 'price_desc') return Number(b.price) - Number(a.price);
      return (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0);
    });

  const filteredRepairs = customerBookings.filter((b) => {
    if (activityStatusFilter !== 'all' && b.status !== activityStatusFilter) return false;
    if (activitySearch.trim()) {
      const q = activitySearch.trim().toLowerCase();
      const hay = `${b.bookingCode} ${b.workshopName} ${b.vehicleDetails?.make || ''} ${
        b.vehicleDetails?.model || ''
      } ${b.vehicleDetails?.licensePlate || ''} ${(b.items || [])
        .map((i) => i.name)
        .join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredRentals = customerRentals.filter((r) => {
    if (activityStatusFilter !== 'all' && r.status !== activityStatusFilter) return false;
    if (activitySearch.trim()) {
      const q = activitySearch.trim().toLowerCase();
      const hay = `${r.rentalCode} ${r.workshopName} ${r.vehicleSnapshot?.make || ''} ${
        r.vehicleSnapshot?.model || ''
      } ${r.vehicleSnapshot?.licensePlate || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const pendingApprovals = customerBookings.filter(
    (b) => b.additionalWorkEstimate?.status === 'pending_approval'
  );
  const activeRentalsCount = customerRentals.filter(
    (r) => r.status === 'active' || r.status === 'confirmed'
  ).length;
  const upcomingRepairsCount = customerBookings.filter(
    (b) => b.status === 'confirmed' || b.status === 'in_progress' || b.status === 'pending'
  ).length;

  return (
    <div className="space-y-6">
      {/* Real-Time Live Socket Status & Toast Banner */}
      {realtimeBanner && (
        <div
          data-testid="realtime-toast-banner"
          className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 text-xs font-medium flex items-center justify-between shadow-subtle"
        >
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-blue-600 shrink-0 animate-pulse" />
            <span>
              <strong>Live Update:</strong> {realtimeBanner}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {bannerChatBookingId && (
              <button
                type="button"
                onClick={() => {
                  const target = customerBookingsRef.current.find(
                    (b) => String(b._id) === bannerChatBookingId
                  );
                  if (target) {
                    setActiveTab('my-bookings');
                    openChatForBooking(target);
                  }
                  setRealtimeBanner('');
                  setBannerChatBookingId('');
                }}
                className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
              >
                Open Chat
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setRealtimeBanner('');
                setBannerChatBookingId('');
              }}
            >
              <X className="w-4 h-4 text-blue-500" />
            </button>
          </div>
        </div>
      )}

      {/* Global Inline Toast / Error */}
      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between shadow-subtle">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button type="button" onClick={() => setToastMsg('')}>
            <X className="w-4 h-4 text-emerald-500" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium flex items-center justify-between shadow-subtle">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg('')}>
            <X className="w-4 h-4 text-rose-500" />
          </button>
        </div>
      )}

      {/* =====================================================================
          TAB 1: DASHBOARD & HUB DISCOVERY (HERO + KPIS + MAP + HUB SEARCH)
          ===================================================================== */}
      {activeTab === 'discover' && (
        <div className="space-y-6">
          {/* Engaging Visual Hero Banner */}
          <div className="relative rounded-2xl overflow-hidden bg-obsidian-950 text-white shadow-floating border border-white/5">
            <img
              src="/images/hero-hub.jpg"
              alt="AutoMechanix Fleet & Repair Hub"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-obsidian-950 via-obsidian-950/90 to-obsidian-950/35" />

            <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 max-w-xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <BrandLogo variant="mark" size="xs" />
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-500/20 border border-brand-400/30 text-blue-200 text-[11px] font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Welcome back, {currentUser?.name}</span>
                  </div>
                </div>
                <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight leading-tight">
                  Your Vehicle Rental &amp; Certified Repair Command Center
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Reserve spotless daily rentals, schedule transparent ASE-certified service bays,
                  or pair your repair with a discounted courtesy loaner car.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('rentals')}
                    className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
                  >
                    <Car className="w-4 h-4" />
                    <span>Explore Rental Fleet ({vehicles.filter((v) => v.status === 'available').length} Ready)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenRepairBooking(selectedWorkshopId)}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Wrench className="w-4 h-4" />
                    <span>Book Repair Service</span>
                  </button>
                </div>
              </div>

              {/* Compact Quick KPI Tiles inside Hero */}
              <div className="grid grid-cols-2 gap-3 lg:w-72 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('my-bookings')}
                  className="p-3.5 rounded-xl bg-white/10 hover:bg-white/15 backdrop-blur border border-white/15 text-left transition-colors"
                >
                  <span className="text-[11px] text-slate-300 block">Active Rentals</span>
                  <span className="text-2xl font-bold tabular-nums">{activeRentalsCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('my-bookings')}
                  className="p-3.5 rounded-xl bg-white/10 hover:bg-white/15 backdrop-blur border border-white/15 text-left transition-colors"
                >
                  <span className="text-[11px] text-slate-300 block">Repair Jobs</span>
                  <span className="text-2xl font-bold tabular-nums">{upcomingRepairsCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('garage')}
                  className="p-3.5 rounded-xl bg-white/10 hover:bg-white/15 backdrop-blur border border-white/15 text-left transition-colors"
                >
                  <span className="text-[11px] text-slate-300 block">My Garage</span>
                  <span className="text-2xl font-bold tabular-nums">
                    {garageVehicles.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivitySubTab('repairs');
                    setActiveTab('my-bookings');
                  }}
                  className={`p-3.5 rounded-xl backdrop-blur border text-left transition-colors ${
                    pendingApprovals.length > 0
                      ? 'bg-amber-500/25 border-amber-400/40 hover:bg-amber-500/35'
                      : 'bg-white/10 border-white/15 hover:bg-white/15'
                  }`}
                >
                  <span className="text-[11px] text-slate-200 block">Estimates Pending</span>
                  <span className="text-2xl font-bold tabular-nums">
                    {pendingApprovals.length}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Actionable Pending Mechanic Estimate Banner */}
          {pendingApprovals.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-amber-950">
                    Technician Estimate Awaiting Your Approval ({pendingApprovals[0].bookingCode})
                  </h3>
                  <p className="text-xs text-amber-800 mt-0.5">
                    {pendingApprovals[0].workshopName} recommends:{' '}
                    <strong>{pendingApprovals[0].additionalWorkEstimate.description}</strong> (+$
                    {Number(pendingApprovals[0].additionalWorkEstimate.amount).toFixed(2)})
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    handleEstimateDecision(pendingApprovals[0]._id, 'approved')
                  }
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Approve Work
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivitySubTab('repairs');
                    setExpandedDviId(pendingApprovals[0]._id);
                    setActiveTab('my-bookings');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold"
                >
                  Inspect DVI Report
                </button>
              </div>
            </div>
          )}

          {/* Hub Search & Filter Bar */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-card flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={hubSearch}
                onChange={(e) => setHubSearch(e.target.value)}
                placeholder="Search hubs by name, neighborhood, city, EV specialty, or amenity..."
                className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-xs text-slate-900 focus:outline-none"
              />
              {hubSearch && (
                <button
                  type="button"
                  onClick={() => setHubSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 self-start md:self-auto">
              {[
                { id: 'all', label: `All Hubs (${workshops.length})` },
                { id: 'rentals', label: 'Rental Fleets' },
                { id: 'repairs', label: 'Repair Bays' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setHubFilterType(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    hubFilterType === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Map + Visual Nearby Hubs Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-7">
              <LocalityMap
                workshops={filteredWorkshops}
                selectedWorkshopId={selectedWorkshopId}
                onSelectWorkshop={(id) => setSelectedWorkshopId(id)}
                onBookWorkshop={(w) => onOpenRepairBooking(w._id)}
                onViewFleet={(w) => {
                  setRentalWorkshopFilter(w._id);
                  setActiveTab('rentals');
                }}
                userLocation={userLocation}
                userAddress={userLocationAddress}
                onUpdateUserLocation={(coords) => setUserLocation(coords)}
                onAddressResolved={onUserAddressResolved}
                radiusKm={radiusKm}
                onRadiusChange={(r) => setRadiusKm(r)}
              />
            </div>

            <div className="xl:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>Verified Mobility &amp; Repair Hubs ({filteredWorkshops.length})</span>
                </h2>
              </div>

              {filteredWorkshops.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-2">
                  <MapPin className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700">
                    No hubs match your search
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setHubSearch('');
                      setHubFilterType('all');
                      setRadiusKm(0);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                  >
                    Reset Hub Filters
                  </button>
                </div>
              ) : (
                <div className="space-y-3 max-h-[590px] overflow-y-auto pr-1">
                  {filteredWorkshops.map((w) => {
                    const isSelected = String(w._id) === String(selectedWorkshopId);
                    return (
                      <div
                        key={w._id}
                        onClick={() => setSelectedWorkshopId(w._id)}
                        className={`rounded-2xl border overflow-hidden cursor-pointer transition-all bg-white shadow-card ${
                          isSelected
                            ? 'border-blue-600 ring-2 ring-blue-600/15'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row">
                          <div className="sm:w-36 h-36 sm:h-auto shrink-0 relative bg-slate-900">
                            <img
                              src={w.image || '/images/workshop-apex.jpg'}
                              alt={w.workshopName}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/75 text-white text-[11px] font-bold">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              <span>{w.rating}</span>
                              <span className="text-slate-300 font-normal">({w.reviewCount})</span>
                            </div>
                          </div>

                          <div className="p-4 flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-blue-600 truncate">
                                  {w.specialty}
                                </span>
                                {w.distanceKm !== null && (
                                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                                    {w.distanceKm} km
                                  </span>
                                )}
                              </div>
                              <h3 className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                                {w.workshopName}
                              </h3>
                              <p className="text-xs text-slate-500 truncate mt-0.5">
                                {w.address}, {w.city} • {w.openHours}
                              </p>

                              {w.amenities?.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2">
                                  {w.amenities.slice(0, 3).map((am) => (
                                    <span
                                      key={am}
                                      className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium"
                                    >
                                      {am}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                              <span>
                                <strong>{w.availableFleetCount || 0}</strong> cars from{' '}
                                <strong className="font-mono">
                                  ${w.startingDailyRate || 89}/d
                                </strong>
                              </span>
                              <span>
                                <strong>{w.serviceCount}</strong> services •{' '}
                                <strong>{(w.availableSlots || []).length}</strong> slots
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRentalWorkshopFilter(w._id);
                                  setActiveTab('rentals');
                                }}
                                className="py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold text-center"
                              >
                                Rent Car
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCatalogWorkshopFilter(w._id);
                                  setActiveTab('catalog');
                                }}
                                className="py-1.5 px-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-[11px] font-semibold text-center"
                              >
                                Services
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenRepairBooking(w._id);
                                }}
                                className="py-1.5 px-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold text-center"
                              >
                                Book Bay
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Featured Fleet Preview Row */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Ready-to-Drive Rental Fleet
                </h2>
                <p className="text-xs text-slate-500">
                  Inspected by our certified technicians before every pickup
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('rentals')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                <span>View All {vehicles.length} Vehicles</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {vehicles
                .filter((v) => v.status === 'available')
                .slice(0, 4)
                .map((v) => (
                  <div
                    key={v._id}
                    className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-card hover:shadow-floating transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                        <img
                          src={v.image || '/images/car-sedan.jpg'}
                          alt={`${v.year} ${v.make} ${v.model}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-950/75 text-white text-[10px] font-bold uppercase backdrop-blur">
                          {v.category}
                        </span>
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-emerald-500 text-white text-[10px] font-bold">
                          Available
                        </span>
                      </div>
                      <div className="p-4 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-slate-900 leading-snug">
                            {v.year} {v.make} {v.model}
                          </h3>
                          <span className="font-mono text-sm font-bold text-blue-700 shrink-0">
                            ${v.dailyRate}
                            <span className="text-[10px] text-slate-400 font-normal">/d</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {v.workshopInfo?.workshopName}
                        </p>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500 pt-1">
                          <span>{v.seats} seats</span>
                          <span>•</span>
                          <span>{v.fuelType}</span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-0.5 text-slate-700 font-semibold">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            {v.rating}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="px-4 pb-4">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenRentalBooking(v, fleetPickupDate, fleetReturnDate)
                        }
                        className="w-full py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-semibold transition-colors"
                      >
                        Reserve Now
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: RENT A VEHICLE MARKETPLACE (FULL SEARCH, FILTERS & DATES)
          ===================================================================== */}
      {activeTab === 'rentals' && (
        <div className="space-y-5">
          {/* Rich Filter & Date Availability Bar */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fleetSearch}
                  onChange={(e) => setFleetSearch(e.target.value)}
                  placeholder="Search BMW, Tesla, SUV, AWD, Apple CarPlay, SoHo..."
                  className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-xs text-slate-900 focus:outline-none"
                />
                {fleetSearch && (
                  <button
                    type="button"
                    onClick={() => setFleetSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="md:col-span-2">
                <input
                  type="date"
                  min={getDateOffsetStr(0)}
                  value={fleetPickupDate}
                  onChange={(e) => {
                    setFleetPickupDate(e.target.value);
                    if (fleetReturnDate < e.target.value) setFleetReturnDate(e.target.value);
                  }}
                  title="Pickup Date"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                />
              </div>

              <div className="md:col-span-2">
                <input
                  type="date"
                  min={fleetPickupDate}
                  value={fleetReturnDate}
                  onChange={(e) => setFleetReturnDate(e.target.value)}
                  title="Return Date"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  value={rentalWorkshopFilter}
                  onChange={(e) => setRentalWorkshopFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium"
                >
                  <option value="all">All Pickup Hubs ({workshops.length})</option>
                  {workshops.map((w) => (
                    <option key={w._id} value={w._id}>
                      {w.workshopName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              {/* Category Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {['all', 'Sedan', 'SUV', 'EV / Hybrid', 'Truck', 'Sports', 'Van'].map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFleetCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        fleetCategory === cat
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat === 'all' ? 'All Classes' : cat}
                    </button>
                  )
                )}
              </div>

              {/* Fuel, Available Toggle & Sort */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={fleetFuel}
                  onChange={(e) => setFleetFuel(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700"
                >
                  <option value="all">All Fuel Types</option>
                  <option value="Electric">Electric</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Gasoline">Gasoline</option>
                  <option value="Diesel">Diesel</option>
                </select>

                <select
                  value={fleetSort}
                  onChange={(e) => setFleetSort(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700"
                >
                  <option value="recommended">Sort: Recommended</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="rating">Top Rated</option>
                </select>

                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyAvailableFleet}
                    onChange={(e) => setOnlyAvailableFleet(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>Ready Now</span>
                </label>
              </div>
            </div>
          </div>

          {/* Vehicle Results Grid */}
          {filteredVehicles.length === 0 ? (
            <div className="p-12 rounded-2xl bg-white border border-slate-200 text-center space-y-2.5">
              <Car className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-800">
                No vehicles match your filter criteria
              </p>
              <button
                type="button"
                onClick={() => {
                  setFleetSearch('');
                  setFleetCategory('all');
                  setFleetFuel('all');
                  setRentalWorkshopFilter('all');
                  setOnlyAvailableFleet(false);
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredVehicles.map((v) => {
                const unavailable = v.status === 'in_maintenance';
                return (
                  <div
                    key={v._id}
                    className="rounded-2xl bg-white border border-slate-200 shadow-card hover:shadow-floating overflow-hidden flex flex-col justify-between transition-all group"
                  >
                    <div>
                      <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                        <img
                          src={v.image || '/images/car-sedan.jpg'}
                          alt={`${v.year} ${v.make} ${v.model}`}
                          className={`w-full h-full object-cover transition-transform duration-300 ${
                            unavailable ? 'grayscale opacity-70' : 'group-hover:scale-105'
                          }`}
                        />
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-950/75 text-white text-[10px] font-bold uppercase backdrop-blur">
                            {v.category}
                          </span>
                          {v.isCourtesyLoaner && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-600/90 text-white text-[10px] font-semibold backdrop-blur">
                              Loaner Eligible
                            </span>
                          )}
                        </div>
                        <span
                          className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            v.status === 'available'
                              ? 'bg-emerald-500 text-white'
                              : v.status === 'rented'
                              ? 'bg-amber-500 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {v.status === 'available'
                            ? 'Available'
                            : v.status === 'rented'
                            ? 'Out on Trip'
                            : v.status === 'in_maintenance'
                            ? 'In Repair Bay'
                            : 'Inspection Due'}
                        </span>
                      </div>

                      <div className="p-4 sm:p-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">
                              {v.year} {v.make} {v.model}
                            </h3>
                            <p className="text-xs text-slate-500">
                              {v.trim || v.color} • Plate{' '}
                              <span className="font-mono text-slate-700">{v.licensePlate}</span>
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-lg font-bold font-mono text-blue-700">
                              ${v.dailyRate}
                              <span className="text-[11px] text-slate-400 font-normal">/day</span>
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              ${v.weeklyRate}/wk
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-[11px] text-slate-600">
                          <div className="flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            <span>{v.seats} Seats</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Settings2 className="w-3.5 h-3.5 text-slate-400" />
                            <span>{v.transmission}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Fuel className="w-3.5 h-3.5 text-slate-400" />
                            <span>{v.fuelType}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {(v.features || []).slice(0, 4).map((f) => (
                            <span
                              key={f}
                              className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium"
                            >
                              {f}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedWorkshopId(v.workshop);
                              setActiveTab('discover');
                            }}
                            className="flex items-center gap-1 text-slate-700 hover:text-blue-600 font-medium truncate"
                          >
                            <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span className="truncate">{v.workshopInfo?.workshopName}</span>
                          </button>
                          <div className="inline-flex items-center gap-1 text-slate-800 font-semibold shrink-0">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <span>{v.rating}</span>
                            <span className="text-slate-400 font-normal">({v.tripsCount})</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 sm:px-5 pb-4 sm:pb-5">
                      <button
                        type="button"
                        disabled={unavailable}
                        onClick={() =>
                          onOpenRentalBooking(v, fleetPickupDate, fleetReturnDate)
                        }
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          unavailable
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20'
                        }`}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>
                          {unavailable
                            ? 'Currently in Service Bay'
                            : v.status === 'rented'
                            ? 'Reserve for Upcoming Dates'
                            : 'Reserve Vehicle'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: REPAIR SERVICES & OEM PARTS CATALOG (WITH IMAGES & SEARCH)
          ===================================================================== */}
      {activeTab === 'catalog' && (
        <div className="space-y-5">
          {/* Search & Filter Panel */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 self-start">
                {[
                  { id: 'all', label: `All Items (${allCatalogItems.length})` },
                  { id: 'service', label: 'Repair Services' },
                  { id: 'part', label: 'OEM Parts' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCatalogCategoryFilter(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      catalogCategoryFilter === cat.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <select
                value={catalogSort}
                onChange={(e) => setCatalogSort(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 self-start sm:self-auto"
              >
                <option value="popular">Sort: Popular First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
              <div className="sm:col-span-2 lg:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search oil change, brake pads, OBD-II diagnostics, SKU..."
                  className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-xs text-slate-900 focus:outline-none"
                />
                {catalogSearch && (
                  <button
                    type="button"
                    onClick={() => setCatalogSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="lg:col-span-4">
                <select
                  value={catalogWorkshopFilter}
                  onChange={(e) => setCatalogWorkshopFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium"
                >
                  <option value="all">All Service Hubs ({workshops.length})</option>
                  {workshops.map((w) => (
                    <option key={w._id} value={w._id}>
                      {w.workshopName} ({w.city})
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <select
                  value={catalogSubCategory}
                  onChange={(e) => setCatalogSubCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium"
                >
                  <option value="all">All Categories</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Filters & Fluids">Filters &amp; Fluids</option>
                  <option value="Brakes">Brakes</option>
                  <option value="Diagnostics">Diagnostics</option>
                  <option value="Tires & Suspension">Tires &amp; Suspension</option>
                  <option value="Engine">Engine</option>
                  <option value="Electrical">Electrical</option>
                </select>
              </div>
            </div>
          </div>

          {/* Catalog Cards */}
          {filteredCatalog.length === 0 ? (
            <div className="p-12 rounded-2xl bg-white border border-slate-200 text-center space-y-2.5">
              <Filter className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-800">
                No matching services or parts found
              </p>
              <button
                type="button"
                onClick={() => {
                  setCatalogWorkshopFilter('all');
                  setCatalogCategoryFilter('all');
                  setCatalogSubCategory('all');
                  setCatalogSearch('');
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredCatalog.map((item) => (
                <div
                  key={item._id}
                  className="rounded-2xl bg-white border border-slate-200 shadow-card hover:shadow-floating overflow-hidden flex flex-col justify-between transition-all group"
                >
                  <div>
                    <div className="aspect-[16/9] bg-slate-100 relative overflow-hidden">
                      <img
                        src={item.image || '/images/service-oil.jpg'}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md bg-slate-950/75 text-white text-[10px] font-bold uppercase inline-flex items-center gap-1 backdrop-blur">
                        {item.category === 'part' ? (
                          <>
                            <Package className="w-3 h-3 text-blue-400" /> Part
                          </>
                        ) : (
                          <>
                            <Wrench className="w-3 h-3 text-blue-400" /> Service
                          </>
                        )}
                      </span>
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-white/90 text-slate-800 font-mono text-[10px] font-bold">
                        {item.sku}
                      </span>
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-[11px] font-semibold text-blue-600">
                            {item.subCategory}
                          </span>
                          <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                            {item.name}
                          </h3>
                        </div>
                        <span className="text-base font-bold font-mono text-slate-900 shrink-0">
                          ${Number(item.price).toFixed(2)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 space-y-3">
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWorkshopId(item.workshop);
                          setActiveTab('discover');
                        }}
                        className="flex items-center gap-1 text-slate-700 hover:text-blue-600 font-medium truncate"
                      >
                        <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="truncate">{item.workshopInfo?.workshopName}</span>
                      </button>

                      <span className="text-[11px] text-slate-500 font-medium shrink-0">
                        {item.category === 'service'
                          ? `${item.estimatedDuration} mins`
                          : `${item.stockQuantity} in stock`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenRepairBooking(item.workshop, item)}
                      className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-blue-600 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>
                        {item.category === 'part'
                          ? 'Order Part & Book Bay'
                          : 'Book Service Appointment'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 4: MY RENTALS & REPAIRS (LIVE TRACKER, DVI, EXTEND, CANCEL, PRINT)
          ===================================================================== */}
      {activeTab === 'my-bookings' && (
        <div className="space-y-5">
          {/* Search & Sub-Tab Filter Bar */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 self-start">
              {[
                {
                  id: 'all',
                  label: `All Activity (${customerRentals.length + customerBookings.length})`,
                },
                { id: 'rentals', label: `Vehicle Rentals (${customerRentals.length})` },
                { id: 'repairs', label: `Repair Orders (${customerBookings.length})` },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setActivitySubTab(st.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    activitySubTab === st.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1 lg:max-w-lg justify-end">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder="Search booking code, vehicle, plate, hub..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>

              <select
                value={activityStatusFilter}
                onChange={(e) => setActivityStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="active">Active Rental</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="returned">Returned</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {/* VEHICLE RENTALS SECTION */}
          {(activitySubTab === 'all' || activitySubTab === 'rentals') && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-blue-600" />
                  <span>My Vehicle Rentals ({filteredRentals.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('rentals')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  + Rent Another Vehicle
                </button>
              </div>

              {filteredRentals.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-500">
                  No matching vehicle rental reservations.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredRentals.map((r) => {
                    const canExtend = r.status === 'confirmed' || r.status === 'active';
                    const canCancel = r.status === 'pending' || r.status === 'confirmed';
                    return (
                      <div
                        key={r._id}
                        className="rounded-2xl bg-white border border-slate-200 shadow-card overflow-hidden p-4 sm:p-5 space-y-4"
                      >
                        <div className="flex flex-col md:flex-row gap-4">
                          <img
                            src={r.vehicleSnapshot?.image || '/images/car-sedan.jpg'}
                            alt={r.vehicleSnapshot?.model}
                            className="w-full md:w-44 h-32 rounded-xl object-cover shrink-0 bg-slate-100"
                          />
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-xs font-bold text-slate-800">
                                {r.rentalCode}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold uppercase ${
                                  STATUS_BADGE[r.status] || STATUS_BADGE.confirmed
                                }`}
                              >
                                {r.status}
                              </span>
                              {r.linkedRepairBookingId && (
                                <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold">
                                  Courtesy Loaner
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <h3 className="text-base font-bold text-slate-900">
                                  {r.vehicleSnapshot?.year} {r.vehicleSnapshot?.make}{' '}
                                  {r.vehicleSnapshot?.model}
                                </h3>
                                <p className="text-xs text-slate-500">
                                  {r.workshopName} • Plate{' '}
                                  <span className="font-mono text-slate-700">
                                    {r.vehicleSnapshot?.licensePlate}
                                  </span>
                                </p>
                              </div>
                              <div className="text-left sm:text-right">
                                <span className="text-[11px] text-slate-400 block">
                                  Total ({r.days} {r.days === 1 ? 'day' : 'days'})
                                </span>
                                <span className="text-lg font-bold font-mono text-slate-900">
                                  ${Number(r.totalPrice).toFixed(2)}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                                <strong>Pickup:</strong> {r.pickupDate} ({r.pickupTime})
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <strong>Return:</strong> {r.returnDate} ({r.returnTime})
                              </span>
                              <span className="capitalize">
                                <strong>Protection:</strong> {r.insurancePlan}
                              </span>
                            </div>

                            {/* Inspection log pills */}
                            {(r.pickupInspection?.odometer || r.returnInspection?.odometer) && (
                              <div className="flex flex-wrap gap-2 text-[11px] pt-1">
                                {r.pickupInspection?.odometer && (
                                  <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-600">
                                    Pickup: {Number(r.pickupInspection.odometer).toLocaleString()} mi •{' '}
                                    {r.pickupInspection.fuelLevel}% fuel
                                  </span>
                                )}
                                {r.returnInspection?.odometer && (
                                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                                    Returned: {Number(r.returnInspection.odometer).toLocaleString()} mi •{' '}
                                    {r.returnInspection.fuelLevel}% fuel
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Extend Return Date Inline Bar */}
                        {extendRentalId === r._id && (
                          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-semibold text-blue-900">
                                New Return Date:
                              </span>
                              <input
                                type="date"
                                min={r.pickupDate}
                                value={extendReturnDate}
                                onChange={(e) => setExtendReturnDate(e.target.value)}
                                className="px-2.5 py-1 rounded-lg bg-white border border-blue-300 font-mono text-xs"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setExtendRentalId(null)}
                                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-600"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExtendRental(r._id)}
                                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                              >
                                Confirm Extension
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Action Bar */}
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-500">
                            Deposit: ${Number(r.depositAmount || 250).toFixed(0)} ({r.paymentStatus})
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenInvoice('rental', r)}
                              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Agreement / Receipt</span>
                            </button>
                            {canExtend && (
                              <button
                                type="button"
                                onClick={() => {
                                  setExtendRentalId(r._id);
                                  setExtendReturnDate(r.returnDate);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-semibold"
                              >
                                Extend Dates
                              </button>
                            )}
                            {canCancel && (
                              <button
                                type="button"
                                onClick={() => handleCancelRental(r._id)}
                                className="px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-rose-600 text-xs font-semibold inline-flex items-center gap-1"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Cancel</span>
                              </button>
                            )}
                            {r.status === 'returned' && !r.reviewed && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenReview({
                                    targetType: 'vehicle',
                                    targetId: r.vehicle,
                                    workshopId: r.workshop,
                                    rentalId: r._id,
                                    label: `${r.vehicleSnapshot?.year} ${r.vehicleSnapshot?.make} ${r.vehicleSnapshot?.model} at ${r.workshopName}`,
                                  })
                                }
                                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                              >
                                <Star className="w-3.5 h-3.5" />
                                <span>Rate Trip</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* REPAIR APPOINTMENTS SECTION */}
          {(activitySubTab === 'all' || activitySubTab === 'repairs') && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-blue-600" />
                  <span>My Repair Work Orders ({filteredRepairs.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={() => onOpenRepairBooking(selectedWorkshopId)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  + Schedule Repair
                </button>
              </div>

              {filteredRepairs.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-500">
                  No matching repair appointments.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredRepairs.map((b) => {
                    const stepIdx = REPAIR_STEPS.indexOf(b.status);
                    const hasDvi = b.diagnosticChecklist?.length > 0;
                    const hasPendingEstimate =
                      b.additionalWorkEstimate?.status === 'pending_approval';
                    const canModify =
                      b.status === 'pending' || b.status === 'confirmed';

                    return (
                      <div
                        key={b._id}
                        className="rounded-2xl bg-white border border-slate-200 shadow-card p-4 sm:p-5 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-xs font-bold text-slate-800">
                                {b.bookingCode}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold uppercase ${
                                  STATUS_BADGE[b.status] || STATUS_BADGE.confirmed
                                }`}
                              >
                                {b.status.replace('_', ' ')}
                              </span>
                              <span className="text-xs font-mono text-slate-500">
                                {b.scheduledDate} at {b.timeSlot} • {b.bayAssigned}
                              </span>
                            </div>

                            <h3 className="text-base font-bold text-slate-900">
                              {b.workshopName}
                            </h3>
                            <p className="text-xs text-slate-600 flex items-center gap-1.5">
                              <Car className="w-3.5 h-3.5 text-slate-400" />
                              <span>
                                {b.vehicleDetails?.year} {b.vehicleDetails?.make}{' '}
                                {b.vehicleDetails?.model} ({b.vehicleDetails?.licensePlate})
                              </span>
                            </p>
                          </div>

                          <div className="text-left sm:text-right">
                            <span className="text-[11px] text-slate-400 block">
                              Work Order Total
                            </span>
                            <span className="text-lg font-bold font-mono text-slate-900">
                              ${Number(b.totalPrice).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        {/* Live Repair Progress Stepper */}
                        {b.status !== 'cancelled' && (
                          <div className="grid grid-cols-4 gap-2 pt-1">
                            {[
                              { id: 'pending', label: 'Booked' },
                              { id: 'confirmed', label: 'Bay Assigned' },
                              { id: 'in_progress', label: 'On Lift' },
                              { id: 'completed', label: 'Ready' },
                            ].map((step, idx) => {
                              const done = stepIdx >= idx;
                              return (
                                <div key={step.id} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      done ? 'bg-blue-600' : 'bg-slate-200'
                                    }`}
                                  />
                                  <span
                                    className={`text-[10px] font-semibold block ${
                                      done ? 'text-blue-700' : 'text-slate-400'
                                    }`}
                                  >
                                    {step.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Line Items */}
                        <div className="flex flex-wrap gap-1.5">
                          {(b.items || []).map((it, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700"
                            >
                              {it.name}{' '}
                              <strong className="font-mono text-slate-900">
                                ${Number(it.price).toFixed(2)}
                              </strong>
                            </span>
                          ))}
                        </div>

                        {/* Mechanic Notes */}
                        {b.mechanicNotes && (
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                            <strong className="text-slate-900">
                              Technician ({b.assignedTechnician || 'Master Tech'}):
                            </strong>{' '}
                            {b.mechanicNotes}
                          </div>
                        )}

                        {/* Pending Additional Estimate Approval Card */}
                        {hasPendingEstimate && (
                          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="text-xs">
                              <div className="font-bold text-amber-950 flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                <span>Additional Repair Recommended</span>
                              </div>
                              <p className="text-amber-900 mt-0.5">
                                {b.additionalWorkEstimate.description} —{' '}
                                <strong className="font-mono">
                                  +${Number(b.additionalWorkEstimate.amount).toFixed(2)}
                                </strong>
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  handleEstimateDecision(b._id, 'declined')
                                }
                                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-amber-300 text-amber-900 text-xs font-semibold"
                              >
                                Decline
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleEstimateDecision(b._id, 'approved')
                                }
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                              >
                                Approve (+${Number(b.additionalWorkEstimate.amount).toFixed(2)})
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Expandable Digital Vehicle Inspection (DVI) Checklist */}
                        {hasDvi && expandedDviId === b._id && (
                          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                              <ShieldCheck className="w-4 h-4 text-emerald-600" />
                              <span>Digital Multi-Point Vehicle Inspection</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {b.diagnosticChecklist.map((chk, idx) => (
                                <div
                                  key={idx}
                                  className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-start justify-between gap-2 text-xs"
                                >
                                  <div>
                                    <div className="font-semibold text-slate-900">
                                      {chk.area}
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {chk.notes}
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                                      chk.status === 'pass'
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : chk.status === 'attention'
                                        ? 'bg-amber-100 text-amber-700'
                                        : 'bg-rose-100 text-rose-700'
                                    }`}
                                  >
                                    {chk.status}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Reschedule Inline Panel */}
                        {rescheduleId === b._id && (
                          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-blue-900">
                                Reschedule:
                              </span>
                              <input
                                type="date"
                                min={getDateOffsetStr(0)}
                                value={rescheduleDate}
                                onChange={(e) => setRescheduleDate(e.target.value)}
                                className="px-2.5 py-1 rounded-lg bg-white border border-blue-300 font-mono text-xs"
                              />
                              <select
                                value={rescheduleSlot}
                                onChange={(e) => setRescheduleSlot(e.target.value)}
                                className="px-2.5 py-1 rounded-lg bg-white border border-blue-300 font-mono text-xs"
                              >
                                {[
                                  '08:30 AM',
                                  '09:00 AM',
                                  '10:30 AM',
                                  '11:00 AM',
                                  '01:00 PM',
                                  '02:30 PM',
                                  '04:00 PM',
                                  '05:00 PM',
                                ].map((slot) => (
                                  <option key={slot} value={slot}>
                                    {slot}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setRescheduleId(null)}
                                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-600"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveReschedule(b._id)}
                                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                              >
                                Save Slot
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Bottom Actions */}
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {hasDvi && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedDviId(expandedDviId === b._id ? null : b._id)
                                }
                                className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold inline-flex items-center gap-1"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>
                                  {expandedDviId === b._id ? 'Hide' : 'View'} Inspection Report (
                                  {b.diagnosticChecklist.length})
                                </span>
                                {expandedDviId === b._id ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {(() => {
                              const chatUnread =
                                (unreadChatCounts
                                  ? unreadChatCounts[String(b._id)]
                                  : unreadByBooking[String(b._id)]) || 0;
                              return (
                                <button
                                  type="button"
                                  onClick={() => openChatForBooking(b)}
                                  className="relative px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-semibold inline-flex items-center gap-1.5"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>Live Chat</span>
                                  {chatUnread > 0 && (
                                    <span
                                      data-testid={`chat-unread-badge-${b._id}`}
                                      className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white shadow-sm"
                                    >
                                      {chatUnread > 99 ? '99+' : chatUnread}
                                    </span>
                                  )}
                                </button>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() => onOpenInvoice('repair', b)}
                              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Invoice</span>
                            </button>
                            {canModify && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRescheduleId(b._id);
                                    setRescheduleDate(b.scheduledDate);
                                    setRescheduleSlot(b.timeSlot);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold"
                                >
                                  Reschedule
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCancelRepair(b._id)}
                                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-rose-600 text-xs font-semibold"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                            {b.status === 'completed' && !b.reviewed && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenReview({
                                    targetType: 'workshop',
                                    targetId: b.workshop,
                                    workshopId: b.workshop,
                                    bookingId: b._id,
                                    label: `${b.workshopName} (${b.bookingCode})`,
                                  })
                                }
                                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                              >
                                <Star className="w-3.5 h-3.5" />
                                <span>Leave Review</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 5: MY GARAGE & DRIVER PROFILE
          ===================================================================== */}
      {activeTab === 'garage' && (
        <div className="space-y-6">
          {/* Executive Private Garage Banner */}
          <div className="relative rounded-2xl overflow-hidden bg-obsidian-950 text-white shadow-card border border-white/5">
            <img
              src="/images/garage-banner.jpg"
              alt="Personal Vehicle Garage"
              className="absolute inset-0 w-full h-full object-cover opacity-40"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-obsidian-950 via-obsidian-950/85 to-obsidian-950/30" />
            <div className="relative z-10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-500/20 border border-brand-400/30 text-blue-200 text-[11px] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{dlNumber ? 'Driver License Verified' : 'Complete License Verification'}</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight">
                  {currentUser?.name}&apos;s Personal Garage &amp; Driver Profile
                </h1>
                <p className="text-xs text-slate-300">
                  Manage {garageVehicles.length} saved {garageVehicles.length === 1 ? 'vehicle' : 'vehicles'} for 1-click bay maintenance and verified instant rental check-out.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingGarageIndex(null);
                  setGarageForm({
                    make: '',
                    model: '',
                    year: 2024,
                    licensePlate: '',
                    vin: '',
                    color: '',
                    mileage: 15000,
                  });
                  setAddingGarageCar(true);
                }}
                className="btn-brand px-4 py-2.5 text-xs shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Add Vehicle</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Contact & Driver's License Card */}
          <div className="xl:col-span-5 p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Driver Profile &amp; License Verification
                </h2>
                <p className="text-xs text-slate-500">
                  Used for instant vehicle rental check-out &amp; repair notifications
                </p>
              </div>
              {dlNumber && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Verified
                </span>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                  <span>Driver&apos;s License Details</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-1">
                      License #
                    </label>
                    <input
                      type="text"
                      value={dlNumber}
                      onChange={(e) => setDlNumber(e.target.value)}
                      placeholder="NY-849-201-773"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">State</label>
                    <input
                      type="text"
                      value={dlState}
                      onChange={(e) => setDlState(e.target.value)}
                      placeholder="NY"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono uppercase"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Expiration Date
                  </label>
                  <input
                    type="date"
                    value={dlExpiry}
                    onChange={(e) => setDlExpiry(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleSaveProfileAndGarage(garageVehicles)}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Driver Profile</span>
              </button>
            </div>
          </div>

          {/* Personal Multi-Vehicle Garage */}
          <div className="xl:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  My Personal Garage ({garageVehicles.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Save your vehicles for 1-click repair scheduling and mileage tracking
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingGarageIndex(null);
                  setGarageForm({
                    make: '',
                    model: '',
                    year: 2024,
                    licensePlate: '',
                    vin: '',
                    color: '',
                    mileage: 15000,
                  });
                  setAddingGarageCar(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Vehicle</span>
              </button>
            </div>

            {addingGarageCar && (
              <form
                onSubmit={handleSaveGarageCar}
                className="p-5 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900">
                    {editingGarageIndex !== null
                      ? 'Edit Saved Vehicle'
                      : 'Add Vehicle to Personal Garage'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setAddingGarageCar(false)}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    value={garageForm.make}
                    onChange={(e) =>
                      setGarageForm({ ...garageForm, make: e.target.value })
                    }
                    placeholder="Make (e.g. Toyota) *"
                    className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={garageForm.model}
                    onChange={(e) =>
                      setGarageForm({ ...garageForm, model: e.target.value })
                    }
                    placeholder="Model (e.g. RAV4) *"
                    className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  />
                  <input
                    type="number"
                    required
                    value={garageForm.year}
                    onChange={(e) =>
                      setGarageForm({ ...garageForm, year: e.target.value })
                    }
                    placeholder="Year *"
                    className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                  <input
                    type="text"
                    required
                    value={garageForm.licensePlate}
                    onChange={(e) =>
                      setGarageForm({ ...garageForm, licensePlate: e.target.value })
                    }
                    placeholder="License Plate *"
                    className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono uppercase"
                  />
                  <input
                    type="text"
                    value={garageForm.vin}
                    onChange={(e) =>
                      setGarageForm({ ...garageForm, vin: e.target.value })
                    }
                    placeholder="VIN (Optional)"
                    className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono uppercase"
                  />
                  <input
                    type="number"
                    value={garageForm.mileage}
                    onChange={(e) =>
                      setGarageForm({ ...garageForm, mileage: e.target.value })
                    }
                    placeholder="Current Mileage"
                    className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingGarageCar(false)}
                    className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                  >
                    Save Vehicle
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {garageVehicles.map((car, idx) => (
                <div
                  key={car._id || `${car.licensePlate}-${idx}`}
                  className="p-4 rounded-2xl bg-white border border-slate-200 shadow-card space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <Car className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {car.year} {car.make} {car.model}
                        </h3>
                        <span className="font-mono text-xs text-slate-500">
                          {car.licensePlate}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGarageIndex(idx);
                          setGarageForm(car);
                          setAddingGarageCar(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        title="Edit vehicle"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteGarageCar(idx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Remove vehicle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <div>
                      <span className="text-slate-400 block">Odometer</span>
                      <strong className="font-mono text-slate-800">
                        {Number(car.mileage || 0).toLocaleString()} mi
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">VIN</span>
                      <strong className="font-mono text-slate-800 truncate block">
                        {car.vin || 'Not recorded'}
                      </strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenRepairBooking(selectedWorkshopId, null, car)}
                    className="w-full py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Schedule Maintenance for this Car</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
        </div>
      )}

      <BookingChatDrawer
        isOpen={Boolean(chatBooking)}
        onClose={() => {
          setChatBooking(null);
          if (onChatClose) onChatClose();
        }}
        booking={chatBooking}
        currentUser={currentUser}
        isSocketConnected={isSocketConnected}
      />
    </div>
  );
}
