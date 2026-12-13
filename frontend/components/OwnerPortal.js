import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  Search,
  KeyRound,
  AlertTriangle,
  ShieldCheck,
  FileText,
  Fuel,
  Gauge,
  ArrowUpRight,
  ClipboardCheck,
  TrendingUp,
  Sparkles,
  Check,
  MessageSquare,
  Wifi,
  Crosshair,
} from 'lucide-react';
import { apiRequest } from './apiClient';
import LocalityMap from './LocalityMap';
import BrandLogo from './BrandLogo';
import { getSocket } from './socketClient';
import BookingChatDrawer from './BookingChatDrawer';
import {
  isValidCoordinates,
  parseCoordinatePairString,
  searchAddresses,
} from './locationUtils';

const getDateOffsetStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const VEHICLE_IMAGES = [
  { label: 'Luxury Sedan', value: '/images/car-sedan.jpg' },
  { label: 'Luxury SUV', value: '/images/car-suv.jpg' },
  { label: 'Sportback Performance SUV', value: '/images/car-sport-suv.jpg' },
  { label: 'Electric Crossover SUV', value: '/images/car-ev.jpg' },
  { label: 'Electric Fastback Compact', value: '/images/car-compact.jpg' },
  { label: 'Pickup Truck', value: '/images/car-truck.jpg' },
  { label: 'Sports Coupe', value: '/images/car-coupe.jpg' },
  { label: 'Cargo / Utility Van', value: '/images/car-van.jpg' },
];

const HUB_IMAGES = [
  { label: 'Apex Modern Bays', value: '/images/workshop-apex.jpg' },
  { label: 'EV Mobility Center', value: '/images/workshop-volt.jpg' },
  { label: 'Brooklyn Brick Alignment Bay', value: '/images/workshop-ironworks.jpg' },
  { label: 'Express Service Hub', value: '/images/workshop-hudson.jpg' },
];

const SERVICE_IMAGES = [
  { label: 'Oil & Maintenance', value: '/images/service-oil.jpg' },
  { label: 'Brakes & Rotors', value: '/images/service-brakes.jpg' },
  { label: 'Computer Diagnostics', value: '/images/service-diagnostics.jpg' },
  { label: 'Laser Alignment & Tires', value: '/images/service-tires.jpg' },
  { label: 'Cabin & Intake Filters', value: '/images/service-filters.jpg' },
  { label: 'AGM Battery & Electrical', value: '/images/service-battery.jpg' },
];

const STATUS_BADGE = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  in_progress: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  returned: 'bg-slate-100 text-slate-700 border-slate-200',
  overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-400 border-slate-200',
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rented: 'bg-blue-50 text-blue-700 border-blue-200',
  in_maintenance: 'bg-rose-50 text-rose-700 border-rose-200',
  inspection_due: 'bg-amber-50 text-amber-700 border-amber-200',
};

const DEFAULT_DVI_AREAS = [
  'Engine & Fluids',
  'Brakes & Rotors',
  'Tires & Alignment',
  'Battery & Electrical',
  'Suspension & Steering',
  'Filters & Wipers',
];

