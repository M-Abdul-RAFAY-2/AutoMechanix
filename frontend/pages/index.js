import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Navbar from '@/components/Navbar';
import AuthModal from '@/components/AuthModal';
import CustomerPortal from '@/components/CustomerPortal';
import OwnerPortal from '@/components/OwnerPortal';
import BookingModal from '@/components/BookingModal';
import RentalBookingModal from '@/components/RentalBookingModal';
import { InvoiceModal, ReviewModal } from '@/components/InvoiceReviewModal';
import { apiRequest } from '@/components/apiClient';
import { connectSocket, disconnectSocket } from '@/components/socketClient';
import {
  detectCurrentLocation,
  isValidCoordinates,
  reverseGeocodeCoords,
} from '@/components/locationUtils';

const CUSTOMER_TAB_META = {
  discover: {
    title: 'Dashboard & Hub Discovery',
    subtitle: 'Locate verified rental fleets and certified repair bays nearby',
  },
  rentals: {
    title: 'Rent a Vehicle',
    subtitle: 'Compare daily & weekly rates across inspected sedans, SUVs, EVs, trucks & vans',
  },
  catalog: {
    title: 'Repair Services & OEM Parts',
    subtitle: 'Transparent upfront pricing for certified maintenance and genuine parts',
  },
  'my-bookings': {
    title: 'My Rentals & Repairs',
    subtitle: 'Track live work orders, digital inspections, extensions, invoices & reviews',
  },
  garage: {
    title: 'My Garage & Driver Profile',
    subtitle: 'Manage personal vehicles and verified license credentials',
  },
};

const OWNER_TAB_META = {
  overview: {
    title: 'Operations Overview',
    subtitle: 'Live revenue split, service bay lift board, fleet utilization & alerts',
  },
  bookings: {
    title: 'Repair Work Orders',
    subtitle: 'Daily schedule, bay assignment, digital vehicle inspections & estimates',
  },
  fleet: {
    title: 'Rental Fleet Management',
    subtitle: 'Manage vehicles, pricing, mileage intervals & 1-click bay maintenance dispatch',
  },
  rentals: {
    title: 'Rental Reservations & Dispatch',
    subtitle: 'Handle pickup check-outs, return inspections, damage logs & agreements',
  },
  inventory: {
    title: 'Parts & Services Inventory',
    subtitle: 'Pricing catalog, low-stock alerts & instant stock restocking',
  },
  profile: {
    title: 'Hub Profile & Map Pin',
    subtitle: 'Configure workshop details, cover imagery, amenities & coordinates',
  },
};

