import React, { useState } from 'react';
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
} from 'lucide-react';

export default function Navbar({
  currentUser,
  activeTab,
  setActiveTab,
  onSignOut,
  bookingCount = 0,
  catalogCount = 0,
  onQuickBook,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isOwner = currentUser?.role === 'business_owner';

  const navItems = isOwner
    ? [
        {
          id: 'bookings',
          label: 'Booking Dashboard',
          icon: Calendar,
          badge: bookingCount > 0 ? bookingCount : null,
        },
        {
          id: 'inventory',
          label: 'Inventory & Pricing',
          icon: Package,
          badge: catalogCount > 0 ? catalogCount : null,
        },
        {
          id: 'profile',
          label: 'Workshop Profile',
          icon: SlidersHorizontal,
          badge: null,
        },
      ]
    : [
        {
          id: 'map',
          label: 'Locality Map',
          icon: MapPin,
          badge: null,
        },
        {
          id: 'catalog',
          label: 'Services & Parts',
          icon: Wrench,
          badge: catalogCount > 0 ? catalogCount : null,
        },
        {
          id: 'my-bookings',
          label: 'My Appointments',
          icon: Calendar,
          badge: bookingCount > 0 ? bookingCount : null,
        },
      ];

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  const activeNavItem =
    navItems.find((item) => item.id === activeTab) || navItems[0];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full justify-between bg-zinc-50/70 border-r border-zinc-200 select-none">
      {/* Top Brand & Role Context */}
      <div className="p-4 space-y-6">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-zinc-900 flex items-center justify-center text-white shrink-0">
              <Wrench className="w-4 h-4 stroke-[2]" />
            </div>
            <div className="leading-tight">
              <span className="font-semibold text-sm tracking-tight text-zinc-900 block">
                AutoMechanix
              </span>
              <span className="text-[11px] text-zinc-500 block">
                {isOwner ? 'Business Portal' : 'Customer Portal'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Quick Action for Customers */}
        {!isOwner && onQuickBook && (
          <div className="px-1">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onQuickBook();
              }}
              className="w-full py-2 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors shadow-subtle"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Book Appointment</span>
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <div className="space-y-1">
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            {isOwner ? 'Workshop Management' : 'Navigation'}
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
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-zinc-900 text-white shadow-subtle'
                      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <IconComponent
                      className={`w-4 h-4 ${
                        isActive ? 'text-white' : 'text-zinc-500'
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== null && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                        isActive
                          ? 'bg-zinc-700 text-zinc-100'
                          : 'bg-zinc-200/80 text-zinc-600'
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

      {/* Bottom Authenticated User Card & Sign Out */}
      <div className="p-4 border-t border-zinc-200 space-y-3 bg-white">
        <div className="flex items-center gap-2.5 px-1">
          <div className="w-8 h-8 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-600 shrink-0">
            {isOwner ? (
              <Building2 className="w-4 h-4" />
            ) : (
              <User className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-xs font-semibold text-zinc-800 truncate">
              {isOwner
                ? currentUser?.workshopProfile?.workshopName || currentUser?.name
                : currentUser?.name}
            </div>
            <div className="text-[11px] text-zinc-500 truncate">
              {currentUser?.email}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-xs font-medium text-zinc-600 hover:text-zinc-900 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile & Tablet Sticky Top Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-white/95 backdrop-blur border-b border-zinc-200 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 -ml-1.5 rounded-md text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"
            aria-label="Open navigation sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="w-7 h-7 rounded-md bg-zinc-900 flex items-center justify-center text-white">
            <Wrench className="w-3.5 h-3.5" />
          </div>
          <span className="font-semibold text-sm text-zinc-900">
            {activeNavItem?.label || 'AutoMechanix'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isOwner && onQuickBook && (
            <button
              type="button"
              onClick={onQuickBook}
              className="px-2.5 py-1.5 rounded-md bg-zinc-900 text-white text-xs font-medium"
            >
              Book
            </button>
          )}
        </div>
      </header>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-zinc-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full bg-white z-10 shadow-floating">
            {renderSidebarContent()}
          </div>
        </div>
      )}
    </>
  );
}