export default function OwnerPortal({
  activeWorkshop,
  workshops = [],
  activeTab = 'overview',
  setActiveTab,
  onCatalogOrProfileChanged,
  onUserUpdated,
  onOpenInvoice,
  triggerNewWorkOrder,
  triggerNewVehicle,
  externalSearchHint,
  isSocketConnected = false,
  unreadChatCounts = null,
  onChatOpen = null,
  onChatClose = null,
  openChatRequest = null,
}) {
  const workshopId = activeWorkshop?._id;

  // Analytics Overview
  const [analytics, setAnalytics] = useState(null);

  // Repair Bookings State
  const [selectedDate, setSelectedDate] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [bookingTypeFilter, setBookingTypeFilter] = useState('all'); // 'all' | 'customer' | 'fleet'
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingsData, setBookingsData] = useState({
    bookings: [],
    summary: {},
    dailyScheduleCounts: {},
  });
  const [loadingBookings, setLoadingBookings] = useState(false);

  // Walk-in / Manual Work Order Modal
  const [isNewOrderOpen, setIsNewOrderOpen] = useState(false);
  const [newOrderForm, setNewOrderForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    make: 'Toyota',
    model: 'Camry',
    year: 2023,
    licensePlate: '',
    scheduledDate: getDateOffsetStr(0),
    timeSlot: '10:30 AM',
    priority: 'normal',
    assignedTechnician: 'Master Tech',
    selectedItemId: '',
    notes: '',
  });

  // DVI Inspection & Estimate Modal
  const [dviBooking, setDviBooking] = useState(null);
  const [dviChecklist, setDviChecklist] = useState([]);
  const [dviMechanicNotes, setDviMechanicNotes] = useState('');
  const [dviTechName, setDviTechName] = useState('');
  const [dviEstimateDesc, setDviEstimateDesc] = useState('');
  const [dviEstimateAmount, setDviEstimateAmount] = useState('');

  // Rental Fleet State
  const [fleetVehicles, setFleetVehicles] = useState([]);
  const [fleetSearch, setFleetSearch] = useState('');
  const [fleetStatusFilter, setFleetStatusFilter] = useState('all');
  const [fleetCategoryFilter, setFleetCategoryFilter] = useState('all');
  const [isVehicleFormOpen, setIsVehicleFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [vehicleForm, setVehicleForm] = useState({
    make: '',
    model: '',
    year: 2025,
    trim: '',
    category: 'Sedan',
    licensePlate: '',
    vin: '',
    color: 'Metallic Silver',
    transmission: 'Automatic',
    fuelType: 'Gasoline',
    seats: 5,
    mileage: 5000,
    dailyRate: 89,
    weeklyRate: 530,
    securityDeposit: 250,
    fuelLevel: 100,
    nextServiceMileage: 15000,
    image: '/images/car-sedan.jpg',
    features: 'Apple CarPlay, Backup Camera, AWD, Keyless Entry',
    conditionNotes: 'Clean interior & exterior. Ready for dispatch.',
    isCourtesyLoaner: true,
  });

  // Dispatch Fleet Vehicle to Maintenance Modal
  const [maintVehicle, setMaintVehicle] = useState(null);
  const [maintForm, setMaintForm] = useState({
    serviceName: 'Fleet Turnaround Multi-Point Inspection & Oil Service',
    estimatedCost: 115,
    bayAssigned: 'Bay 1',
    assignedTechnician: 'Lead Fleet Tech',
    notes: '',
  });

  // Rental Reservations State
  const [rentalsData, setRentalsData] = useState({ rentals: [], summary: {} });
  const [rentalSearch, setRentalSearch] = useState('');
  const [rentalStatusFilter, setRentalStatusFilter] = useState('all');
  const [checkoutTarget, setCheckoutTarget] = useState(null);
  const [checkoutForm, setCheckoutForm] = useState({
    odometer: '',
    fuelLevel: 100,
    exteriorCondition: 'Mint — zero scratches',
    notes: '',
  });
  const [checkinTarget, setCheckinTarget] = useState(null);
  const [checkinForm, setCheckinForm] = useState({
    odometer: '',
    fuelLevel: 90,
    exteriorCondition: 'Returned clean, no damage',
    damageReported: false,
    damageFee: 0,
    autoCreateRepairOrder: true,
    notes: '',
  });

  // Inventory State
  const [catalogItems, setCatalogItems] = useState([]);
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState('all');
  const [inventorySearch, setInventorySearch] = useState('');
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
    lowStockThreshold: 10,
    warrantyMonths: 12,
    supplier: 'OEM Direct Supply',
    image: '/images/service-oil.jpg',
    description: '',
  });

  // Hub Profile State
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
    image: '/images/workshop-apex.jpg',
    offersRentals: true,
    offersRepairs: true,
    amenitiesText: '',
    latitude: 40.7589,
    longitude: -73.9934,
  });

  const [toastMsg, setToastMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [realtimeBanner, setRealtimeBanner] = useState('');
  const [bannerChatBookingId, setBannerChatBookingId] = useState('');
  const [chatBooking, setChatBooking] = useState(null);
  const [unreadByBooking, setUnreadByBooking] = useState({});
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [geocodingHub, setGeocodingHub] = useState(false);

  const isProfileDirtyRef = useRef(false);
  const lastHydratedWorkshopIdRef = useRef('');
  const lastValidCoordsRef = useRef({ lat: 40.7589, lng: -73.9934 });
  const chatBookingIdRef = useRef('');
  chatBookingIdRef.current = chatBooking?._id ? String(chatBooking._id) : '';
  const bookingsRef = useRef(bookingsData.bookings || []);
  bookingsRef.current = bookingsData.bookings || [];
  const bannerTimerRef = useRef(null);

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
    const target = bookingsRef.current.find(
      (b) => String(b._id) === String(openChatRequest.bookingId)
    );
    if (target) {
      openChatForBooking(target);
    }
  }, [openChatRequest]);

  // Fetch all owner operational data
  const fetchAllOwnerData = useCallback(async () => {
    if (!workshopId) return;
    setLoadingBookings(true);
    try {
      const [analyticsRes, bookingsRes, fleetRes, rentalsRes, servicesRes] =
        await Promise.all([
          apiRequest(`/analytics/owner/${workshopId}`),
          apiRequest(
            `/bookings?workshopId=${workshopId}&date=${selectedDate}&status=${statusFilter}`
          ),
          apiRequest(`/vehicles?workshopId=${workshopId}`),
          apiRequest(`/rentals?workshopId=${workshopId}`),
          apiRequest(`/services?workshopId=${workshopId}`),
        ]);

      setAnalytics(analyticsRes.analytics || null);
      setBookingsData({
        bookings: bookingsRes.bookings || [],
        summary: bookingsRes.summary || {},
        dailyScheduleCounts: bookingsRes.dailyScheduleCounts || {},
      });
      setFleetVehicles(fleetRes.vehicles || []);
      setRentalsData({
        rentals: rentalsRes.rentals || [],
        summary: rentalsRes.summary || {},
      });
      setCatalogItems(servicesRes.items || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingBookings(false);
    }
  }, [workshopId, selectedDate, statusFilter]);

  useEffect(() => {
    fetchAllOwnerData();
  }, [fetchAllOwnerData]);

  useEffect(() => {
    if (!activeWorkshop) return;
    const incomingId = String(activeWorkshop._id || '');
    if (incomingId === lastHydratedWorkshopIdRef.current && isProfileDirtyRef.current) {
      return;
    }
    lastHydratedWorkshopIdRef.current = incomingId;
    isProfileDirtyRef.current = false;

    const lat = activeWorkshop.latitude ?? 40.7589;
    const lng = activeWorkshop.longitude ?? -73.9934;
    if (isValidCoordinates(lat, lng)) {
      lastValidCoordsRef.current = { lat: Number(lat), lng: Number(lng) };
    }

    setProfileForm({
      workshopName: activeWorkshop.workshopName || '',
      ownerName: activeWorkshop.ownerName || '',
      phone: activeWorkshop.phone || '',
      specialty: activeWorkshop.specialty || 'General Repair & Executive Rentals',
      address: activeWorkshop.address || '',
      city: activeWorkshop.city || '',
      openHours: activeWorkshop.openHours || '08:00 AM - 06:00 PM',
      bayCount: activeWorkshop.bayCount || 4,
      description: activeWorkshop.description || '',
      image: activeWorkshop.image || '/images/workshop-apex.jpg',
      offersRentals: activeWorkshop.offersRentals !== false,
      offersRepairs: activeWorkshop.offersRepairs !== false,
      amenitiesText: (activeWorkshop.amenities || []).join(', '),
      latitude: lat,
      longitude: lng,
    });
  }, [activeWorkshop]);

  // Listen to header quick-action triggers
  useEffect(() => {
    if (triggerNewWorkOrder > 0) {
      setNewOrderForm((prev) => ({
        ...prev,
        selectedItemId: catalogItems[0]?._id || '',
      }));
      setIsNewOrderOpen(true);
    }
  }, [triggerNewWorkOrder, catalogItems]);

  useEffect(() => {
    if (triggerNewVehicle > 0) {
      openCreateVehicleForm();
    }
  }, [triggerNewVehicle]);

  useEffect(() => {
    if (!externalSearchHint) return;
    if (externalSearchHint.tab === 'bookings') setBookingSearch(externalSearchHint.query || '');
    if (externalSearchHint.tab === 'fleet') setFleetSearch(externalSearchHint.query || '');
    if (externalSearchHint.tab === 'rentals') setRentalSearch(externalSearchHint.query || '');
    if (externalSearchHint.tab === 'inventory') setInventorySearch(externalSearchHint.query || '');
  }, [externalSearchHint]);

  const refreshEverything = useCallback(() => {
    fetchAllOwnerData();
    if (onCatalogOrProfileChanged) onCatalogOrProfileChanged();
  }, [fetchAllOwnerData, onCatalogOrProfileChanged]);

  // Subscribe to real-time Socket.IO events for this workshop hub
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !workshopId) return undefined;

    const handleBookingCreated = (payload) => {
      const b = payload?.booking;
      if (b && String(b.workshop) !== String(workshopId)) return;
      showRealtimeBanner(
        `New repair booking received (${b?.bookingCode || 'Work Order'}) from ${
          b?.customerName || 'Customer'
        }`
      );
      refreshEverything();
    };

    const handleBookingUpdated = (payload) => {
      const b = payload?.booking;
      if (b && String(b.workshop) !== String(workshopId)) return;
      showRealtimeBanner(
        `Booking ${b?.bookingCode || ''} status updated to ${String(
          b?.status || ''
        ).replace('_', ' ')}`
      );
      refreshEverything();
    };

    const handleEstimateResponded = (payload) => {
      const b = payload?.booking;
      if (b && String(b.workshop) !== String(workshopId)) return;
      const decisionLabel = payload?.decision === 'approved' ? 'approved' : 'declined';
      showRealtimeBanner(
        `Estimate ${decisionLabel} by customer for ${b?.bookingCode || 'work order'}`
      );
      refreshEverything();
    };

    const handleRentalUpdated = (payload) => {
      const r = payload?.rental;
      if (r && String(r.workshop) !== String(workshopId)) return;
      showRealtimeBanner(
        payload?.message || `Rental ${r?.rentalCode || ''} updated in real time`
      );
      refreshEverything();
    };

    const handleVehicleUpdated = () => {
      refreshEverything();
    };

    const handleIncomingChat = (msg) => {
      if (!msg) return;
      if (msg.workshopId && String(msg.workshopId) !== String(workshopId)) return;
      if (msg.senderRole === 'customer') {
        const bKey = String(msg.bookingId || '');
        if (bKey && chatBookingIdRef.current !== bKey) {
          setUnreadByBooking((prev) => ({
            ...prev,
            [bKey]: (prev[bKey] || 0) + 1,
          }));
        }
        showRealtimeBanner(
          `New message from ${msg.senderName} (${msg.bookingCode || 'Work Order'}): "${msg.text}"`,
          bKey
        );
      }
    };

    socket.on('booking:created', handleBookingCreated);
    socket.on('booking:updated', handleBookingUpdated);
    socket.on('estimate:responded', handleEstimateResponded);
    socket.on('rental:updated', handleRentalUpdated);
    socket.on('vehicle:updated', handleVehicleUpdated);
    socket.on('booking:message', handleIncomingChat);

    return () => {
      socket.off('booking:created', handleBookingCreated);
      socket.off('booking:updated', handleBookingUpdated);
      socket.off('estimate:responded', handleEstimateResponded);
      socket.off('rental:updated', handleRentalUpdated);
      socket.off('vehicle:updated', handleVehicleUpdated);
      socket.off('booking:message', handleIncomingChat);
    };
  }, [workshopId, refreshEverything, isSocketConnected]);

  // --- WORK ORDER HANDLERS ---
  const handleUpdateBooking = async (bookingId, updates) => {
    try {
      const res = await apiRequest(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      showToast(res.message || 'Work order updated.');
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleCreateWalkInOrder = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          customerName: newOrderForm.customerName,
          customerEmail: newOrderForm.customerEmail || 'walkin@customer.io',
          customerPhone: newOrderForm.customerPhone,
          workshopId,
          itemIds: newOrderForm.selectedItemId ? [newOrderForm.selectedItemId] : [],
          customItems: !newOrderForm.selectedItemId
            ? [{ name: 'General Inspection & Labor', price: 95, category: 'service' }]
            : [],
          scheduledDate: newOrderForm.scheduledDate,
          timeSlot: newOrderForm.timeSlot,
          priority: newOrderForm.priority,
          assignedTechnician: newOrderForm.assignedTechnician,
          vehicleDetails: {
            make: newOrderForm.make,
            model: newOrderForm.model,
            year: Number(newOrderForm.year),
            licensePlate: newOrderForm.licensePlate,
            notes: newOrderForm.notes,
          },
        }),
      });
      setIsNewOrderOpen(false);
      showToast(res.message || 'Work order created.');
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const openDviModal = (booking) => {
    setDviBooking(booking);
    setDviMechanicNotes(booking.mechanicNotes || '');
    setDviTechName(booking.assignedTechnician || 'Master Tech');
    setDviEstimateDesc(booking.additionalWorkEstimate?.description || '');
    setDviEstimateAmount(
      booking.additionalWorkEstimate?.amount
        ? String(booking.additionalWorkEstimate.amount)
        : ''
    );
    if (booking.diagnosticChecklist?.length > 0) {
      setDviChecklist(booking.diagnosticChecklist.map((c) => ({ ...c })));
    } else {
      setDviChecklist(
        DEFAULT_DVI_AREAS.map((area) => ({ area, status: 'pass', notes: 'Checked OK' }))
      );
    }
  };

  const handleSaveDvi = async (e) => {
    e.preventDefault();
    if (!dviBooking) return;
    const updates = {
      mechanicNotes: dviMechanicNotes,
      assignedTechnician: dviTechName,
      diagnosticChecklist: dviChecklist,
    };
    if (dviEstimateDesc.trim() && Number(dviEstimateAmount) > 0) {
      updates.additionalWorkEstimate = {
        description: dviEstimateDesc.trim(),
        amount: Number(dviEstimateAmount),
        status:
          dviBooking.additionalWorkEstimate?.status === 'approved'
            ? 'approved'
            : 'pending_approval',
      };
    }
    await handleUpdateBooking(dviBooking._id, updates);
    setDviBooking(null);
  };

  // --- FLEET HANDLERS ---
  const openCreateVehicleForm = () => {
    setEditingVehicle(null);
    setVehicleForm({
      make: '',
      model: '',
      year: 2025,
      trim: '',
      category: 'Sedan',
      licensePlate: '',
      vin: '',
      color: 'Metallic Silver',
      transmission: 'Automatic',
      fuelType: 'Gasoline',
      seats: 5,
      mileage: 5000,
      dailyRate: 89,
      weeklyRate: 530,
      securityDeposit: 250,
      fuelLevel: 100,
      nextServiceMileage: 15000,
      image: '/images/car-sedan.jpg',
      features: 'Apple CarPlay, Backup Camera, AWD, Keyless Entry',
      conditionNotes: 'Clean interior & exterior. Ready for dispatch.',
      isCourtesyLoaner: true,
    });
    setIsVehicleFormOpen(true);
  };

  const openEditVehicleForm = (v) => {
    setEditingVehicle(v);
    setVehicleForm({
      make: v.make || '',
      model: v.model || '',
      year: v.year || 2024,
      trim: v.trim || '',
      category: v.category || 'Sedan',
      licensePlate: v.licensePlate || '',
      vin: v.vin || '',
      color: v.color || '',
      transmission: v.transmission || 'Automatic',
      fuelType: v.fuelType || 'Gasoline',
      seats: v.seats || 5,
      mileage: v.mileage || 0,
      dailyRate: v.dailyRate || 85,
      weeklyRate: v.weeklyRate || 500,
      securityDeposit: v.securityDeposit || 250,
      fuelLevel: v.fuelLevel ?? 100,
      nextServiceMileage: v.nextServiceMileage || 20000,
      image: v.image || '/images/car-sedan.jpg',
      features: Array.isArray(v.features) ? v.features.join(', ') : '',
      conditionNotes: v.conditionNotes || '',
      isCourtesyLoaner: Boolean(v.isCourtesyLoaner),
    });
    setIsVehicleFormOpen(true);
  };

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    try {
      if (editingVehicle) {
        await apiRequest(`/vehicles/${editingVehicle._id}`, {
          method: 'PUT',
          body: JSON.stringify(vehicleForm),
        });
        showToast(`Updated ${vehicleForm.year} ${vehicleForm.make} ${vehicleForm.model}.`);
      } else {
        await apiRequest('/vehicles', {
          method: 'POST',
          body: JSON.stringify({ ...vehicleForm, workshop: workshopId }),
        });
        showToast(`Added ${vehicleForm.year} ${vehicleForm.make} ${vehicleForm.model} to fleet.`);
      }
      setIsVehicleFormOpen(false);
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteVehicle = async (v) => {
    try {
      await apiRequest(`/vehicles/${v._id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      showToast(`Removed ${v.year} ${v.make} ${v.model} from fleet.`);
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDispatchToRepair = async (e) => {
    e.preventDefault();
    if (!maintVehicle) return;
    try {
      const res = await apiRequest(`/vehicles/${maintVehicle._id}/send-to-maintenance`, {
        method: 'POST',
        body: JSON.stringify(maintForm),
      });
      setMaintVehicle(null);
      showToast(res.message);
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // --- RENTAL CHECK-OUT & CHECK-IN HANDLERS ---
  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    if (!checkoutTarget) return;
    try {
      const res = await apiRequest(`/rentals/${checkoutTarget._id}/checkout`, {
        method: 'POST',
        body: JSON.stringify(checkoutForm),
      });
      setCheckoutTarget(null);
      showToast(res.message);
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleCheckinSubmit = async (e) => {
    e.preventDefault();
    if (!checkinTarget) return;
    try {
      const res = await apiRequest(`/rentals/${checkinTarget._id}/checkin`, {
        method: 'POST',
        body: JSON.stringify(checkinForm),
      });
      setCheckinTarget(null);
      showToast(res.message);
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleCancelRentalOwner = async (rentalId) => {
    try {
      const res = await apiRequest(`/rentals/${rentalId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      });
      showToast(res.message || 'Rental reservation cancelled.');
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // --- INVENTORY HANDLERS ---
  const openCreateItemForm = (defaultCategory = 'service') => {
    setEditingItem(null);
    setItemForm({
      name: '',
      category: defaultCategory,
      subCategory: defaultCategory === 'part' ? 'Filters & Fluids' : 'Maintenance',
      sku: '',
      price: '',
      estimatedDuration: defaultCategory === 'part' ? 0 : 45,
      stockQuantity: defaultCategory === 'part' ? 25 : 99,
      lowStockThreshold: 10,
      warrantyMonths: 12,
      supplier: 'OEM Direct Supply',
      image: '/images/service-oil.jpg',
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
      lowStockThreshold: item.lowStockThreshold ?? 10,
      warrantyMonths: item.warrantyMonths ?? 12,
      supplier: item.supplier || 'OEM Direct Supply',
      image: item.image || '/images/service-oil.jpg',
      description: item.description || '',
    });
    setIsItemFormOpen(true);
  };

  const handleSaveCatalogItem = async (e) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await apiRequest(`/services/${editingItem._id}`, {
          method: 'PUT',
          body: JSON.stringify({
            ...itemForm,
            price: Number(itemForm.price),
            estimatedDuration: Number(itemForm.estimatedDuration),
            stockQuantity: Number(itemForm.stockQuantity),
            lowStockThreshold: Number(itemForm.lowStockThreshold),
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
            lowStockThreshold: Number(itemForm.lowStockThreshold),
            warrantyMonths: Number(itemForm.warrantyMonths),
          }),
        });
        showToast(`Added "${itemForm.name}" to catalog`);
      }
      setIsItemFormOpen(false);
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleAdjustStock = async (itemId, delta) => {
    try {
      const res = await apiRequest(`/services/${itemId}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({ delta }),
      });
      showToast(res.message);
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteCatalogItem = async (item) => {
    try {
      await apiRequest(`/services/${item._id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      showToast(`Deleted "${item.name}"`);
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // --- PROFILE HANDLER ---
  const updateProfileField = (patchOrUpdater) => {
    isProfileDirtyRef.current = true;
    setProfileForm((prev) =>
      typeof patchOrUpdater === 'function'
        ? patchOrUpdater(prev)
        : { ...prev, ...patchOrUpdater }
    );
  };

  const handleGeocodeProfileAddress = async () => {
    const query = [profileForm.address, profileForm.city].filter(Boolean).join(', ').trim();
    if (query.length < 2) {
      setErrorMsg('Enter a street address or city first to locate on the map.');
      return;
    }
    setGeocodingHub(true);
    setErrorMsg('');
    try {
      const results = await searchAddresses(query);
      if (results.length === 0) {
        setErrorMsg('No matching coordinates found for that address. Try clicking on the map instead.');
        return;
      }
      const match = results[0];
      const lat = Number(Number(match.lat).toFixed(6));
      const lng = Number(Number(match.lng).toFixed(6));
      lastValidCoordsRef.current = { lat, lng };
      updateProfileField({ latitude: lat, longitude: lng });
      showToast(
        `Map pin moved to ${match.formattedAddress || `${lat}, ${lng}`}. Click "Save Hub Profile & Map Location" to publish.`
      );
    } catch {
      setErrorMsg('Unable to look up address coordinates right now.');
    } finally {
      setGeocodingHub(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    let nextLat = profileForm.latitude;
    let nextLng = profileForm.longitude;
    const pair = parseCoordinatePairString(nextLat);
    if (pair && String(nextLng ?? '').trim() === '') {
      nextLat = pair.lat;
      nextLng = pair.lng;
    }

    if (!isValidCoordinates(nextLat, nextLng)) {
      setErrorMsg(
        'Please enter valid Latitude (-90 to 90) and Longitude (-180 to 180) coordinates.'
      );
      return;
    }

    const numericLat = Number(nextLat);
    const numericLng = Number(nextLng);

    try {
      const amenities = profileForm.amenitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiRequest(`/workshops/${workshopId}`, {
        method: 'PUT',
        body: JSON.stringify({
          workshopId,
          ...profileForm,
          amenities,
          bayCount: Number(profileForm.bayCount),
          latitude: numericLat,
          longitude: numericLng,
        }),
      });
      isProfileDirtyRef.current = false;
      lastValidCoordsRef.current = { lat: numericLat, lng: numericLng };
      showToast(res.message || 'Workshop & Fleet Hub profile saved.');
      if (res.user && onUserUpdated) onUserUpdated(res.user);
      refreshEverything();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // --- DERIVED FILTERED LISTS ---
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

  const filteredBookings = (bookingsData.bookings || []).filter((b) => {
    if (bookingTypeFilter === 'fleet' && !b.isFleetMaintenance) return false;
    if (bookingTypeFilter === 'customer' && b.isFleetMaintenance) return false;
    if (bookingSearch.trim()) {
      const q = bookingSearch.trim().toLowerCase();
      const hay = `${b.bookingCode} ${b.customerName} ${b.customerEmail} ${
        b.bayAssigned
      } ${b.assignedTechnician || ''} ${b.vehicleDetails?.make || ''} ${
        b.vehicleDetails?.model || ''
      } ${b.vehicleDetails?.licensePlate || ''} ${(b.items || [])
        .map((i) => i.name)
        .join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredFleet = fleetVehicles.filter((v) => {
    if (fleetStatusFilter !== 'all' && v.status !== fleetStatusFilter) return false;
    if (fleetCategoryFilter !== 'all' && v.category !== fleetCategoryFilter) return false;
    if (fleetSearch.trim()) {
      const q = fleetSearch.trim().toLowerCase();
      const hay = `${v.year} ${v.make} ${v.model} ${v.trim || ''} ${v.licensePlate} ${
        v.vin || ''
      } ${v.category} ${v.fuelType}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredRentals = (rentalsData.rentals || []).filter((r) => {
    if (rentalStatusFilter !== 'all' && r.status !== rentalStatusFilter) return false;
    if (rentalSearch.trim()) {
      const q = rentalSearch.trim().toLowerCase();
      const hay = `${r.rentalCode} ${r.customerName} ${r.customerEmail} ${
        r.driverLicenseNumber || ''
      } ${r.vehicleSnapshot?.make || ''} ${r.vehicleSnapshot?.model || ''} ${
        r.vehicleSnapshot?.licensePlate || ''
      }`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredCatalog = catalogItems.filter((item) => {
    if (inventoryCategoryFilter === 'low_stock' && !item.isLowStock) return false;
    if (
      inventoryCategoryFilter !== 'all' &&
      inventoryCategoryFilter !== 'low_stock' &&
      item.category !== inventoryCategoryFilter
    ) {
      return false;
    }
    if (inventorySearch.trim()) {
      const q = inventorySearch.trim().toLowerCase();
      const hay = `${item.name} ${item.sku || ''} ${item.subCategory || ''} ${
        item.supplier || ''
      } ${item.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const lowStockCount = catalogItems.filter((i) => i.isLowStock).length;

  return (
    <div className="space-y-6">
      {/* Real-Time Live Socket Notification Banner */}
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
                  const target = bookingsRef.current.find(
                    (b) => String(b._id) === bannerChatBookingId
                  );
                  if (target) {
                    setActiveTab('bookings');
                    openChatForBooking(target);
                  }
                  setRealtimeBanner('');
                  setBannerChatBookingId('');
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold"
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

      {/* Notifications */}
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
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg('')}>
            <X className="w-4 h-4 text-rose-500" />
          </button>
        </div>
      )}

      {/* =====================================================================
          TAB 1: OPERATIONS OVERVIEW (EXECUTIVE DASHBOARD & LIVE BAY BOARD)
          ===================================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Hub Visual Banner */}
          <div className="relative rounded-2xl overflow-hidden bg-obsidian-950 text-white shadow-floating border border-white/5">
            <img
              src={activeWorkshop?.image || '/images/workshop-apex.jpg'}
              alt={activeWorkshop?.workshopName}
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-obsidian-950 via-obsidian-950/90 to-obsidian-950/40" />
            <div className="relative z-10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <BrandLogo variant="mark" size="xs" />
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[11px] font-semibold">
                    <Sparkles className="w-3 h-3" />
                    <span>Hub Online • {activeWorkshop?.openHours}</span>
                  </div>
                </div>
                <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight">
                  {activeWorkshop?.workshopName}
                </h1>
                <p className="text-xs text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-400" />
                  <span>
                    {activeWorkshop?.address}, {activeWorkshop?.city} •{' '}
                    {activeWorkshop?.bayCount} Service Bays • {fleetVehicles.length} Fleet Vehicles
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setNewOrderForm((p) => ({
                      ...p,
                      selectedItemId: catalogItems[0]?._id || '',
                    }));
                    setIsNewOrderOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Work Order</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('fleet');
                    openCreateVehicleForm();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>Add Fleet Car</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4 Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Combined Revenue</span>
                <DollarSign className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                ${Number(analytics?.combinedRevenue || 0).toFixed(2)}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="text-blue-700 font-semibold">
                  Rentals: ${Number(analytics?.rentalRevenue || 0).toFixed(0)}
                </span>
                <span>•</span>
                <span className="text-emerald-700 font-semibold">
                  Repairs: ${Number(analytics?.repairRevenue || 0).toFixed(0)}
                </span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Fleet Utilization</span>
                <Car className="w-4 h-4 text-blue-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {analytics?.fleet?.utilizationPct || 0}%
                </span>
                <span className="text-xs text-slate-500">
                  ({analytics?.fleet?.rented || 0} / {analytics?.fleet?.total || 0} rented)
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-emerald-600 font-semibold">
                  {analytics?.fleet?.available || 0} Ready
                </span>
                <span>•</span>
                <span className="text-rose-600 font-semibold">
                  {analytics?.fleet?.inMaintenance || 0} In Shop
                </span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Repair Bays Active</span>
                <Wrench className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums">
                {analytics?.inProgressRepairsCount || 0}{' '}
                <span className="text-sm font-normal text-slate-400">
                  / {activeWorkshop?.bayCount || 4} lifts
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {analytics?.todayRepairsCount || 0} scheduled today •{' '}
                {analytics?.pendingRepairsCount || 0} pending confirm
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Actionable Alerts</span>
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums">
                {analytics?.alerts?.length || 0}
              </div>
              <p className="text-[11px] text-slate-500">
                {analytics?.lowStockParts?.length || 0} low stock •{' '}
                {analytics?.confirmedPickupsCount || 0} pickups ready
              </p>
            </div>
          </div>

          {/* Live Service Bay Lift Board + Action Alerts */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Live Service Bay Board */}
            <div className="xl:col-span-7 p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Live Service Bay Lift Board
                  </h2>
                  <p className="text-xs text-slate-500">
                    Real-time lift allocation across customer repairs and internal fleet turnarounds
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('bookings')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                >
                  <span>All Work Orders</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(analytics?.bayBoard || []).map((bay) => (
                  <div
                    key={bay.bayName}
                    className={`p-4 rounded-xl border transition-colors ${
                      bay.status === 'occupied'
                        ? 'bg-indigo-50/60 border-indigo-200'
                        : bay.status === 'queued'
                        ? 'bg-blue-50/50 border-blue-200'
                        : 'bg-slate-50/70 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-900">
                        {bay.bayName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          bay.status === 'occupied'
                            ? 'bg-indigo-600 text-white'
                            : bay.status === 'queued'
                            ? 'bg-blue-600 text-white'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {bay.status === 'occupied'
                          ? 'On Lift'
                          : bay.status === 'queued'
                          ? 'Queued Today'
                          : 'Available'}
                      </span>
                    </div>

                    {bay.job ? (
                      <div className="space-y-1 text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-slate-800">
                            {bay.job.bookingCode}
                          </span>
                          {bay.job.isFleetMaintenance && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold uppercase">
                              Fleet Car
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-slate-900 truncate">
                          {bay.job.vehicle} ({bay.job.licensePlate})
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center justify-between">
                          <span>{bay.job.assignedTechnician}</span>
                          <span className="font-mono">{bay.job.timeSlot}</span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 py-2">
                        Lift open — ready for immediate dispatch or walk-in repair.
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* 7-Day Activity Visual Chart */}
              {analytics?.sevenDayActivity?.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
                      <span>7-Day Operations Volume</span>
                    </span>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" /> Repairs
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Rentals
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
                    {analytics.sevenDayActivity.map((day) => {
                      const total = day.repairs + day.rentals;
                      const maxVal = Math.max(
                        4,
                        ...analytics.sevenDayActivity.map((d) => d.repairs + d.rentals)
                      );
                      const repH = Math.round((day.repairs / maxVal) * 64);
                      const rntH = Math.round((day.rentals / maxVal) * 64);
                      return (
                        <div key={day.date} className="flex flex-col items-center gap-1">
                          <div className="w-full flex items-end justify-center gap-1 h-16">
                            <div
                              style={{ height: `${Math.max(4, repH)}px` }}
                              title={`${day.repairs} repairs`}
                              className="w-3 rounded-t bg-blue-600 transition-all"
                            />
                            <div
                              style={{ height: `${Math.max(4, rntH)}px` }}
                              title={`${day.rentals} rentals`}
                              className="w-3 rounded-t bg-emerald-500 transition-all"
                            />
                          </div>
                          <span className="text-[10px] font-semibold text-slate-500">
                            {day.label}
                          </span>
                          <span className="text-[9px] font-mono text-slate-400">
                            {total}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Action Required Feed */}
            <div className="xl:col-span-5 p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Action Queue &amp; Alerts
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-mono font-bold">
                  {analytics?.alerts?.length || 0}
                </span>
              </div>

              {!analytics?.alerts?.length ? (
                <div className="p-8 text-center space-y-1.5">
                  <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
                  <p className="text-xs font-bold text-slate-700">
                    All Hub Operations Clear
                  </p>
                  <p className="text-[11px] text-slate-400">
                    No low-stock parts, overdue returns, or pending approvals.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {analytics.alerts.map((al) => (
                    <div
                      key={al.id}
                      className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                        al.severity === 'critical'
                          ? 'bg-rose-50/70 border-rose-200'
                          : al.severity === 'warning'
                          ? 'bg-amber-50/70 border-amber-200'
                          : 'bg-blue-50/60 border-blue-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900">
                          {al.title}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">{al.detail}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab(al.actionTab)}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-800 shrink-0"
                      >
                        Open
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: REPAIR WORK ORDERS & BAY SCHEDULE
          ===================================================================== */}
      {activeTab === 'bookings' && (
        <div className="space-y-5">
          {/* 7-Day Daily Schedule Strip */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Service Bay Daily Schedule
                </h2>
                <p className="text-xs text-slate-500">
                  Filter work orders by day or view all active &amp; upcoming shop tickets
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={selectedDate === 'all' ? getDateOffsetStr(0) : selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-mono text-slate-800"
                />
                <button
                  type="button"
                  onClick={() => setSelectedDate('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    selectedDate === 'all'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  All Dates ({bookingsData.summary.totalBookings || 0})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewOrderForm((p) => ({
                      ...p,
                      selectedItemId: catalogItems[0]?._id || '',
                    }));
                    setIsNewOrderOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Walk-In Work Order</span>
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
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-semibold ${
                        isSelected ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {d.label}
                    </div>
                    <div
                      className={`text-[11px] font-mono mt-0.5 ${
                        isSelected ? 'text-white' : 'text-slate-600'
                      }`}
                    >
                      {d.dateStr}
                    </div>
                    <div className="mt-2">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          isSelected
                            ? 'bg-blue-700 text-white'
                            : d.count > 0
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-200/70 text-slate-500'
                        }`}
                      >
                        {d.count} {d.count === 1 ? 'Job' : 'Jobs'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search & Status Filters */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-card overflow-hidden">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Search code (AMX-...), customer, plate, vehicle, technician..."
                    className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-xs focus:outline-none"
                  />
                  {bookingSearch && (
                    <button
                      type="button"
                      onClick={() => setBookingSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 self-start">
                  {[
                    { id: 'all', label: 'All Work' },
                    { id: 'customer', label: 'Customer Jobs' },
                    { id: 'fleet', label: 'Fleet Maintenance' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBookingTypeFilter(t.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                        bookingTypeFilter === t.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: `All (${filteredBookings.length})` },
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
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      statusFilter === st.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingBookings ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Loading work orders...
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Calendar className="w-7 h-7 text-slate-400 mx-auto" />
                <p className="text-sm font-bold text-slate-700">
                  No work orders match the active filters
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate('all');
                    setStatusFilter('all');
                    setBookingTypeFilter('all');
                    setBookingSearch('');
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  Show All Work Orders
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredBookings.map((booking) => (
                  <div
                    key={booking._id}
                    className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                  >
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-xs font-bold text-slate-800">
                          {booking.bookingCode}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${
                            STATUS_BADGE[booking.status] || STATUS_BADGE.confirmed
                          }`}
                        >
                          {booking.status.replace('_', ' ')}
                        </span>
                        {booking.isFleetMaintenance && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                            Rental Fleet Turnaround
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            booking.paymentStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {booking.paymentStatus || 'unpaid'}
                        </span>
                        <span className="text-xs font-mono text-slate-500">
                          {booking.scheduledDate} • {booking.timeSlot}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                        <span className="font-bold text-sm text-slate-900">
                          {booking.customerName}
                        </span>
                        <span className="text-slate-500 inline-flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          {booking.customerEmail}
                        </span>
                        {booking.customerPhone && (
                          <span className="text-slate-500 inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            {booking.customerPhone}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Car className="w-3.5 h-3.5 text-blue-600" />
                          {booking.vehicleDetails?.year} {booking.vehicleDetails?.make}{' '}
                          {booking.vehicleDetails?.model}
                          {booking.vehicleDetails?.licensePlate && (
                            <span className="font-mono text-slate-500">
                              ({booking.vehicleDetails.licensePlate})
                            </span>
                          )}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-600">
                          Tech: <strong>{booking.assignedTechnician || 'Master Tech'}</strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(booking.items || []).map((it, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700"
                          >
                            {it.category === 'part' ? (
                              <Package className="w-3 h-3 text-slate-400" />
                            ) : (
                              <Wrench className="w-3 h-3 text-blue-500" />
                            )}
                            <span>{it.name}</span>
                            <strong className="font-mono text-slate-900">
                              ${Number(it.price).toFixed(2)}
                            </strong>
                          </span>
                        ))}
                      </div>

                      {booking.additionalWorkEstimate?.status &&
                        booking.additionalWorkEstimate.status !== 'none' && (
                          <div className="text-[11px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            <span>
                              Add-On Estimate (${Number(booking.additionalWorkEstimate.amount).toFixed(2)}):{' '}
                              <strong className="uppercase">
                                {booking.additionalWorkEstimate.status.replace('_', ' ')}
                              </strong>
                            </span>
                          </div>
                        )}
                    </div>

                    {/* Controls Column */}
                    <div className="flex flex-col sm:flex-row xl:flex-col items-start sm:items-center xl:items-end justify-between gap-2.5 pt-3 xl:pt-0 border-t xl:border-t-0 border-slate-100 shrink-0">
                      <div className="text-left xl:text-right">
                        <span className="text-[11px] text-slate-400 block">Total</span>
                        <span className="text-lg font-bold font-mono text-slate-900">
                          ${Number(booking.totalPrice || 0).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          value={booking.bayAssigned || 'Bay 1'}
                          onChange={(e) =>
                            handleUpdateBooking(booking._id, {
                              bayAssigned: e.target.value,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700"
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
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(() => {
                          const chatUnread =
                            (unreadChatCounts
                              ? unreadChatCounts[String(booking._id)]
                              : unreadByBooking[String(booking._id)]) || 0;
                          return (
                            <button
                              type="button"
                              onClick={() => openChatForBooking(booking)}
                              className="relative px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Live Chat</span>
                              {chatUnread > 0 && (
                                <span
                                  data-testid={`chat-unread-badge-${booking._id}`}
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
                          onClick={() => openDviModal(booking)}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>DVI &amp; Estimate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateBooking(booking._id, {
                              paymentStatus:
                                booking.paymentStatus === 'paid' ? 'unpaid' : 'paid',
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold"
                        >
                          {booking.paymentStatus === 'paid' ? 'Paid ✓' : 'Mark Paid'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenInvoice('repair', booking)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Invoice</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: RENTAL FLEET MANAGEMENT (FULL CRUD + SEND TO REPAIR BAY)
          ===================================================================== */}
      {activeTab === 'fleet' && (
        <div className="space-y-5">
          {/* Fleet Filter & Search Bar */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-3.5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fleetSearch}
                  onChange={(e) => setFleetSearch(e.target.value)}
                  placeholder="Search vehicle make, model, plate, VIN, fuel..."
                  className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-xs focus:outline-none"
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

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={fleetCategoryFilter}
                  onChange={(e) => setFleetCategoryFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
                >
                  <option value="all">All Classes</option>
                  {['Sedan', 'SUV', 'EV / Hybrid', 'Truck', 'Sports', 'Van', 'Compact'].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
                <button
                  type="button"
                  onClick={openCreateVehicleForm}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Fleet Vehicle</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: `All (${fleetVehicles.length})` },
                {
                  id: 'available',
                  label: `Available (${
                    fleetVehicles.filter((v) => v.status === 'available').length
                  })`,
                },
                {
                  id: 'rented',
                  label: `Rented Out (${
                    fleetVehicles.filter((v) => v.status === 'rented').length
                  })`,
                },
                {
                  id: 'in_maintenance',
                  label: `In Repair Bay (${
                    fleetVehicles.filter((v) => v.status === 'in_maintenance').length
                  })`,
                },
                {
                  id: 'inspection_due',
                  label: `Inspection Due (${
                    fleetVehicles.filter((v) => v.status === 'inspection_due').length
                  })`,
                },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setFleetStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    fleetStatusFilter === st.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Add / Edit Vehicle Form */}
          {isVehicleFormOpen && (
            <form
              onSubmit={handleSaveVehicle}
              className="p-5 rounded-2xl bg-blue-50/50 border border-blue-200 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-blue-200 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  {editingVehicle
                    ? `Edit ${editingVehicle.year} ${editingVehicle.make} ${editingVehicle.model}`
                    : 'Add New Vehicle to Rental Fleet'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsVehicleFormOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Make *
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleForm.make}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, make: e.target.value })
                    }
                    placeholder="BMW"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Model *
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleForm.model}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, model: e.target.value })
                    }
                    placeholder="X3 xDrive30i"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Year *
                  </label>
                  <input
                    type="number"
                    required
                    value={vehicleForm.year}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, year: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Class
                  </label>
                  <select
                    value={vehicleForm.category}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  >
                    {['Sedan', 'SUV', 'EV / Hybrid', 'Truck', 'Sports', 'Van', 'Compact'].map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    License Plate *
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleForm.licensePlate}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, licensePlate: e.target.value })
                    }
                    placeholder="APX-990X"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Daily Rate ($)*
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={vehicleForm.dailyRate}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, dailyRate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Weekly Rate ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={vehicleForm.weeklyRate}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, weeklyRate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Security Deposit ($)
                  </label>
                  <input
                    type="number"
                    value={vehicleForm.securityDeposit}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        securityDeposit: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fuel / Powertrain
                  </label>
                  <select
                    value={vehicleForm.fuelType}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, fuelType: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  >
                    <option value="Gasoline">Gasoline</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Electric">Electric</option>
                    <option value="Diesel">Diesel</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Current Odometer
                  </label>
                  <input
                    type="number"
                    value={vehicleForm.mileage}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, mileage: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Next Service Mileage
                  </label>
                  <input
                    type="number"
                    value={vehicleForm.nextServiceMileage}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        nextServiceMileage: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vehicle Photo
                  </label>
                  <select
                    value={vehicleForm.image}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, image: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  >
                    {VEHICLE_IMAGES.map((img) => (
                      <option key={img.value} value={img.value}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Features (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={vehicleForm.features}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, features: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vehicleForm.isCourtesyLoaner}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          isCourtesyLoaner: e.target.checked,
                        })
                      }
                      className="w-4 h-4 rounded text-blue-600"
                    />
                    <span>Eligible as Discounted Repair Courtesy Loaner Car</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsVehicleFormOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingVehicle ? 'Save Changes' : 'Add Vehicle to Fleet'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Fleet Cards Grid */}
          {filteredFleet.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white border border-slate-200 text-center space-y-2">
              <Car className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                No fleet vehicles found
              </p>
              <button
                type="button"
                onClick={openCreateVehicleForm}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
              >
                + Add Your First Fleet Vehicle
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredFleet.map((v) => {
                const milesLeft = Math.max(
                  0,
                  Number(v.nextServiceMileage || 20000) - Number(v.mileage || 0)
                );
                const servicePct = Math.min(
                  100,
                  Math.round(
                    (Number(v.mileage || 0) / Math.max(1, Number(v.nextServiceMileage || 20000))) *
                      100
                  )
                );

                return (
                  <div
                    key={v._id}
                    className="rounded-2xl bg-white border border-slate-200 shadow-card overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                        <img
                          src={v.image || '/images/car-sedan.jpg'}
                          alt={`${v.year} ${v.make} ${v.model}`}
                          className="w-full h-full object-cover"
                        />
                        <span
                          className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-md border text-[10px] font-bold uppercase ${
                            STATUS_BADGE[v.status] || STATUS_BADGE.available
                          }`}
                        >
                          {v.status.replace('_', ' ')}
                        </span>
                        <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-slate-950/75 text-white font-mono text-[10px] font-bold">
                          {v.licensePlate}
                        </span>
                      </div>

                      <div className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-semibold text-blue-600">
                              {v.category} • {v.fuelType}
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">
                              {v.year} {v.make} {v.model}
                            </h3>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-base font-bold font-mono text-slate-900">
                              ${v.dailyRate}
                              <span className="text-[10px] text-slate-400 font-normal">/d</span>
                            </span>
                          </div>
                        </div>

                        {/* Fuel & Service Interval Gauges */}
                        <div className="space-y-2 text-[11px]">
                          <div>
                            <div className="flex justify-between text-slate-600 mb-1">
                              <span className="inline-flex items-center gap-1">
                                <Fuel className="w-3 h-3 text-blue-600" />
                                {v.fuelType === 'Electric' ? 'Battery Charge' : 'Fuel Level'}
                              </span>
                              <span className="font-mono font-semibold">{v.fuelLevel}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  v.fuelLevel > 40 ? 'bg-emerald-500' : 'bg-amber-500'
                                }`}
                                style={{ width: `${v.fuelLevel}%` }}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-slate-600 mb-1">
                              <span className="inline-flex items-center gap-1">
                                <Gauge className="w-3 h-3 text-indigo-600" />
                                {Number(v.mileage).toLocaleString()} mi
                              </span>
                              <span
                                className={`font-mono font-semibold ${
                                  milesLeft <= 1000 ? 'text-rose-600' : 'text-slate-500'
                                }`}
                              >
                                {milesLeft.toLocaleString()} mi to service
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  milesLeft <= 1000 ? 'bg-rose-500' : 'bg-blue-600'
                                }`}
                                style={{ width: `${servicePct}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-500 line-clamp-2">
                          {v.conditionNotes}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex items-center gap-1.5">
                        {v.status !== 'in_maintenance' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setMaintVehicle(v);
                              setMaintForm({
                                serviceName: `Fleet Service (${v.licensePlate}) — Multi-Point & Oil`,
                                estimatedCost: 115,
                                bayAssigned: 'Bay 1',
                                assignedTechnician: 'Lead Fleet Tech',
                                notes: `Current odometer ${v.mileage} mi.`,
                              });
                            }}
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            <span>Send to Repair Bay</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/vehicles/${v._id}`, {
                                method: 'PUT',
                                body: JSON.stringify({ status: 'available' }),
                              });
                              showToast(`${v.make} ${v.model} returned to Available fleet.`);
                              refreshEverything();
                            }}
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Mark Ready</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditVehicleForm(v)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                          title="Edit Vehicle"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === v._id ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteVehicle(v)}
                            className="px-2 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                          >
                            Confirm?
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(v._id)}
                            className="p-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 text-slate-500 hover:text-rose-600"
                            title="Delete Vehicle"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* =====================================================================
          TAB 4: RENTAL RESERVATIONS & PICKUP/RETURN DISPATCH
          ===================================================================== */}
      {activeTab === 'rentals' && (
        <div className="space-y-5">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              { label: 'Active Out', val: rentalsData.summary.activeCount || 0, tone: 'text-emerald-700' },
              { label: 'Ready for Pickup', val: rentalsData.summary.confirmedCount || 0, tone: 'text-blue-700' },
              { label: 'Overdue', val: rentalsData.summary.overdueCount || 0, tone: 'text-rose-600' },
              { label: 'Completed Trips', val: rentalsData.summary.returnedCount || 0, tone: 'text-slate-800' },
              {
                label: 'Rental Revenue',
                val: `$${Number(rentalsData.summary.totalRevenue || 0).toFixed(0)}`,
                tone: 'text-slate-900 font-mono',
              },
            ].map((k) => (
              <div
                key={k.label}
                className="p-4 rounded-2xl bg-white border border-slate-200 shadow-card"
              >
                <span className="text-[11px] text-slate-500 block">{k.label}</span>
                <span className={`text-xl font-bold mt-0.5 block tabular-nums ${k.tone}`}>
                  {k.val}
                </span>
              </div>
            ))}
          </div>

          {/* Search & Status Filter */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-card overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={rentalSearch}
                  onChange={(e) => setRentalSearch(e.target.value)}
                  placeholder="Search rental code (RNT-...), renter, DL#, vehicle, plate..."
                  className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-xs focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {['all', 'confirmed', 'active', 'overdue', 'returned', 'cancelled'].map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setRentalStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                        rentalStatusFilter === st
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
            </div>

            {filteredRentals.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No rental reservations match your search.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredRentals.map((r) => (
                  <div
                    key={r._id}
                    className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-slate-50/70"
                  >
                    <div className="flex flex-col sm:flex-row gap-4 flex-1 min-w-0">
                      <img
                        src={r.vehicleSnapshot?.image || '/images/car-sedan.jpg'}
                        alt={r.vehicleSnapshot?.model}
                        className="w-full sm:w-36 h-24 rounded-xl object-cover shrink-0 bg-slate-100"
                      />
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-xs font-bold text-slate-800">
                            {r.rentalCode}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${
                              STATUS_BADGE[r.status] || STATUS_BADGE.confirmed
                            }`}
                          >
                            {r.status}
                          </span>
                          {r.linkedRepairBookingId && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                              Repair Courtesy Loaner
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm font-bold text-slate-900">
                          {r.vehicleSnapshot?.year} {r.vehicleSnapshot?.make}{' '}
                          {r.vehicleSnapshot?.model}{' '}
                          <span className="font-mono text-xs text-slate-500">
                            ({r.vehicleSnapshot?.licensePlate})
                          </span>
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="font-semibold text-slate-900">
                            {r.customerName}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            DL: {r.driverLicenseNumber || 'Verify at desk'}
                          </span>
                          <span>
                            {r.pickupDate} → {r.returnDate} ({r.days}d)
                          </span>
                        </div>

                        {r.returnInspection?.damageReported && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">
                            <AlertTriangle className="w-3 h-3" />
                            <span>
                              Damage Reported • Fee: ${Number(r.damageFee || 0).toFixed(2)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row xl:flex-col items-start sm:items-center xl:items-end justify-between gap-2.5 shrink-0 pt-3 xl:pt-0 border-t xl:border-t-0 border-slate-100">
                      <div className="text-left xl:text-right">
                        <span className="text-[11px] text-slate-400 block">
                          Total (Deposit ${r.depositAmount})
                        </span>
                        <span className="text-base font-bold font-mono text-slate-900">
                          ${(Number(r.totalPrice || 0) + Number(r.damageFee || 0)).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(r.status === 'confirmed' || r.status === 'pending') && (
                          <button
                            type="button"
                            onClick={() => {
                              const matchedCar = fleetVehicles.find(
                                (fv) => String(fv._id) === String(r.vehicle)
                              );
                              setCheckoutTarget(r);
                              setCheckoutForm({
                                odometer: matchedCar?.mileage || 12000,
                                fuelLevel: matchedCar?.fuelLevel ?? 100,
                                exteriorCondition: 'Clean — zero visible scratches',
                                notes: '',
                              });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Check Out Keys</span>
                          </button>
                        )}

                        {(r.status === 'active' || r.status === 'overdue') && (
                          <button
                            type="button"
                            onClick={() => {
                              const startOdo = r.pickupInspection?.odometer || 12000;
                              setCheckinTarget(r);
                              setCheckinForm({
                                odometer: Number(startOdo) + 145,
                                fuelLevel: 90,
                                exteriorCondition: 'Returned clean, no damage',
                                damageReported: false,
                                damageFee: 0,
                                autoCreateRepairOrder: true,
                                notes: '',
                              });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>Check In Return</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenInvoice('rental', r)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Agreement</span>
                        </button>

                        {(r.status === 'confirmed' || r.status === 'pending') && (
                          <button
                            type="button"
                            onClick={() => handleCancelRentalOwner(r._id)}
                            className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 text-rose-600 text-xs font-semibold"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: PARTS & SERVICES INVENTORY (SEARCH + LOW STOCK + RESTOCK)
          ===================================================================== */}
      {activeTab === 'inventory' && (
        <div className="space-y-5">
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-3.5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  placeholder="Search services, parts, SKU, supplier..."
                  className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-xs focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openCreateItemForm('service')}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Service</span>
                </button>
                <button
                  type="button"
                  onClick={() => openCreateItemForm('part')}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add OEM Part</span>
                </button>
              </div>
            </div>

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
                  label: `OEM Parts (${
                    catalogItems.filter((i) => i.category === 'part').length
                  })`,
                },
                {
                  id: 'low_stock',
                  label: `Low Stock Alerts (${lowStockCount})`,
                },
              ].map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setInventoryCategoryFilter(tabItem.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    inventoryCategoryFilter === tabItem.id
                      ? tabItem.id === 'low_stock'
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
              className="p-5 rounded-2xl bg-blue-50/50 border border-blue-200 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-blue-200 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  {editingItem
                    ? `Edit ${editingItem.name}`
                    : 'New Service or Replacement Part'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsItemFormOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Item Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={itemForm.name}
                    onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                    placeholder="e.g. Full Synthetic Oil Change"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={itemForm.category}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  >
                    <option value="service">Service</option>
                    <option value="part">Replacement Part</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Price ($ USD) *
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
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sub-Category
                  </label>
                  <select
                    value={itemForm.subCategory}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, subCategory: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  >
                    {[
                      'Maintenance',
                      'Filters & Fluids',
                      'Brakes',
                      'Diagnostics',
                      'Tires & Suspension',
                      'Engine',
                      'Electrical',
                    ].map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={itemForm.sku}
                    onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value })}
                    placeholder="Auto-generated"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {itemForm.category === 'service'
                      ? 'Duration (Mins)'
                      : 'Stock Quantity'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={
                      itemForm.category === 'service'
                        ? itemForm.estimatedDuration
                        : itemForm.stockQuantity
                    }
                    onChange={(e) =>
                      setItemForm(
                        itemForm.category === 'service'
                          ? { ...itemForm, estimatedDuration: e.target.value }
                          : { ...itemForm, stockQuantity: e.target.value }
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Card Image
                  </label>
                  <select
                    value={itemForm.image}
                    onChange={(e) => setItemForm({ ...itemForm, image: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                  >
                    {SERVICE_IMAGES.map((img) => (
                      <option key={img.value} value={img.value}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={itemForm.description}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, description: e.target.value })
                  }
                  placeholder="Included labor, fluids, or OEM part specifications..."
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsItemFormOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingItem ? 'Save Changes' : 'Create Catalog Item'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Inventory Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCatalog.map((item) => (
              <div
                key={item._id}
                className={`rounded-2xl bg-white border shadow-card overflow-hidden flex flex-col sm:flex-row ${
                  item.isLowStock ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200'
                }`}
              >
                <img
                  src={item.image || '/images/service-oil.jpg'}
                  alt={item.name}
                  className="w-full sm:w-32 h-32 sm:h-auto object-cover shrink-0 bg-slate-100"
                />
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                          <span className="text-blue-600 uppercase">{item.category}</span>
                          <span className="text-slate-300">•</span>
                          <span className="font-mono text-slate-500">{item.sku}</span>
                          {item.isLowStock && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                              LOW STOCK
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                          {item.name}
                        </h4>
                      </div>
                      <span className="text-base font-bold font-mono text-slate-900 shrink-0">
                        ${Number(item.price).toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2">
                      {item.description}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs">
                      {item.category === 'part' ? (
                        <>
                          <span className="font-mono font-bold text-slate-800">
                            {item.stockQuantity} qty
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(item._id, -1)}
                            className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-bold"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(item._id, 10)}
                            className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-bold"
                          >
                            +10 Restock
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          {item.estimatedDuration} mins • {item.warrantyMonths}mo warranty
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditItemForm(item)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      {confirmDeleteId === item._id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteCatalogItem(item)}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item._id)}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 text-slate-500 hover:text-rose-600 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 6: HUB PROFILE & MAP COORDINATES
          ===================================================================== */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveProfile}
            className="xl:col-span-5 p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Hub Branding, Services &amp; Coordinates
              </h3>
              <p className="text-xs text-slate-500">
                Customize how customers discover your workshop and rental hub
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hub / Workshop Name
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.workshopName}
                  onChange={(e) => updateProfileField({ workshopName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              {/* Cover Photo Picker */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Hub Showcase Cover Image
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {HUB_IMAGES.map((img) => {
                    const active = profileForm.image === img.value;
                    return (
                      <button
                        key={img.value}
                        type="button"
                        onClick={() => updateProfileField({ image: img.value })}
                        className={`rounded-lg overflow-hidden border-2 aspect-video relative ${
                          active ? 'border-blue-600 ring-2 ring-blue-600/20' : 'border-slate-200'
                        }`}
                      >
                        <img
                          src={img.value}
                          alt={img.label}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Specialty
                  </label>
                  <input
                    type="text"
                    value={profileForm.specialty}
                    onChange={(e) => updateProfileField({ specialty: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Service Bays
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="25"
                    value={profileForm.bayCount}
                    onChange={(e) => updateProfileField({ bayCount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.address}
                    onChange={(e) => updateProfileField({ address: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    City &amp; State
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.city}
                    onChange={(e) => updateProfileField({ city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleGeocodeProfileAddress}
                  disabled={geocodingHub}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 text-[11px] font-semibold transition-colors"
                >
                  <Crosshair className="w-3.5 h-3.5 text-blue-600" />
                  <span>
                    {geocodingHub ? 'Locating Address...' : 'Locate Address on Map'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Operating Hours
                  </label>
                  <input
                    type="text"
                    value={profileForm.openHours}
                    onChange={(e) => updateProfileField({ openHours: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={profileForm.phone}
                    onChange={(e) => updateProfileField({ phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs font-semibold text-slate-700 pt-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileForm.offersRentals}
                    onChange={(e) => updateProfileField({ offersRentals: e.target.checked })}
                    className="rounded text-blue-600"
                  />
                  <span>Offers Vehicle Rentals</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileForm.offersRepairs}
                    onChange={(e) => updateProfileField({ offersRepairs: e.target.checked })}
                    className="rounded text-blue-600"
                  />
                  <span>Offers Repair Bays</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amenities (comma-separated)
                </label>
                <input
                  type="text"
                  value={profileForm.amenitiesText}
                  onChange={(e) => updateProfileField({ amenitiesText: e.target.value })}
                  placeholder="Courtesy Loaner Fleet, Digital DVI, 24/7 Key Drop"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Latitude
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={profileForm.latitude}
                    onChange={(e) => {
                      const val = e.target.value;
                      const pair = parseCoordinatePairString(val);
                      if (pair) {
                        lastValidCoordsRef.current = pair;
                        updateProfileField({ latitude: pair.lat, longitude: pair.lng });
                      } else {
                        if (isValidCoordinates(val, profileForm.longitude)) {
                          lastValidCoordsRef.current = {
                            lat: Number(val),
                            lng: Number(profileForm.longitude),
                          };
                        }
                        updateProfileField({ latitude: val });
                      }
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Longitude
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={profileForm.longitude}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (isValidCoordinates(profileForm.latitude, val)) {
                        lastValidCoordsRef.current = {
                          lat: Number(profileForm.latitude),
                          lng: Number(val),
                        };
                      }
                      updateProfileField({ longitude: val });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hub Description
                </label>
                <textarea
                  rows={3}
                  value={profileForm.description}
                  onChange={(e) => updateProfileField({ description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center justify-center gap-2"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Hub Profile &amp; Map Location</span>
              </button>
            </div>
          </form>

          <div className="xl:col-span-7 space-y-2">
            <LocalityMap
              workshops={workshops}
              selectedWorkshopId={workshopId}
              pickerMode={true}
              pickerCoords={
                isValidCoordinates(profileForm.latitude, profileForm.longitude)
                  ? {
                      lat: Number(profileForm.latitude),
                      lng: Number(profileForm.longitude),
                    }
                  : lastValidCoordsRef.current
              }
              onPickCoordinates={(coords) => {
                if (isValidCoordinates(coords?.lat, coords?.lng)) {
                  lastValidCoordsRef.current = {
                    lat: Number(coords.lat),
                    lng: Number(coords.lng),
                  };
                  updateProfileField({
                    latitude: coords.lat,
                    longitude: coords.lng,
                  });
                }
              }}
              onAddressResolved={(resolved) => {
                if (!resolved) return;
                updateProfileField((prev) => ({
                  ...prev,
                  address: prev.address?.trim() ? prev.address : resolved.street || prev.address,
                  city: prev.city?.trim() ? prev.city : resolved.cityLine || prev.city,
                }));
              }}
            />
            <p className="text-xs text-slate-500">
              Search an address, click anywhere on the map, or drag the pin to set your exact
              workshop &amp; rental pickup coordinates, then click &ldquo;Save Hub Profile&rdquo;.
            </p>
          </div>
        </div>
      )}

      {/* =====================================================================
          OPERATIONAL MODALS (WALK-IN ORDER, DVI & ESTIMATE, DISPATCH, CHECKOUT/IN)
          ===================================================================== */}

      {/* 1. Walk-In / Manual Work Order Modal */}
      {isNewOrderOpen && (
        <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-floating overflow-hidden my-6">
            <div className="px-5 py-4 bg-obsidian-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandLogo variant="mark" size="xs" />
                <h3 className="text-sm font-display font-bold">Create Walk-In / Manual Work Order</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewOrderOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateWalkInOrder} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newOrderForm.customerName}
                  onChange={(e) =>
                    setNewOrderForm({ ...newOrderForm, customerName: e.target.value })
                  }
                  placeholder="Customer Name *"
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <input
                  type="tel"
                  value={newOrderForm.customerPhone}
                  onChange={(e) =>
                    setNewOrderForm({ ...newOrderForm, customerPhone: e.target.value })
                  }
                  placeholder="Customer Phone"
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  required
                  value={newOrderForm.make}
                  onChange={(e) =>
                    setNewOrderForm({ ...newOrderForm, make: e.target.value })
                  }
                  placeholder="Make *"
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <input
                  type="text"
                  required
                  value={newOrderForm.model}
                  onChange={(e) =>
                    setNewOrderForm({ ...newOrderForm, model: e.target.value })
                  }
                  placeholder="Model *"
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <input
                  type="number"
                  value={newOrderForm.year}
                  onChange={(e) =>
                    setNewOrderForm({ ...newOrderForm, year: e.target.value })
                  }
                  placeholder="Year"
                  className="px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
                <input
                  type="text"
                  value={newOrderForm.licensePlate}
                  onChange={(e) =>
                    setNewOrderForm({ ...newOrderForm, licensePlate: e.target.value })
                  }
                  placeholder="Plate"
                  className="px-3 py-2 rounded-lg border border-slate-300 font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Primary Service / Part
                </label>
                <select
                  value={newOrderForm.selectedItemId}
                  onChange={(e) =>
                    setNewOrderForm({ ...newOrderForm, selectedItemId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  {catalogItems.map((it) => (
                    <option key={it._id} value={it._id}>
                      {it.name} — ${Number(it.price).toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  value={newOrderForm.scheduledDate}
                  onChange={(e) =>
                    setNewOrderForm({ ...newOrderForm, scheduledDate: e.target.value })
                  }
                  className="px-2.5 py-2 rounded-lg border border-slate-300 font-mono"
                />
                <select
                  value={newOrderForm.timeSlot}
                  onChange={(e) =>
                    setNewOrderForm({ ...newOrderForm, timeSlot: e.target.value })
                  }
                  className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                >
                  {[
                    '08:30 AM',
                    '09:00 AM',
                    '10:30 AM',
                    '11:00 AM',
                    '01:00 PM',
                    '02:30 PM',
                    '04:00 PM',
                  ].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newOrderForm.assignedTechnician}
                  onChange={(e) =>
                    setNewOrderForm({
                      ...newOrderForm,
                      assignedTechnician: e.target.value,
                    })
                  }
                  placeholder="Technician"
                  className="px-2.5 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <input
                type="text"
                value={newOrderForm.notes}
                onChange={(e) =>
                  setNewOrderForm({ ...newOrderForm, notes: e.target.value })
                }
                placeholder="Customer concern / intake notes..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewOrderOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold"
                >
                  Create Work Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Digital Vehicle Inspection (DVI) & Additional Estimate Modal */}
      {dviBooking && (
        <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-floating overflow-hidden my-6">
            <div className="px-5 py-4 bg-obsidian-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandLogo variant="mark" size="xs" />
                <div>
                  <h3 className="text-sm font-display font-bold">
                    Digital Vehicle Inspection &amp; Estimate — {dviBooking.bookingCode}
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {dviBooking.vehicleDetails?.year} {dviBooking.vehicleDetails?.make}{' '}
                    {dviBooking.vehicleDetails?.model} • {dviBooking.customerName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDviBooking(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={handleSaveDvi}
              className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Assigned Technician
                  </label>
                  <input
                    type="text"
                    value={dviTechName}
                    onChange={(e) => setDviTechName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Technician Notes (visible to customer)
                  </label>
                  <input
                    type="text"
                    value={dviMechanicNotes}
                    onChange={(e) => setDviMechanicNotes(e.target.value)}
                    placeholder="Notes from lift inspection..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-slate-900">
                  Multi-Point Inspection Checklist
                </div>
                {dviChecklist.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                  >
                    <span className="sm:col-span-4 font-semibold text-slate-800">
                      {row.area}
                    </span>
                    <select
                      value={row.status}
                      onChange={(e) => {
                        const next = [...dviChecklist];
                        next[idx].status = e.target.value;
                        setDviChecklist(next);
                      }}
                      className="sm:col-span-3 px-2 py-1.5 rounded-lg bg-white border border-slate-300 font-semibold"
                    >
                      <option value="pass">Pass (OK)</option>
                      <option value="attention">Attention</option>
                      <option value="fail">Fail / Urgent</option>
                    </select>
                    <input
                      type="text"
                      value={row.notes}
                      onChange={(e) => {
                        const next = [...dviChecklist];
                        next[idx].notes = e.target.value;
                        setDviChecklist(next);
                      }}
                      placeholder="Findings..."
                      className="sm:col-span-5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300"
                    />
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                <div className="font-bold text-amber-950">
                  Optional: Send Additional Work Estimate for Customer Approval
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={dviEstimateDesc}
                    onChange={(e) => setDviEstimateDesc(e.target.value)}
                    placeholder="Recommended work (e.g., Rear Brake Pads + Flush)"
                    className="sm:col-span-3 px-3 py-2 rounded-lg bg-white border border-amber-300"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={dviEstimateAmount}
                    onChange={(e) => setDviEstimateAmount(e.target.value)}
                    placeholder="Price ($)"
                    className="px-3 py-2 rounded-lg bg-white border border-amber-300 font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDviBooking(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  Save Inspection &amp; Notify Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Dispatch Fleet Vehicle to Repair Bay Modal */}
      {maintVehicle && (
        <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-floating overflow-hidden">
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Send Fleet Vehicle to Repair Bay</h3>
                <p className="text-[11px] text-slate-300">
                  {maintVehicle.year} {maintVehicle.make} {maintVehicle.model} (
                  {maintVehicle.licensePlate})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMaintVehicle(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleDispatchToRepair} className="p-5 space-y-3.5 text-xs">
              <p className="text-slate-600">
                This will mark the vehicle <strong>In Maintenance</strong> (blocking conflicting
                rentals) and create a linked repair work order. Marking that order Complete will
                automatically release the vehicle back to <strong>Available</strong>!
              </p>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Maintenance Work Description
                </label>
                <input
                  type="text"
                  required
                  value={maintForm.serviceName}
                  onChange={(e) =>
                    setMaintForm({ ...maintForm, serviceName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bay</label>
                  <select
                    value={maintForm.bayAssigned}
                    onChange={(e) =>
                      setMaintForm({ ...maintForm, bayAssigned: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    {Array.from(
                      { length: activeWorkshop?.bayCount || 5 },
                      (_, i) => `Bay ${i + 1}`
                    ).map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Est. Cost ($)
                  </label>
                  <input
                    type="number"
                    value={maintForm.estimatedCost}
                    onChange={(e) =>
                      setMaintForm({ ...maintForm, estimatedCost: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tech</label>
                  <input
                    type="text"
                    value={maintForm.assignedTechnician}
                    onChange={(e) =>
                      setMaintForm({
                        ...maintForm,
                        assignedTechnician: e.target.value,
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>
              <input
                type="text"
                value={maintForm.notes}
                onChange={(e) => setMaintForm({ ...maintForm, notes: e.target.value })}
                placeholder="Maintenance notes..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMaintVehicle(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                >
                  Dispatch to Bay
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Rental Pickup Check-Out Modal */}
      {checkoutTarget && (
        <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-floating overflow-hidden">
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">
                  Pickup Inspection &amp; Key Check-Out ({checkoutTarget.rentalCode})
                </h3>
                <p className="text-[11px] text-slate-300">
                  {checkoutTarget.customerName} • {checkoutTarget.vehicleSnapshot?.year}{' '}
                  {checkoutTarget.vehicleSnapshot?.make} {checkoutTarget.vehicleSnapshot?.model}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutTarget(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCheckoutSubmit} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Starting Odometer (mi)
                  </label>
                  <input
                    type="number"
                    required
                    value={checkoutForm.odometer}
                    onChange={(e) =>
                      setCheckoutForm({ ...checkoutForm, odometer: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Fuel / Charge Level (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={checkoutForm.fuelLevel}
                    onChange={(e) =>
                      setCheckoutForm({ ...checkoutForm, fuelLevel: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Walkaround Exterior Condition
                </label>
                <input
                  type="text"
                  required
                  value={checkoutForm.exteriorCondition}
                  onChange={(e) =>
                    setCheckoutForm({
                      ...checkoutForm,
                      exteriorCondition: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <input
                type="text"
                value={checkoutForm.notes}
                onChange={(e) =>
                  setCheckoutForm({ ...checkoutForm, notes: e.target.value })
                }
                placeholder="Optional handoff notes (EZ-Pass #, spare key, etc.)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCheckoutTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  Complete Check-Out
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Rental Return Check-In & Damage Assessment Modal */}
      {checkinTarget && (
        <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-floating overflow-hidden">
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">
                  Return Check-In Inspection ({checkinTarget.rentalCode})
                </h3>
                <p className="text-[11px] text-slate-300">
                  {checkinTarget.vehicleSnapshot?.year} {checkinTarget.vehicleSnapshot?.make}{' '}
                  {checkinTarget.vehicleSnapshot?.model} ({checkinTarget.vehicleSnapshot?.licensePlate})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckinTarget(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCheckinSubmit} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Return Odometer (mi)
                  </label>
                  <input
                    type="number"
                    required
                    value={checkinForm.odometer}
                    onChange={(e) =>
                      setCheckinForm({ ...checkinForm, odometer: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Return Fuel / Charge (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={checkinForm.fuelLevel}
                    onChange={(e) =>
                      setCheckinForm({ ...checkinForm, fuelLevel: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Return Condition Assessment
                </label>
                <input
                  type="text"
                  required
                  value={checkinForm.exteriorCondition}
                  onChange={(e) =>
                    setCheckinForm({
                      ...checkinForm,
                      exteriorCondition: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2.5">
                <label className="flex items-center gap-2 font-bold text-rose-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checkinForm.damageReported}
                    onChange={(e) =>
                      setCheckinForm({
                        ...checkinForm,
                        damageReported: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded text-rose-600"
                  />
                  <span>Report New Damage or Mechanical Issue</span>
                </label>

                {checkinForm.damageReported && (
                  <div className="space-y-2 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-rose-800 mb-1">
                        Assessed Damage / Repair Fee ($)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={checkinForm.damageFee}
                        onChange={(e) =>
                          setCheckinForm({
                            ...checkinForm,
                            damageFee: e.target.value,
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-white border border-rose-300 font-mono"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-[11px] font-semibold text-rose-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checkinForm.autoCreateRepairOrder}
                        onChange={(e) =>
                          setCheckinForm({
                            ...checkinForm,
                            autoCreateRepairOrder: e.target.checked,
                          })
                        }
                        className="rounded text-rose-600"
                      />
                      <span>
                        Auto-create Repair Work Order &amp; send vehicle directly to Repair Bay
                      </span>
                    </label>
                  </div>
                )}
              </div>

              <input
                type="text"
                value={checkinForm.notes}
                onChange={(e) =>
                  setCheckinForm({ ...checkinForm, notes: e.target.value })
                }
                placeholder="Check-in notes / deposit release details..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCheckinTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Complete Return Check-In
                </button>
              </div>
            </form>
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
        currentUser={{
          _id: workshopId,
          name: activeWorkshop?.workshopName || activeWorkshop?.ownerName || 'Workshop Hub',
          role: 'business_owner',
        }}
        isSocketConnected={isSocketConnected}
      />
    </div>
  );
}