export default function HomePage() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isSocketConnected, setIsSocketConnected] = useState(false);

  // Role-specific sidebar tabs
  const [customerTab, setCustomerTab] = useState('discover');
  const [ownerTab, setOwnerTab] = useState('overview');

  // Shared live datasets
  const [workshops, setWorkshops] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [allCatalogItems, setAllCatalogItems] = useState([]);
  const [customerBookings, setCustomerBookings] = useState([]);
  const [customerRentals, setCustomerRentals] = useState([]);
  const [ownerAlerts, setOwnerAlerts] = useState([]);
  const [unreadChatByBooking, setUnreadChatByBooking] = useState({});
  const [openChatRequest, setOpenChatRequest] = useState(null);
  const activeChatBookingIdRef = useRef('');

  // Spatial & Cross-tab filters
  const [userLocation, setUserLocation] = useState(null);
  const [userLocationAddress, setUserLocationAddress] = useState('');
  const [radiusKm, setRadiusKm] = useState(0);
  const [selectedWorkshopId, setSelectedWorkshopId] = useState('');
  const [catalogWorkshopFilter, setCatalogWorkshopFilter] = useState('all');
  const [rentalWorkshopFilter, setRentalWorkshopFilter] = useState('all');

  const userLocationRef = useRef(userLocation);
  userLocationRef.current = userLocation;
  const userLocationAddressRef = useRef(userLocationAddress);
  userLocationAddressRef.current = userLocationAddress;

  // Global search jump hint
  const [externalSearchHint, setExternalSearchHint] = useState(null);

  // Owner quick-action triggers from sticky header/sidebar
  const [triggerNewWorkOrder, setTriggerNewWorkOrder] = useState(0);
  const [triggerNewVehicle, setTriggerNewVehicle] = useState(0);

  // Modals State
  const [isRepairModalOpen, setIsRepairModalOpen] = useState(false);
  const [repairModalCtx, setRepairModalCtx] = useState({
    workshopId: '',
    serviceItem: null,
    vehicle: null,
  });

  const [isRentalModalOpen, setIsRentalModalOpen] = useState(false);
  const [rentalModalCtx, setRentalModalCtx] = useState({
    vehicle: null,
    pickupDate: '',
    returnDate: '',
  });

  const [invoiceModalState, setInvoiceModalState] = useState({
    isOpen: false,
    type: 'repair',
    record: null,
  });

  const [reviewModalState, setReviewModalState] = useState({
    isOpen: false,
    target: null,
  });

  // Restore authenticated JWT session on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('automechanix_demo_user');
    }

    const token =
      typeof window !== 'undefined'
        ? window.localStorage.getItem('automechanix_token')
        : null;
    if (!token || token === 'prototype-demo-token') {
      if (typeof window !== 'undefined' && token === 'prototype-demo-token') {
        window.localStorage.removeItem('automechanix_token');
      }
      setAuthChecked(true);
      return;
    }
    apiRequest('/auth/me')
      .then((res) => {
        if (res.user) setCurrentUser(res.user);
      })
      .catch(() => {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem('automechanix_token');
        }
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const loadMarketplaceData = useCallback(async () => {
    if (!currentUser) return;
    try {
      const isOwnerRole = currentUser.role === 'business_owner';
      const hasValidLoc = isValidCoordinates(userLocation?.lat, userLocation?.lng);
      const workshopsEndpoint = hasValidLoc
        ? `/workshops?lat=${encodeURIComponent(userLocation.lat)}&lng=${encodeURIComponent(
            userLocation.lng
          )}${radiusKm > 0 ? `&radiusKm=${radiusKm}` : ''}`
        : '/workshops';

      const promises = [
        apiRequest(workshopsEndpoint),
        apiRequest('/vehicles'),
        apiRequest('/services'),
        apiRequest(
          isOwnerRole
            ? `/bookings?workshopId=${currentUser._id}`
            : `/bookings?customerId=${currentUser._id}`
        ),
        apiRequest(
          isOwnerRole
            ? `/rentals?workshopId=${currentUser._id}`
            : `/rentals?customerId=${currentUser._id}`
        ),
      ];
      if (isOwnerRole) {
        promises.push(apiRequest(`/analytics/owner/${currentUser._id}`));
      }

      const [workshopsRes, vehiclesRes, servicesRes, bookingsRes, rentalsRes, analyticsRes] =
        await Promise.all(promises);

      const fetchedWorkshops = workshopsRes.workshops || [];
      setWorkshops(fetchedWorkshops);

      if (fetchedWorkshops.length > 0) {
        setSelectedWorkshopId((prev) =>
          prev && fetchedWorkshops.some((w) => String(w._id) === String(prev))
            ? prev
            : fetchedWorkshops[0]._id
        );
      }

      setVehicles(vehiclesRes.vehicles || []);
      setAllCatalogItems(servicesRes.items || []);
      setCustomerBookings(bookingsRes.bookings || []);
      setCustomerRentals(rentalsRes.rentals || []);
      if (analyticsRes?.analytics?.alerts) {
        setOwnerAlerts(analyticsRes.analytics.alerts);
      }
    } catch (err) {
      console.error('Failed to load workspace data:', err);
    }
  }, [currentUser, userLocation?.lat, userLocation?.lng, radiusKm]);

  const loadMarketplaceDataRef = useRef(loadMarketplaceData);
  loadMarketplaceDataRef.current = loadMarketplaceData;

  // Connect Socket.IO whenever an authenticated user is active
  useEffect(() => {
    if (!currentUser) {
      disconnectSocket();
      setIsSocketConnected(false);
      return;
    }

    const socket = connectSocket({
      userId: currentUser._id,
      workshopId: currentUser.role === 'business_owner' ? currentUser._id : '',
    });

    if (!socket) return;

    const handleConnect = () => {
      setIsSocketConnected(true);
      socket.emit('room:join', {
        userId: currentUser._id,
        workshopId: currentUser.role === 'business_owner' ? currentUser._id : '',
      });
    };
    const handleDisconnect = () => setIsSocketConnected(false);
    const handleLiveCatalogSync = () => {
      loadMarketplaceDataRef.current?.();
    };
    const handleIncomingChatNotification = (msg) => {
      if (!msg || !msg.bookingId) return;
      const bKey = String(msg.bookingId);
      const isOwnerRole = currentUser.role === 'business_owner';
      if (isOwnerRole) {
        if (msg.senderRole !== 'customer') return;
        if (msg.workshopId && String(msg.workshopId) !== String(currentUser._id)) return;
      } else {
        if (msg.senderRole !== 'business_owner') return;
        if (msg.customerId && String(msg.customerId) !== String(currentUser._id)) return;
      }

      if (activeChatBookingIdRef.current === bKey) {
        if (typeof window !== 'undefined') {
          try {
            const storageKey = `automechanix_chat_read_${currentUser._id}`;
            const raw = window.localStorage.getItem(storageKey);
            const map = raw ? JSON.parse(raw) : {};
            map[bKey] = new Date().toISOString();
            window.localStorage.setItem(storageKey, JSON.stringify(map));
          } catch {
            // Ignore localStorage error
          }
        }
        return;
      }

      setUnreadChatByBooking((prev) => {
        const existing = prev[bKey] || {
          count: 0,
          bookingId: bKey,
          bookingCode: msg.bookingCode || '',
          senderName: msg.senderName || (isOwnerRole ? 'Customer' : 'Workshop Hub'),
          lastText: '',
          lastTimestamp: '',
          seenIds: {},
        };
        if (msg.id && existing.seenIds?.[msg.id]) {
          return prev;
        }
        return {
          ...prev,
          [bKey]: {
            ...existing,
            count: existing.count + 1,
            bookingCode: msg.bookingCode || existing.bookingCode,
            senderName: msg.senderName || existing.senderName,
            lastText: msg.text || existing.lastText,
            lastTimestamp: msg.timestamp || new Date().toISOString(),
            seenIds: {
              ...(existing.seenIds || {}),
              ...(msg.id ? { [msg.id]: true } : {}),
            },
          },
        };
      });
    };

    setIsSocketConnected(Boolean(socket.connected));
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('workshop:created', handleLiveCatalogSync);
    socket.on('workshop:updated', handleLiveCatalogSync);
    socket.on('service:updated', handleLiveCatalogSync);
    socket.on('booking:message', handleIncomingChatNotification);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('workshop:created', handleLiveCatalogSync);
      socket.off('workshop:updated', handleLiveCatalogSync);
      socket.off('service:updated', handleLiveCatalogSync);
      socket.off('booking:message', handleIncomingChatNotification);
    };
  }, [currentUser?._id, currentUser?.role]);

  // Hydrate unread chat counters from persisted booking messages
  useEffect(() => {
    if (!currentUser?._id || !Array.isArray(customerBookings) || customerBookings.length === 0) {
      return;
    }
    const isOwnerRole = currentUser.role === 'business_owner';
    const expectedSenderRole = isOwnerRole ? 'customer' : 'business_owner';

    let readMap = {};
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(`automechanix_chat_read_${currentUser._id}`);
        if (raw) readMap = JSON.parse(raw) || {};
      } catch {
        readMap = {};
      }
    }

    setUnreadChatByBooking((prev) => {
      let changed = false;
      const next = { ...prev };

      customerBookings.forEach((b) => {
        const bKey = String(b._id || '');
        if (!bKey || activeChatBookingIdRef.current === bKey) return;
        const msgs = Array.isArray(b.messages) ? b.messages : [];
        if (msgs.length === 0) return;

        const lastReadIso = readMap[bKey] || '';
        const lastReadMs = lastReadIso ? new Date(lastReadIso).getTime() : 0;

        const unreadMsgs = msgs.filter((m) => {
          if (!m || m.senderRole !== expectedSenderRole) return false;
          if (!lastReadMs) return true;
          const mMs = m.timestamp ? new Date(m.timestamp).getTime() : 0;
          return mMs > lastReadMs;
        });

        if (unreadMsgs.length === 0) return;

        const existing = next[bKey] || {
          count: 0,
          bookingId: bKey,
          bookingCode: b.bookingCode || '',
          senderName: '',
          lastText: '',
          lastTimestamp: '',
          seenIds: {},
        };

        const seenIds = { ...(existing.seenIds || {}) };
        let added = 0;
        let latest = null;
        unreadMsgs.forEach((m) => {
          if (m.id && !seenIds[m.id]) {
            seenIds[m.id] = true;
            added += 1;
          }
          latest = m;
        });

        if (added > 0) {
          changed = true;
          next[bKey] = {
            ...existing,
            count: existing.count + added,
            bookingCode: b.bookingCode || existing.bookingCode,
            senderName:
              latest?.senderName ||
              existing.senderName ||
              (isOwnerRole ? b.customerName : b.workshopName),
            lastText: latest?.text || existing.lastText,
            lastTimestamp: latest?.timestamp || existing.lastTimestamp,
            seenIds,
          };
        }
      });

      return changed ? next : prev;
    });
  }, [currentUser?._id, currentUser?.role, customerBookings]);

  const markBookingChatRead = useCallback(
    (bookingId) => {
      if (!bookingId) return;
      const bKey = String(bookingId);
      activeChatBookingIdRef.current = bKey;
      if (typeof window !== 'undefined' && currentUser?._id) {
        try {
          const storageKey = `automechanix_chat_read_${currentUser._id}`;
          const raw = window.localStorage.getItem(storageKey);
          const map = raw ? JSON.parse(raw) : {};
          map[bKey] = new Date().toISOString();
          window.localStorage.setItem(storageKey, JSON.stringify(map));
        } catch {
          // Ignore localStorage error
        }
      }
      setUnreadChatByBooking((prev) => {
        if (!prev[bKey]) return prev;
        const next = { ...prev };
        delete next[bKey];
        return next;
      });
    },
    [currentUser?._id]
  );

  const handleChatClosed = useCallback(() => {
    const prevId = activeChatBookingIdRef.current;
    activeChatBookingIdRef.current = '';
    if (prevId && typeof window !== 'undefined' && currentUser?._id) {
      try {
        const storageKey = `automechanix_chat_read_${currentUser._id}`;
        const raw = window.localStorage.getItem(storageKey);
        const map = raw ? JSON.parse(raw) : {};
        map[prevId] = new Date().toISOString();
        window.localStorage.setItem(storageKey, JSON.stringify(map));
      } catch {
        // Ignore localStorage error
      }
    }
  }, [currentUser?._id]);

  // Resilient fallback sync on tab focus or when WebSocket is disconnected
  useEffect(() => {
    if (!currentUser) return undefined;

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadMarketplaceDataRef.current?.();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    let intervalId = null;
    if (!isSocketConnected) {
      intervalId = setInterval(() => {
        loadMarketplaceDataRef.current?.();
      }, 15000);
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      if (intervalId) clearInterval(intervalId);
    };
  }, [currentUser?._id, isSocketConnected]);

  // Detect real customer location on sign-in / sign-up (never default to New York)
  useEffect(() => {
    if (!currentUser || currentUser.role === 'business_owner') return undefined;

    let cancelled = false;
    const userIdStr = String(currentUser._id || '');

    const persistLocalCoords = (coords, addressStr = '') => {
      if (typeof window === 'undefined' || !isValidCoordinates(coords?.lat, coords?.lng)) {
        return;
      }
      window.localStorage.setItem(
        'automechanix_user_location',
        JSON.stringify({
          userId: userIdStr,
          lat: Number(coords.lat),
          lng: Number(coords.lng),
          address: addressStr,
        })
      );
    };

    const hydrateLocation = async () => {
      const savedLoc = currentUser.customerLocation;
      if (isValidCoordinates(savedLoc?.latitude, savedLoc?.longitude)) {
        const coords = {
          lat: Number(savedLoc.latitude),
          lng: Number(savedLoc.longitude),
        };
        const initialAddr = savedLoc.address || savedLoc.city || '';
        if (!cancelled) {
          setUserLocation(coords);
          setUserLocationAddress(initialAddr);
          persistLocalCoords(coords, initialAddr);
        }
        if (!initialAddr) {
          const resolved = await reverseGeocodeCoords(coords.lat, coords.lng);
          if (!cancelled && resolved?.formattedAddress) {
            setUserLocationAddress(resolved.formattedAddress);
            persistLocalCoords(coords, resolved.formattedAddress);
          }
        }
        return;
      }

      if (typeof window !== 'undefined') {
        try {
          const rawStored = window.localStorage.getItem('automechanix_user_location');
          if (rawStored) {
            const parsed = JSON.parse(rawStored);
            const matchesUser = !parsed.userId || String(parsed.userId) === userIdStr;
            if (matchesUser && isValidCoordinates(parsed.lat, parsed.lng)) {
              const coords = { lat: Number(parsed.lat), lng: Number(parsed.lng) };
              const storedAddr = parsed.address || '';
              if (!cancelled) {
                setUserLocation(coords);
                setUserLocationAddress(storedAddr);
              }
              if (!storedAddr) {
                const resolved = await reverseGeocodeCoords(coords.lat, coords.lng);
                if (!cancelled && resolved?.formattedAddress) {
                  setUserLocationAddress(resolved.formattedAddress);
                  persistLocalCoords(coords, resolved.formattedAddress);
                }
              }
              return;
            }
          }
        } catch {
          // Ignore invalid localStorage payload
        }
      }

      try {
        const detected = await detectCurrentLocation();
        if (!cancelled && isValidCoordinates(detected.lat, detected.lng)) {
          const coords = { lat: detected.lat, lng: detected.lng };
          const addr = detected.address || detected.city || '';
          setUserLocation(coords);
          setUserLocationAddress(addr);
          persistLocalCoords(coords, addr);
        }
      } catch {
        // Leave userLocation unset rather than forcing New York
      }
    };

    hydrateLocation();
    return () => {
      cancelled = true;
    };
  }, [currentUser?._id, currentUser?.role]);

  const handleUpdateUserLocation = useCallback(
    (coords) => {
      if (!isValidCoordinates(coords?.lat, coords?.lng)) return;
      const nextCoords = { lat: Number(coords.lat), lng: Number(coords.lng) };
      setUserLocation(nextCoords);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(
          'automechanix_user_location',
          JSON.stringify({
            userId: currentUser?._id ? String(currentUser._id) : '',
            lat: nextCoords.lat,
            lng: nextCoords.lng,
            address: userLocationAddressRef.current || '',
          })
        );
      }
    },
    [currentUser?._id]
  );

  const handleUserAddressResolved = useCallback(
    (resolved) => {
      const formatted =
        resolved?.address ||
        resolved?.formattedAddress ||
        resolved?.cityLine ||
        resolved?.city ||
        '';
      if (!formatted) return;
      setUserLocationAddress(formatted);
      const loc =
        isValidCoordinates(resolved?.lat, resolved?.lng)
          ? { lat: Number(resolved.lat), lng: Number(resolved.lng) }
          : userLocationRef.current;
      if (typeof window !== 'undefined' && isValidCoordinates(loc?.lat, loc?.lng)) {
        window.localStorage.setItem(
          'automechanix_user_location',
          JSON.stringify({
            userId: currentUser?._id ? String(currentUser._id) : '',
            lat: Number(loc.lat),
            lng: Number(loc.lng),
            address: formatted,
          })
        );
      }
    },
    [currentUser?._id]
  );

  useEffect(() => {
    loadMarketplaceData();
  }, [loadMarketplaceData]);

  const handleAuthSuccess = (user) => {
    setExternalSearchHint(null);
    setCatalogWorkshopFilter('all');
    setRentalWorkshopFilter('all');
    setUserLocation(null);
    setUserLocationAddress('');
    setUnreadChatByBooking({});
    setOpenChatRequest(null);
    activeChatBookingIdRef.current = '';
    setCurrentUser(user);
    setCustomerTab('discover');
    setOwnerTab('overview');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('automechanix_token');
      window.localStorage.removeItem('automechanix_demo_user');
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    disconnectSocket();
    setIsSocketConnected(false);
    setExternalSearchHint(null);
    setCatalogWorkshopFilter('all');
    setRentalWorkshopFilter('all');
    setUserLocation(null);
    setUserLocationAddress('');
    setUnreadChatByBooking({});
    setOpenChatRequest(null);
    activeChatBookingIdRef.current = '';
    setCurrentUser(null);
    setOwnerAlerts([]);
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [customerTab, ownerTab]);

  const handleOpenRepairBooking = (
    workshopId,
    serviceItem = null,
    vehicle = null
  ) => {
    setRepairModalCtx({
      workshopId: workshopId || selectedWorkshopId || workshops[0]?._id,
      serviceItem,
      vehicle,
    });
    setIsRepairModalOpen(true);
  };

  const handleOpenRentalBooking = (vehicle, pickupDate = '', returnDate = '') => {
    setRentalModalCtx({ vehicle, pickupDate, returnDate });
    setIsRentalModalOpen(true);
  };

  const isOwner = currentUser?.role === 'business_owner';

  // Build Owner-scoped or Customer-scoped Global Live Search Index for Sticky Header
  const globalSearchItems = useMemo(() => {
    if (!currentUser) return [];
    const results = [];
    if (isOwner) {
      const myFleet = vehicles.filter(
        (v) => String(v.workshop) === String(currentUser._id)
      );
      const myCatalog = allCatalogItems.filter(
        (i) => String(i.workshop) === String(currentUser._id)
      );
      customerBookings.forEach((b) => {
        results.push({
          id: `wo-${b._id}`,
          type: 'Work Order',
          tab: 'bookings',
          query: b.bookingCode,
          title: `${b.bookingCode} — ${b.customerName}`,
          subtitle: `${b.vehicleDetails?.year || ''} ${b.vehicleDetails?.make || ''} ${
            b.vehicleDetails?.model || ''
          } • ${b.bayAssigned} (${b.status})`,
          keywords: `${b.vehicleDetails?.licensePlate || ''} ${b.assignedTechnician || ''}`,
        });
      });
      myFleet.forEach((v) => {
        results.push({
          id: `fl-${v._id}`,
          type: 'Fleet',
          tab: 'fleet',
          query: v.licensePlate,
          title: `${v.year} ${v.make} ${v.model} (${v.licensePlate})`,
          subtitle: `${v.category} • $${v.dailyRate}/day • ${v.status}`,
          keywords: `${v.vin || ''} ${v.fuelType}`,
        });
      });
      customerRentals.forEach((r) => {
        results.push({
          id: `rnt-${r._id}`,
          type: 'Rental',
          tab: 'rentals',
          query: r.rentalCode,
          title: `${r.rentalCode} — ${r.customerName}`,
          subtitle: `${r.vehicleSnapshot?.year || ''} ${r.vehicleSnapshot?.make || ''} ${
            r.vehicleSnapshot?.model || ''
          } (${r.pickupDate} → ${r.returnDate})`,
          keywords: `${r.driverLicenseNumber || ''} ${r.vehicleSnapshot?.licensePlate || ''}`,
        });
      });
      myCatalog.forEach((it) => {
        results.push({
          id: `inv-${it._id}`,
          type: it.category === 'part' ? 'Part' : 'Service',
          tab: 'inventory',
          query: it.name,
          title: `${it.name} ($${Number(it.price).toFixed(2)})`,
          subtitle: `${it.sku} • ${it.subCategory}`,
          keywords: `${it.supplier || ''}`,
        });
      });
    } else {
      vehicles.forEach((v) => {
        results.push({
          id: `veh-${v._id}`,
          type: 'Rental',
          tab: 'rentals',
          query: `${v.make} ${v.model}`,
          title: `${v.year} ${v.make} ${v.model} — $${v.dailyRate}/day`,
          subtitle: `${v.category} • ${v.workshopInfo?.workshopName || ''} • ${v.status}`,
          keywords: `${v.fuelType} ${(v.features || []).join(' ')}`,
        });
      });
      workshops.forEach((w) => {
        results.push({
          id: `hub-${w._id}`,
          type: 'Hub',
          tab: 'discover',
          query: w.workshopName,
          workshopId: w._id,
          title: w.workshopName,
          subtitle: `${w.address}, ${w.city} • ${w.specialty}`,
          keywords: (w.amenities || []).join(' '),
        });
      });
      allCatalogItems.forEach((it) => {
        results.push({
          id: `srv-${it._id}`,
          type: it.category === 'part' ? 'Part' : 'Service',
          tab: 'catalog',
          query: it.name,
          title: `${it.name} — $${Number(it.price).toFixed(2)}`,
          subtitle: `${it.workshopInfo?.workshopName || ''} • ${it.subCategory}`,
          keywords: `${it.sku || ''} ${it.description || ''}`,
        });
      });
      customerBookings.forEach((b) => {
        results.push({
          id: `myb-${b._id}`,
          type: 'My Repair',
          tab: 'my-bookings',
          query: b.bookingCode,
          title: `${b.bookingCode} — ${b.workshopName}`,
          subtitle: `${b.scheduledDate} at ${b.timeSlot} (${b.status})`,
          keywords: b.vehicleDetails?.licensePlate || '',
        });
      });
      customerRentals.forEach((r) => {
        results.push({
          id: `myr-${r._id}`,
          type: 'My Rental',
          tab: 'my-bookings',
          query: r.rentalCode,
          title: `${r.rentalCode} — ${r.vehicleSnapshot?.make} ${r.vehicleSnapshot?.model}`,
          subtitle: `${r.pickupDate} → ${r.returnDate} (${r.status})`,
          keywords: r.vehicleSnapshot?.licensePlate || '',
        });
      });
    }
    return results;
  }, [currentUser, isOwner, vehicles, workshops, allCatalogItems, customerBookings, customerRentals]);

  // Build Live Notifications for Sticky Header Bell (including unread chat queries)
  const unreadChatCounts = useMemo(() => {
    const countsMap = {};
    Object.entries(unreadChatByBooking).forEach(([bId, info]) => {
      if (info?.count > 0) countsMap[bId] = info.count;
    });
    return countsMap;
  }, [unreadChatByBooking]);

  const notifications = useMemo(() => {
    if (!currentUser) return [];

    const chatAlerts = Object.values(unreadChatByBooking)
      .filter((entry) => entry && entry.count > 0)
      .sort((a, b) =>
        String(b.lastTimestamp || '').localeCompare(String(a.lastTimestamp || ''))
      )
      .map((entry) => ({
        id: `chat-${entry.bookingId}`,
        type: 'chat',
        severity: 'critical',
        bookingId: entry.bookingId,
        unreadCount: entry.count,
        title: `${entry.count} New ${entry.count === 1 ? 'Message' : 'Messages'} • ${
          entry.bookingCode || 'Work Order'
        }`,
        detail: `${entry.senderName}: "${entry.lastText}"`,
        actionTab: isOwner ? 'bookings' : 'my-bookings',
      }));

    if (isOwner) {
      return [...chatAlerts, ...ownerAlerts];
    }

    const list = [...chatAlerts];
    customerBookings
      .filter((b) => b.additionalWorkEstimate?.status === 'pending_approval')
      .forEach((b) => {
        list.push({
          id: `est-${b._id}`,
          severity: 'warning',
          title: `Estimate Needs Approval (${b.bookingCode})`,
          detail: `${b.additionalWorkEstimate.description} (+$${Number(
            b.additionalWorkEstimate.amount
          ).toFixed(2)})`,
          actionTab: 'my-bookings',
        });
      });
    customerRentals
      .filter((r) => r.status === 'active' || r.status === 'confirmed')
      .forEach((r) => {
        list.push({
          id: `rnt-${r._id}`,
          severity: 'info',
          title: `${
            r.status === 'active' ? 'Active Rental' : 'Upcoming Pickup'
          }: ${r.vehicleSnapshot?.make} ${r.vehicleSnapshot?.model}`,
          detail: `${r.pickupDate} → ${r.returnDate} at ${r.workshopName}`,
          actionTab: 'my-bookings',
        });
      });
    customerBookings
      .filter((b) => b.status === 'in_progress')
      .forEach((b) => {
        list.push({
          id: `prog-${b._id}`,
          severity: 'info',
          title: `Vehicle On Lift: ${b.bookingCode}`,
          detail: `${b.vehicleDetails?.make} ${b.vehicleDetails?.model} in ${b.bayAssigned} at ${b.workshopName}`,
          actionTab: 'my-bookings',
        });
      });
    return list;
  }, [
    currentUser,
    isOwner,
    unreadChatByBooking,
    ownerAlerts,
    customerBookings,
    customerRentals,
  ]);

  const ownerWorkshop = useMemo(() => {
    if (!currentUser) return null;
    return (
      workshops.find((w) => String(w._id) === String(currentUser._id)) || {
        _id: currentUser._id,
        ownerName: currentUser.name,
        phone: currentUser.phone,
        workshopName:
          currentUser.workshopProfile?.workshopName || `${currentUser.name}'s Hub`,
        specialty:
          currentUser.workshopProfile?.specialty || 'General Repair & Vehicle Rentals',
        address: currentUser.workshopProfile?.address || '',
        city: currentUser.workshopProfile?.city || 'New York, NY',
        openHours: currentUser.workshopProfile?.openHours || '08:00 AM - 06:00 PM',
        bayCount: currentUser.workshopProfile?.bayCount || 4,
        description: currentUser.workshopProfile?.description || '',
        image: currentUser.workshopProfile?.image || '/images/workshop-apex.jpg',
        offersRentals: currentUser.workshopProfile?.offersRentals !== false,
        offersRepairs: currentUser.workshopProfile?.offersRepairs !== false,
        amenities: currentUser.workshopProfile?.amenities || [],
        latitude: currentUser.workshopProfile?.location?.coordinates?.[1] ?? 40.7589,
        longitude: currentUser.workshopProfile?.location?.coordinates?.[0] ?? -73.9934,
      }
    );
  }, [currentUser, workshops]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center text-xs font-medium text-slate-500">
        Loading AutoMechanix OS...
      </div>
    );
  }

  if (!currentUser) {
    return <AuthModal onAuthSuccess={handleAuthSuccess} />;
  }

  const ownerCatalogItems = allCatalogItems.filter(
    (i) => String(i.workshop) === String(currentUser._id)
  );
  const ownerFleetItems = vehicles.filter(
    (v) => String(v.workshop) === String(currentUser._id)
  );

  const navCounts = isOwner
    ? {
        bookings: customerBookings.filter((b) => b.status !== 'cancelled').length,
        fleet: ownerFleetItems.length,
        rentals: customerRentals.filter((r) => r.status !== 'cancelled').length,
        catalog: ownerCatalogItems.length,
        lowStock: ownerCatalogItems.filter((i) => i.isLowStock).length,
      }
    : {
        fleet: vehicles.filter((v) => v.status === 'available').length,
        catalog: allCatalogItems.length,
        myActivity: customerBookings.length + customerRentals.length,
        pendingApprovals: customerBookings.filter(
          (b) => b.additionalWorkEstimate?.status === 'pending_approval'
        ).length,
        garage: (currentUser.savedVehicles || []).length,
      };

  const activeMeta = isOwner
    ? OWNER_TAB_META[ownerTab] || OWNER_TAB_META.overview
    : CUSTOMER_TAB_META[customerTab] || CUSTOMER_TAB_META.discover;

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-slate-900">
      {/* Persistent Carbon Sidebar + Always-Sticky Top Dashboard Header */}
      <Navbar
        currentUser={currentUser}
        activeTab={isOwner ? ownerTab : customerTab}
        setActiveTab={isOwner ? setOwnerTab : setCustomerTab}
        onSignOut={handleSignOut}
        isSocketConnected={isSocketConnected}
        counts={navCounts}
        pageTitle={activeMeta.title}
        pageSubtitle={
          isOwner
            ? `${ownerWorkshop.workshopName} • ${activeMeta.subtitle}`
            : activeMeta.subtitle
        }
        onQuickAction={
          isOwner
            ? () => {
                setOwnerTab('bookings');
                setTriggerNewWorkOrder((c) => c + 1);
              }
            : () => handleOpenRepairBooking(selectedWorkshopId)
        }
        onSecondaryAction={
          isOwner
            ? () => {
                setOwnerTab('fleet');
                setTriggerNewVehicle((c) => c + 1);
              }
            : () => setCustomerTab('rentals')
        }
        globalSearchItems={globalSearchItems}
        onSelectSearchResult={(res) => {
          if (isOwner) {
            setOwnerTab(res.tab);
          } else {
            if (res.workshopId) setSelectedWorkshopId(res.workshopId);
            setCustomerTab(res.tab);
          }
          setExternalSearchHint({ tab: res.tab, query: res.query, ts: Date.now() });
        }}
        notifications={notifications}
        onNotificationClick={(n) => {
          if (isOwner) {
            setOwnerTab(n.actionTab || 'overview');
          } else {
            setCustomerTab(n.actionTab || 'my-bookings');
          }
          if (n.type === 'chat' && n.bookingId) {
            setOpenChatRequest({ bookingId: n.bookingId, ts: Date.now() });
          }
        }}
      />

      {/* Main Scrollable Content Area */}
      <div className="lg:pl-64 flex flex-col min-h-[calc(100vh-4rem)]">
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {isOwner ? (
            <OwnerPortal
              activeWorkshop={ownerWorkshop}
              workshops={[ownerWorkshop]}
              activeTab={ownerTab}
              setActiveTab={setOwnerTab}
              isSocketConnected={isSocketConnected}
              unreadChatCounts={unreadChatCounts}
              onChatOpen={markBookingChatRead}
              onChatClose={handleChatClosed}
              openChatRequest={openChatRequest}
              onCatalogOrProfileChanged={loadMarketplaceData}
              onUserUpdated={(updatedUser) => setCurrentUser(updatedUser)}
              onOpenInvoice={(type, record) =>
                setInvoiceModalState({ isOpen: true, type, record })
              }
              triggerNewWorkOrder={triggerNewWorkOrder}
              triggerNewVehicle={triggerNewVehicle}
              externalSearchHint={externalSearchHint}
            />
          ) : (
            <CustomerPortal
              currentUser={currentUser}
              activeTab={customerTab}
              setActiveTab={setCustomerTab}
              isSocketConnected={isSocketConnected}
              unreadChatCounts={unreadChatCounts}
              onChatOpen={markBookingChatRead}
              onChatClose={handleChatClosed}
              openChatRequest={openChatRequest}
              workshops={workshops}
              vehicles={vehicles}
              allCatalogItems={allCatalogItems}
              customerBookings={customerBookings}
              customerRentals={customerRentals}
              userLocation={userLocation}
              userLocationAddress={userLocationAddress}
              setUserLocation={handleUpdateUserLocation}
              onUserAddressResolved={handleUserAddressResolved}
              radiusKm={radiusKm}
              setRadiusKm={setRadiusKm}
              selectedWorkshopId={selectedWorkshopId}
              setSelectedWorkshopId={setSelectedWorkshopId}
              catalogWorkshopFilter={catalogWorkshopFilter}
              setCatalogWorkshopFilter={setCatalogWorkshopFilter}
              rentalWorkshopFilter={rentalWorkshopFilter}
              setRentalWorkshopFilter={setRentalWorkshopFilter}
              onOpenRepairBooking={handleOpenRepairBooking}
              onOpenRentalBooking={handleOpenRentalBooking}
              onOpenInvoice={(type, record) =>
                setInvoiceModalState({ isOpen: true, type, record })
              }
              onOpenReview={(target) =>
                setReviewModalState({ isOpen: true, target })
              }
              onDataChanged={loadMarketplaceData}
              onUserUpdated={(updatedUser) => setCurrentUser(updatedUser)}
              externalSearchHint={externalSearchHint}
            />
          )}
        </main>
      </div>

      {/* Customer Repair Appointment (+ Optional Courtesy Loaner) Modal */}
      <BookingModal
        isOpen={isRepairModalOpen}
        onClose={() => setIsRepairModalOpen(false)}
        workshops={workshops}
        initialWorkshopId={repairModalCtx.workshopId}
        initialServiceItem={repairModalCtx.serviceItem}
        initialVehicle={repairModalCtx.vehicle}
        currentUser={currentUser}
        onBookingConfirmed={() => loadMarketplaceData()}
      />

      {/* Customer Vehicle Rental Reservation Modal */}
      <RentalBookingModal
        isOpen={isRentalModalOpen}
        onClose={() => setIsRentalModalOpen(false)}
        vehicle={rentalModalCtx.vehicle}
        currentUser={currentUser}
        initialPickupDate={rentalModalCtx.pickupDate}
        initialReturnDate={rentalModalCtx.returnDate}
        onRentalConfirmed={() => loadMarketplaceData()}
      />

      {/* Printable Invoice & Rental Agreement Modal */}
      <InvoiceModal
        isOpen={invoiceModalState.isOpen}
        onClose={() =>
          setInvoiceModalState({ isOpen: false, type: 'repair', record: null })
        }
        type={invoiceModalState.type}
        record={invoiceModalState.record}
      />

      {/* Verified Review Modal */}
      <ReviewModal
        isOpen={reviewModalState.isOpen}
        onClose={() => setReviewModalState({ isOpen: false, target: null })}
        target={reviewModalState.target}
        currentUser={currentUser}
        onReviewSubmitted={() => loadMarketplaceData()}
      />
    </div>
  );
}
