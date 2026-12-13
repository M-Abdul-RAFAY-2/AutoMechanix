import React, { useState, useRef, useEffect } from 'react';
import BrandLogo from './BrandLogo';
import {
  Wrench,
  Calendar,
  MapPin,
  Package,
  SlidersHorizontal,
  LogOut,
  User,
  Building2,
  Menu,
  X,
  Plus,
  Car,
  KeyRound,
  LayoutDashboard,
  Search,
  Bell,
  AlertTriangle,
  CheckCircle2,
  Info,
  Compass,
  ArrowUpRight,
  LogIn,
  MessageSquare,
} from 'lucide-react';

export default function Navbar({
  currentUser,
  activeTab,
  setActiveTab,
  onSignOut,
  onSignIn,
  counts = {},
  onQuickAction,
  onSecondaryAction,
  globalSearchItems = [],
  onSelectSearchResult,
  notifications = [],
  onNotificationClick,
  pageTitle = '',
  pageSubtitle = '',
  isSocketConnected = false,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const isGuest = !currentUser;
  const isOwner = currentUser?.role === 'business_owner';

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems = isGuest
    ? [
        {
          id: 'discover',
          label: 'Dashboard & Hubs',
          icon: Compass,
          badge: null,
        },
        {
          id: 'rentals',
          label: 'Rent a Vehicle',
          icon: Car,
          badge: counts.fleet || null,
        },
        {
          id: 'catalog',
          label: 'Repair & Parts',
          icon: Wrench,
          badge: counts.catalog || null,
        },
      ]
    : isOwner
    ? [
        {
          id: 'overview',
          label: 'Operations Overview',
          icon: LayoutDashboard,
          badge: null,
        },
        {
          id: 'bookings',
          label: 'Repair Work Orders',
          icon: Wrench,
          badge: counts.bookings || null,
        },
        {
          id: 'fleet',
          label: 'Rental Fleet',
          icon: Car,
          badge: counts.fleet || null,
        },
        {
          id: 'rentals',
          label: 'Rental Reservations',
          icon: KeyRound,
          badge: counts.rentals || null,
        },
        {
          id: 'inventory',
          label: 'Parts & Services',
          icon: Package,
          badge: counts.lowStock > 0 ? `${counts.lowStock} low` : counts.catalog || null,
          badgeTone: counts.lowStock > 0 ? 'amber' : 'default',
        },
        {
          id: 'profile',
          label: 'Hub Profile & Map',
          icon: SlidersHorizontal,
          badge: null,
        },
      ]
    : [
        {
          id: 'discover',
          label: 'Dashboard & Hubs',
          icon: Compass,
          badge: null,
        },
        {
          id: 'rentals',
          label: 'Rent a Vehicle',
          icon: Car,
          badge: counts.fleet || null,
        },
        {
          id: 'catalog',
          label: 'Repair & Parts',
          icon: Wrench,
          badge: counts.catalog || null,
        },
        {
          id: 'my-bookings',
          label: 'My Rentals & Repairs',
          icon: Calendar,
          badge: counts.myActivity || null,
          badgeTone: counts.pendingApprovals > 0 ? 'amber' : 'default',
        },
        {
          id: 'garage',
          label: 'My Garage & Profile',
          icon: User,
          badge: counts.garage || null,
        },
      ];

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  const activeNavItem =
    navItems.find((item) => item.id === activeTab) || navItems[0];

  const totalNotifBadgeCount = notifications.reduce(
    (sum, n) => sum + (n.type === 'chat' && n.unreadCount ? Number(n.unreadCount) : 1),
    0
  );

  const matchedSearchResults = searchQuery.trim()
    ? globalSearchItems
        .filter((item) => {
          const q = searchQuery.trim().toLowerCase();
          return (
            (item.title || '').toLowerCase().includes(q) ||
            (item.subtitle || '').toLowerCase().includes(q) ||
            (item.keywords || '').toLowerCase().includes(q)
          );
        })
        .slice(0, 8)
    : [];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full justify-between bg-obsidian-950 text-slate-100 select-none border-r border-white/5">
      {/* Top Brand & Primary CTA */}
      <div className="p-4 space-y-5 overflow-y-auto">
        <div className="flex items-center justify-between px-1">
          <BrandLogo
            variant="full"
            theme="dark"
            size="md"
            subtitle={
              isGuest
                ? 'Guest Explorer'
                : isOwner
                ? 'Fleet & Repair Hub'
                : 'Customer Mobility'
            }
          />

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Role-specific Quick Action Buttons */}
        <div className="grid grid-cols-1 gap-2 px-0.5">
          {onQuickAction && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onQuickAction();
              }}
              className="w-full py-2.5 px-3 btn-brand text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isOwner ? 'New Work Order' : 'Book Repair Service'}</span>
            </button>
          )}
          {onSecondaryAction && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSecondaryAction();
              }}
              className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-100 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <Car className="w-3.5 h-3.5 text-brand-400" />
              <span>{isOwner ? 'Add Fleet Vehicle' : 'Browse Rental Fleet'}</span>
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <div className="space-y-1">
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {isOwner ? 'Hub Management' : 'Explore & Manage'}
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const IconComponent = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-white/10 text-white shadow-sm ring-1 ring-white/15'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <IconComponent
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-blue-400' : 'text-slate-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge !== null && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono shrink-0 ${
                        item.badgeTone === 'amber'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : isActive
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Authenticated User Card & Sign Out / Guest Sign In */}
      <div className="p-4 border-t border-slate-800/90 space-y-3 bg-slate-900/60">
        {isGuest ? (
          <>
            <div className="px-2 py-1 text-xs text-slate-300">
              <div className="font-semibold text-white">Guest Visitor</div>
              <div className="text-[11px] text-slate-400">
                Sign in to book repairs or rentals
              </div>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => handleSelectTab(isOwner ? 'profile' : 'garage')}
              className="w-full flex items-center gap-2.5 p-1.5 -m-1.5 rounded-xl hover:bg-slate-800/70 transition-colors text-left"
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white font-semibold text-xs shrink-0">
                {(currentUser?.name || 'U')
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-xs font-semibold text-white truncate">
                  {isOwner
                    ? currentUser?.workshopProfile?.workshopName || currentUser?.name
                    : currentUser?.name}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {currentUser?.email}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-rose-600/20 border border-slate-700/80 hover:border-rose-500/40 text-xs font-medium text-slate-300 hover:text-rose-200 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 lg:z-40">
        {renderSidebarContent()}
      </aside>

      {/* STICKY TOP DASHBOARD HEADER (ALL SCREEN SIZES: MOBILE, TABLET & DESKTOP!) */}
      <header className="sticky top-0 z-30 lg:pl-64 bg-white border-b border-slate-200 shadow-subtle">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Left: Mobile Drawer Button + Brand Mark + Sticky Context Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Open navigation sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="lg:hidden shrink-0">
              <BrandLogo variant="mark" size="sm" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display font-bold text-sm sm:text-base text-slate-950 truncate">
                  {pageTitle || activeNavItem?.label || 'AutoMechanix OS'}
                </h2>
                <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-50 text-brand-700 border border-brand-200/80">
                  {isGuest ? 'Guest' : isOwner ? 'Business Hub' : 'Customer'}
                </span>
                {!isGuest && (
                  <span
                    data-testid="socket-status-badge"
                    className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      isSocketConnected
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSocketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                      }`}
                    />
                    <span>{isSocketConnected ? 'Live Connected' : 'Connecting...'}</span>
                  </span>
                )}
              </div>
              {pageSubtitle && (
                <p className="hidden sm:block text-[11px] text-slate-500 truncate max-w-xs xl:max-w-md">
                  {pageSubtitle}
                </p>
              )}
            </div>
          </div>

          {/* Center: Global Sticky Search Bar */}
          <div
            ref={searchRef}
            className="hidden md:block flex-1 max-w-md relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder={
                isOwner
                  ? 'Search bookings, fleet plates, customers, parts...'
                  : 'Search rental cars, hubs, oil change, brakes...'
              }
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Instant Search Results Dropdown */}
            {searchFocused && searchQuery.trim() && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white rounded-xl border border-slate-200 shadow-floating overflow-hidden z-50">
                {matchedSearchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    No matching items found for &ldquo;{searchQuery}&rdquo;
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                    {matchedSearchResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => {
                          setSearchFocused(false);
                          setSearchQuery('');
                          if (onSelectSearchResult) onSelectSearchResult(res);
                        }}
                        className="w-full px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-3 text-left transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-100 text-slate-600">
                              {res.type}
                            </span>
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {res.title}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {res.subtitle}
                          </p>
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Notifications Bell + Quick Action + Profile Chip */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Notifications Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors"
                aria-label="Open notifications"
              >
                <Bell className="w-4 h-4" />
                {totalNotifBadgeCount > 0 && (
                  <span
                    data-testid="bell-notification-badge"
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white shadow-sm"
                  >
                    {totalNotifBadgeCount > 99 ? '99+' : totalNotifBadgeCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl border border-slate-200 shadow-floating overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
                    <span className="text-xs font-bold text-slate-900">
                      Live Alerts &amp; Activity ({totalNotifBadgeCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center space-y-1">
                      <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
                      <p className="text-xs font-semibold text-slate-700">
                        All caught up!
                      </p>
                      <p className="text-[11px] text-slate-400">
                        No pending alerts or urgent actions right now.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            if (onNotificationClick) onNotificationClick(n);
                          }}
                          className="w-full p-3.5 hover:bg-slate-50 flex items-start gap-2.5 text-left transition-colors"
                        >
                          <div
                            className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                              n.type === 'chat' || n.severity === 'critical'
                                ? 'bg-rose-100 text-rose-600'
                                : n.severity === 'warning'
                                ? 'bg-amber-100 text-amber-600'
                                : 'bg-blue-100 text-blue-600'
                            }`}
                          >
                            {n.type === 'chat' ? (
                              <MessageSquare className="w-3.5 h-3.5" />
                            ) : n.severity === 'critical' || n.severity === 'warning' ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : (
                              <Info className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {n.title}
                              </p>
                              {n.type === 'chat' && n.unreadCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold shrink-0">
                                  {n.unreadCount}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                              {n.detail}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sticky Header Primary Quick CTA */}
            {onQuickAction && (
              <button
                type="button"
                onClick={onQuickAction}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/20 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {isOwner ? 'New Work Order' : 'Book Repair'}
                </span>
              </button>
            )}

            {/* Profile Avatar Pill or Guest Sign In */}
            {isGuest ? (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSelectTab(isOwner ? 'profile' : 'garage')}
                className="hidden sm:flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-xl bg-slate-100/80 hover:bg-slate-100 border border-slate-200/80 transition-colors"
                title="Open Profile Settings"
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-600 to-indigo-600 text-white flex items-center justify-center text-[11px] font-bold shadow-subtle">
                  {(currentUser?.name || 'U')
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <span className="text-xs font-semibold text-slate-800 max-w-[110px] truncate">
                  {currentUser?.name?.split(' ')[0]}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full bg-slate-950 z-10 shadow-floating">
            {renderSidebarContent()}
          </div>
        </div>
      )}
    </>
  );
}
