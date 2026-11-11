import React, { useState, useEffect, useCallback } from 'react';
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
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import LocalityMap from '@/components/LocalityMap';
import BookingModal from '@/components/BookingModal';
import AuthModal from '@/components/AuthModal';
import OwnerPortal from '@/components/OwnerPortal';
import { apiRequest } from '@/components/apiClient';

export default function HomePage() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  // Dedicated Sidebar Tabs
  const [customerTab, setCustomerTab] = useState('map'); // 'map' | 'catalog' | 'my-bookings'
  const [ownerTab, setOwnerTab] = useState('bookings'); // 'bookings' | 'inventory' | 'profile'

  const [workshops, setWorkshops] = useState([]);
  const [allCatalogItems, setAllCatalogItems] = useState([]);
  const [customerBookings, setCustomerBookings] = useState([]);

  // Spatial & Catalog Filter State
  const [userLocation, setUserLocation] = useState({
    lat: 40.742,
    lng: -73.988,
  });
  const [radiusKm, setRadiusKm] = useState(0);
  const [selectedWorkshopId, setSelectedWorkshopId] = useState('');

  const [catalogWorkshopFilter, setCatalogWorkshopFilter] = useState('all');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState('all');
  const [catalogSubCategory, setCatalogSubCategory] = useState('all');
  const [catalogSearch, setCatalogSearch] = useState('');

  // Booking Modal State
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingModalContext, setBookingModalContext] = useState({
    workshopId: '',
    serviceItem: null,
  });

  useEffect(() => {
    const token =
      typeof window !== 'undefined'
        ? window.localStorage.getItem('automechanix_token')
        : null;
    if (!token) {
      setAuthChecked(true);
      return;
    }
    apiRequest('/auth/me')
      .then((res) => {
        if (res.user) {
          setCurrentUser(res.user);
        }
      })
      .catch(() => {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem('automechanix_token');
        }
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, []);

  const loadMarketplaceData = useCallback(async () => {
    if (!currentUser) return;
    try {
      const [workshopsRes, servicesRes, bookingsRes] = await Promise.all([
        apiRequest(
          `/workshops?lat=${userLocation.lat}&lng=${userLocation.lng}${
            radiusKm > 0 ? `&radiusKm=${radiusKm}` : ''
          }`
        ),
        apiRequest('/services'),
        apiRequest(
          currentUser.role === 'customer'
            ? `/bookings?customerId=${currentUser._id}`
            : `/bookings?workshopId=${currentUser._id}`
        ),
      ]);

      const fetchedWorkshops = workshopsRes.workshops || [];
      setWorkshops(fetchedWorkshops);

      if (fetchedWorkshops.length > 0) {
        setSelectedWorkshopId((prev) =>
          prev && fetchedWorkshops.some((w) => String(w._id) === String(prev))
            ? prev
            : fetchedWorkshops[0]._id
        );
      }

      setAllCatalogItems(servicesRes.items || []);
      setCustomerBookings(bookingsRes.bookings || []);
    } catch (err) {
      console.error('Failed to load data:', err);
    }
  }, [currentUser, userLocation.lat, userLocation.lng, radiusKm]);

  useEffect(() => {
    loadMarketplaceData();
  }, [loadMarketplaceData]);

  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
    setCustomerTab('map');
    setOwnerTab('bookings');
  };

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('automechanix_token');
    }
    setCurrentUser(null);
  };

  const handleOpenBooking = (workshopId, serviceItem = null) => {
    setBookingModalContext({
      workshopId: workshopId || selectedWorkshopId || workshops[0]?._id,
      serviceItem,
    });
    setIsBookingModalOpen(true);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-xs text-zinc-400">
        Loading workspace...
      </div>
    );
  }

  // Separate Authentication Gate
  if (!currentUser) {
    return <AuthModal onAuthSuccess={handleAuthSuccess} />;
  }

  const isOwner = currentUser.role === 'business_owner';

  const ownerWorkshop = workshops.find(
    (w) => String(w._id) === String(currentUser._id)
  ) || {
    _id: currentUser._id,
    ownerName: currentUser.name,
    phone: currentUser.phone,
    workshopName:
      currentUser.workshopProfile?.workshopName || `${currentUser.name}'s Shop`,
    specialty:
      currentUser.workshopProfile?.specialty || 'General Repair & Diagnostics',
    address: currentUser.workshopProfile?.address || '',
    city: currentUser.workshopProfile?.city || 'New York, NY',
    openHours:
      currentUser.workshopProfile?.openHours || '08:00 AM - 06:00 PM',
    bayCount: currentUser.workshopProfile?.bayCount || 4,
    description: currentUser.workshopProfile?.description || '',
    latitude:
      currentUser.workshopProfile?.location?.coordinates?.[1] ?? 40.7589,
    longitude:
      currentUser.workshopProfile?.location?.coordinates?.[0] ?? -73.9934,
  };

  const ownerCatalogCount = allCatalogItems.filter(
    (i) => String(i.workshop) === String(currentUser._id)
  ).length;

  const filteredCatalogItems = allCatalogItems.filter((item) => {
    if (
      catalogWorkshopFilter !== 'all' &&
      String(item.workshop) !== String(catalogWorkshopFilter)
    ) {
      return false;
    }
    if (
      catalogCategoryFilter !== 'all' &&
      item.category !== catalogCategoryFilter
    ) {
      return false;
    }
    if (
      catalogSubCategory !== 'all' &&
      (item.subCategory || '').toLowerCase() !==
        catalogSubCategory.toLowerCase()
    ) {
      return false;
    }
    if (catalogSearch.trim()) {
      const q = catalogSearch.trim().toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchDesc = (item.description || '').toLowerCase().includes(q);
      const matchSku = (item.sku || '').toLowerCase().includes(q);
      const matchShop = (item.workshopInfo?.workshopName || '')
        .toLowerCase()
        .includes(q);
      if (!matchName && !matchDesc && !matchSku && !matchShop) return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-white text-zinc-800">
      {/* Dedicated Responsive Left Sidebar + Mobile Drawer */}
      <Navbar
        currentUser={currentUser}
        activeTab={isOwner ? ownerTab : customerTab}
        setActiveTab={isOwner ? setOwnerTab : setCustomerTab}
        onSignOut={handleSignOut}
        bookingCount={customerBookings.length}
        catalogCount={isOwner ? ownerCatalogCount : allCatalogItems.length}
        onQuickBook={
          !isOwner ? () => handleOpenBooking(selectedWorkshopId) : null
        }
      />

      {/* Main Content Area (Offset by Sidebar Width on Desktop) */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {isOwner ? (
            /* ================================================================
               BUSINESS OWNER PORTAL (CONTROLLED BY SIDEBAR TABS)
               ================================================================ */
            <OwnerPortal
              activeWorkshop={ownerWorkshop}
              workshops={[ownerWorkshop]}
              activeTab={ownerTab}
              setActiveTab={setOwnerTab}
              onCatalogOrProfileChanged={loadMarketplaceData}
            />
          ) : (
            /* ================================================================
               CUSTOMER PORTAL (CONTROLLED BY SIDEBAR TABS)
               ================================================================ */
            <div className="space-y-6">
              {/* TAB 1: LOCALITY MAP & NEARBY WORKSHOPS */}
              {customerTab === 'map' && (
                <div className="space-y-6">
                  <div className="pb-5 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-zinc-900">
                        Locality Map &amp; Workshop Discovery
                      </h1>
                      <p className="text-xs text-zinc-500">
                        Explore registered mechanic workshops in your vicinity, inspect pricing, and book a service bay.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    <div className="xl:col-span-8">
                      <LocalityMap
                        workshops={workshops}
                        selectedWorkshopId={selectedWorkshopId}
                        onSelectWorkshop={(id) => setSelectedWorkshopId(id)}
                        onBookWorkshop={(workshop) =>
                          handleOpenBooking(workshop._id)
                        }
                        userLocation={userLocation}
                        onUpdateUserLocation={(coords) =>
                          setUserLocation(coords)
                        }
                        radiusKm={radiusKm}
                        onRadiusChange={(r) => setRadiusKm(r)}
                      />
                    </div>

                    <div className="xl:col-span-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                          <span>Nearby Workshops ({workshops.length})</span>
                        </h2>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3 max-h-[500px] overflow-y-auto pr-1">
                        {workshops.map((w) => {
                          const isSelected =
                            String(w._id) === String(selectedWorkshopId);
                          return (
                            <div
                              key={w._id}
                              onClick={() => setSelectedWorkshopId(w._id)}
                              className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-zinc-50 border-zinc-900'
                                  : 'bg-white border-zinc-200 hover:border-zinc-300'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="text-[11px] text-zinc-500">
                                    {w.specialty}
                                  </span>
                                  <h3 className="text-sm font-semibold text-zinc-900 mt-0.5">
                                    {w.workshopName}
                                  </h3>
                                  <p className="text-xs text-zinc-500 mt-0.5">
                                    {w.address}, {w.city}
                                  </p>
                                </div>

                                <div className="text-right shrink-0">
                                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-100 text-xs font-medium text-zinc-800">
                                    <Star className="w-3 h-3 fill-zinc-700 text-zinc-700" />
                                    <span>{w.rating}</span>
                                  </div>
                                  {w.distanceKm !== null && (
                                    <span className="block text-[11px] font-mono text-zinc-500 mt-1">
                                      {w.distanceKm} km
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-500">
                                <span>
                                  {w.serviceCount} services • {w.partCount}{' '}
                                  parts
                                </span>
                                <span>
                                  {(w.availableSlots || []).length} slots open
                                </span>
                              </div>

                              <div className="mt-3 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCatalogWorkshopFilter(w._id);
                                    setCustomerTab('catalog');
                                  }}
                                  className="flex-1 py-1.5 px-2.5 rounded-md bg-white hover:bg-zinc-50 border border-zinc-300 text-zinc-700 text-xs font-medium text-center"
                                >
                                  View Services
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenBooking(w._id);
                                  }}
                                  className="flex-1 py-1.5 px-2.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs text-center"
                                >
                                  Book
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: SERVICE & REPLACEMENT PARTS CATALOG */}
              {customerTab === 'catalog' && (
                <div className="space-y-5">
                  <div className="pb-5 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-zinc-900">
                        Service &amp; Replacement Parts Catalog
                      </h1>
                      <p className="text-xs text-zinc-500">
                        Browse transparent pricing for vehicle maintenance services and replacement parts across workshops.
                      </p>
                    </div>

                    <div className="flex items-center bg-zinc-100 p-1 rounded-md border border-zinc-200 self-start sm:self-auto">
                      {[
                        { id: 'all', label: 'All Items' },
                        { id: 'service', label: 'Services' },
                        { id: 'part', label: 'Replacement Parts' },
                      ].map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCatalogCategoryFilter(cat.id)}
                          className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                            catalogCategoryFilter === cat.id
                              ? 'bg-white text-zinc-900 shadow-subtle'
                              : 'text-zinc-500 hover:text-zinc-800'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Filter Bar */}
                  <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                    <div className="sm:col-span-2 lg:col-span-5 relative">
                      <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                        placeholder="Search oil change, filter change, brake pads, SKU..."
                        className="w-full pl-9 pr-3.5 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-800"
                      />
                    </div>

                    <div className="lg:col-span-4">
                      <select
                        value={catalogWorkshopFilter}
                        onChange={(e) =>
                          setCatalogWorkshopFilter(e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-700"
                      >
                        <option value="all">
                          All Workshops ({workshops.length})
                        </option>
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
                        className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-700"
                      >
                        <option value="all">All Categories</option>
                        <option value="Maintenance">Maintenance</option>
                        <option value="Filters & Fluids">
                          Filters &amp; Fluids
                        </option>
                        <option value="Brakes">Brakes</option>
                        <option value="Diagnostics">Diagnostics</option>
                        <option value="Tires & Suspension">
                          Tires &amp; Suspension
                        </option>
                        <option value="Engine">Engine</option>
                        <option value="Electrical">Electrical</option>
                      </select>
                    </div>
                  </div>

                  {filteredCatalogItems.length === 0 ? (
                    <div className="p-10 rounded-lg bg-white border border-zinc-200 text-center space-y-2">
                      <Filter className="w-6 h-6 text-zinc-400 mx-auto" />
                      <p className="text-sm font-medium text-zinc-700">
                        No matching services or parts
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setCatalogWorkshopFilter('all');
                          setCatalogCategoryFilter('all');
                          setCatalogSubCategory('all');
                          setCatalogSearch('');
                        }}
                        className="px-3.5 py-1.5 rounded-md bg-zinc-900 text-white text-xs font-medium"
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {filteredCatalogItems.map((item) => (
                        <div
                          key={item._id}
                          className="p-4 rounded-lg bg-white border border-zinc-200 hover:border-zinc-300 flex flex-col justify-between gap-4 transition-colors"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px] text-zinc-500">
                              <span className="inline-flex items-center gap-1 font-medium text-zinc-700">
                                {item.category === 'part' ? (
                                  <>
                                    <Package className="w-3.5 h-3.5 text-zinc-500" />
                                    <span>Replacement Part</span>
                                  </>
                                ) : (
                                  <>
                                    <Wrench className="w-3.5 h-3.5 text-zinc-500" />
                                    <span>Service</span>
                                  </>
                                )}
                              </span>
                              <span className="font-mono text-zinc-400">
                                {item.sku}
                              </span>
                            </div>

                            <div className="flex items-start justify-between gap-3">
                              <h3 className="text-sm font-semibold text-zinc-900">
                                {item.name}
                              </h3>
                              <span className="text-base font-semibold font-mono text-zinc-900 shrink-0">
                                ${Number(item.price).toFixed(2)}
                              </span>
                            </div>

                            <p className="text-xs text-zinc-500 leading-relaxed">
                              {item.description}
                            </p>
                          </div>

                          <div className="space-y-3 pt-3 border-t border-zinc-100">
                            <div className="flex items-center justify-between text-xs text-zinc-500">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedWorkshopId(item.workshop);
                                  setCustomerTab('map');
                                }}
                                className="flex items-center gap-1 text-zinc-600 hover:text-zinc-900 font-medium truncate"
                              >
                                <MapPin className="w-3 h-3 text-zinc-400 shrink-0" />
                                <span className="truncate">
                                  {item.workshopInfo?.workshopName}
                                </span>
                              </button>

                              <span className="text-[11px] text-zinc-400 shrink-0">
                                {item.category === 'service'
                                  ? `${item.estimatedDuration} mins`
                                  : `${item.stockQuantity} in stock`}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                handleOpenBooking(item.workshop, item)
                              }
                              className="w-full py-2 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <span>
                                {item.category === 'part'
                                  ? 'Order Part & Book'
                                  : 'Book Service'}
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

              {/* TAB 3: MY APPOINTMENTS */}
              {customerTab === 'my-bookings' && (
                <div className="space-y-5">
                  <div className="pb-5 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-zinc-900">
                        My Scheduled Appointments
                      </h1>
                      <p className="text-xs text-zinc-500">
                        Track your upcoming vehicle service bookings, bay assignments, and work order statuses.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenBooking(selectedWorkshopId)}
                      className="px-3.5 py-2 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs self-start sm:self-auto"
                    >
                      New Booking
                    </button>
                  </div>

                  <div className="rounded-lg bg-white border border-zinc-200 overflow-hidden">
                    {customerBookings.length === 0 ? (
                      <div className="p-10 text-center space-y-2">
                        <Calendar className="w-6 h-6 text-zinc-400 mx-auto" />
                        <p className="text-sm font-medium text-zinc-700">
                          No appointments booked yet
                        </p>
                        <p className="text-xs text-zinc-400">
                          Select a service or workshop from the sidebar tabs to schedule your first appointment.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-zinc-200">
                        {customerBookings.map((b) => (
                          <div
                            key={b._id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-50/60"
                          >
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 font-mono text-xs font-medium text-zinc-800">
                                  {b.bookingCode}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 text-[11px] font-medium uppercase">
                                  {b.status.replace('_', ' ')}
                                </span>
                                <span className="text-xs font-mono text-zinc-600">
                                  {b.scheduledDate} at {b.timeSlot}
                                </span>
                                <span className="text-xs font-mono text-zinc-400">
                                  • {b.bayAssigned}
                                </span>
                              </div>

                              <h3 className="text-sm font-semibold text-zinc-900">
                                {b.workshopName}
                              </h3>

                              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                                <Car className="w-3.5 h-3.5 text-zinc-400" />
                                <span>
                                  {b.vehicleDetails?.year}{' '}
                                  {b.vehicleDetails?.make}{' '}
                                  {b.vehicleDetails?.model} (
                                  {b.vehicleDetails?.licensePlate})
                                </span>
                              </div>

                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {(b.items || []).map((it, i) => (
                                  <span
                                    key={i}
                                    className="px-2 py-0.5 rounded bg-zinc-50 border border-zinc-200 text-xs text-zinc-700"
                                  >
                                    {it.name} (${Number(it.price).toFixed(2)})
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="text-left sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-100">
                              <span className="text-[11px] text-zinc-400 block">
                                Total
                              </span>
                              <span className="text-base font-semibold font-mono text-zinc-900">
                                ${Number(b.totalPrice).toFixed(2)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Customer Booking Modal */}
      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        workshops={workshops}
        initialWorkshopId={bookingModalContext.workshopId}
        initialServiceItem={bookingModalContext.serviceItem}
        currentUser={currentUser}
        onBookingConfirmed={() => {
          loadMarketplaceData();
        }}
      />
    </div>
  );
}
