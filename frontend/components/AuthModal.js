import React, { useState, useEffect } from 'react';
import {
  Wrench,
  User,
  Building2,
  Mail,
  Lock,
  Phone,
  MapPin,
  Car,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  KeyRound,
  Sparkles,
  CreditCard,
  Navigation,
  Crosshair,
} from 'lucide-react';
import { apiRequest } from './apiClient';
import BrandLogo from './BrandLogo';
import {
  detectCurrentLocation,
  isValidCoordinates,
  parseCoordinatePairString,
  searchAddresses,
} from './locationUtils';

const PROTOTYPE_ACCOUNTS = {
  customer: {
    _id: '673200000000000000000201',
    name: 'Alex Mercer',
    email: 'alex.mercer@customer.io',
    role: 'customer',
    phone: '+1 (917) 555-0420',
    driverLicense: {
      number: 'NY-849-201-773',
      state: 'NY',
      expiryDate: '2029-08-15',
      verified: true,
    },
    workshopProfile: {},
    vehicleInfo: {
      make: 'Honda',
      model: 'Civic Touring',
      year: 2023,
      licensePlate: 'NY-KXZ-4821',
    },
    savedVehicles: [
      {
        _id: '673200000000000000000901',
        make: 'Honda',
        model: 'Civic Touring',
        year: 2023,
        licensePlate: 'NY-KXZ-4821',
        vin: '2HGFE2F59PH512840',
        color: 'Sonic Gray Pearl',
        mileage: 14200,
        lastServiceDate: '2026-08-14',
      },
    ],
  },
  business_owner: {
    _id: '673200000000000000000101',
    name: 'Marcus Vance',
    email: 'marcus@apexauto.io',
    role: 'business_owner',
    phone: '+1 (212) 555-0148',
    driverLicense: {},
    workshopProfile: {
      workshopName: 'Apex Precision Auto & Fleet Hub',
      description:
        'ASE-Certified master repair bays & executive vehicle rental hub in Midtown West. Digital multi-point inspections, courtesy loaner fleet, and rapid turnaround.',
      specialty: 'General Repair & Executive Rentals',
      address: "418 W 42nd St, Hell's Kitchen",
      city: 'New York, NY',
      openHours: '07:30 AM - 07:00 PM',
      bayCount: 5,
      rating: 4.9,
      reviewCount: 144,
      isVerified: true,
      image: '/images/workshop-apex.jpg',
      offersRentals: true,
      offersRepairs: true,
      amenities: [
        'Courtesy Loaner Fleet',
        'Digital DVI Reports',
        '24/7 Key Drop',
        'Wi-Fi Lounge',
      ],
      location: {
        type: 'Point',
        coordinates: [-73.9934, 40.7589],
      },
    },
    vehicleInfo: {},
    savedVehicles: [],
  },
};

const HARDCODED_PASSWORD = 'password123';

export default function AuthModal({ onAuthSuccess }) {
  const [selectedPortalRole, setSelectedPortalRole] = useState('customer');
  // 'login' | 'register' | 'forgot'
  const [authMode, setAuthMode] = useState('login');

  const [demoAccounts, setDemoAccounts] = useState([
    PROTOTYPE_ACCOUNTS.customer,
    PROTOTYPE_ACCOUNTS.business_owner,
  ]);
  const [showDemoTray, setShowDemoTray] = useState(true);

  // Pre-populated hardcoded credentials for direct prototype showcase login
  const [email, setEmail] = useState(PROTOTYPE_ACCOUNTS.customer.email);
  const [password, setPassword] = useState(HARDCODED_PASSWORD);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Registration fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [driverLicenseNumber, setDriverLicenseNumber] = useState('');
  const [driverLicenseState, setDriverLicenseState] = useState('NY');
  const [workshopName, setWorkshopName] = useState('');
  const [specialty, setSpecialty] = useState('Full-Service Repair & Rentals');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [bayCount, setBayCount] = useState('4');
  const [offersRentals, setOffersRentals] = useState(true);
  const [offersRepairs, setOffersRepairs] = useState(true);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerCity, setCustomerCity] = useState('');
  const [customerLat, setCustomerLat] = useState('');
  const [customerLng, setCustomerLng] = useState('');
  const [locatingAddress, setLocatingAddress] = useState(false);
  const [geocodingAddress, setGeocodingAddress] = useState(false);
  const [locationStatusMsg, setLocationStatusMsg] = useState('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleYear, setVehicleYear] = useState('2023');
  const [licensePlate, setLicensePlate] = useState('');

  // Forgot password fields
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    apiRequest('/auth/demo-accounts')
      .then((res) => {
        if (res.accounts) setDemoAccounts(res.accounts);
      })
      .catch(() => {});
  }, []);

  const saveSessionAndProceed = (res, explicitLocation = null) => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('automechanix_demo_user');
      if (res?.token) {
        window.localStorage.setItem('automechanix_token', res.token);
      }
      if (
        explicitLocation &&
        isValidCoordinates(explicitLocation.lat, explicitLocation.lng)
      ) {
        window.localStorage.setItem(
          'automechanix_user_location',
          JSON.stringify({
            userId: res?.user?._id ? String(res.user._id) : '',
            lat: Number(explicitLocation.lat),
            lng: Number(explicitLocation.lng),
            address: explicitLocation.address || '',
          })
        );
      }
    }
    onAuthSuccess(res.user);
  };

  const handleSelectPortalRole = (role) => {
    setSelectedPortalRole(role);
    setErrorMsg('');
    setSuccessMsg('');
    setLocationStatusMsg('');
    const preset = PROTOTYPE_ACCOUNTS[role] || PROTOTYPE_ACCOUNTS.customer;
    setEmail(preset.email);
    setPassword(HARDCODED_PASSWORD);
    setConfirmPassword('');
  };

  const switchMode = (nextMode) => {
    setAuthMode(nextMode);
    setErrorMsg('');
    setSuccessMsg('');
    setLocationStatusMsg('');
    setConfirmPassword('');
    if (nextMode === 'register') {
      setEmail('');
      setPassword('');
    } else if (nextMode === 'login') {
      const preset = PROTOTYPE_ACCOUNTS[selectedPortalRole] || PROTOTYPE_ACCOUNTS.customer;
      setEmail(preset.email);
      setPassword(HARDCODED_PASSWORD);
    }
  };

  const getPasswordStrength = (pw) => {
    if (!pw) return { label: '', pct: 0, color: 'bg-slate-200' };
    let score = 0;
    if (pw.length >= 6) score += 1;
    if (pw.length >= 10) score += 1;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
    if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
    if (score <= 1) return { label: 'Weak', pct: 25, color: 'bg-rose-500' };
    if (score === 2) return { label: 'Fair', pct: 55, color: 'bg-amber-500' };
    if (score === 3) return { label: 'Good', pct: 80, color: 'bg-blue-500' };
    return { label: 'Strong', pct: 100, color: 'bg-emerald-500' };
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setErrorMsg('Email address and password are required.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: normalizedEmail,
          password,
          expectedRole: selectedPortalRole,
        }),
      });
      saveSessionAndProceed(res);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleDetectMyLocation = async () => {
    setLocatingAddress(true);
    setLocationStatusMsg('');
    setErrorMsg('');
    try {
      const detected = await detectCurrentLocation();
      if (selectedPortalRole === 'business_owner') {
        setLatitude(String(detected.lat));
        setLongitude(String(detected.lng));
        if (!address.trim() && detected.street) setAddress(detected.street);
        if (!city.trim() && detected.city) setCity(detected.city);
      } else {
        setCustomerLat(String(detected.lat));
        setCustomerLng(String(detected.lng));
        if (detected.address) setCustomerAddress(detected.address);
        if (detected.city) setCustomerCity(detected.city);
      }
      setLocationStatusMsg(
        detected.address
          ? `Detected${detected.source === 'ip' ? ' (approx)' : ''}: ${detected.address}`
          : `Detected coordinates: ${detected.lat.toFixed(4)}, ${detected.lng.toFixed(4)}`
      );
    } catch (err) {
      setLocationStatusMsg(err.message || 'Unable to detect your location automatically.');
    } finally {
      setLocatingAddress(false);
    }
  };

  const handleGeocodeWorkshopAddress = async () => {
    const query = [address.trim(), city.trim()].filter(Boolean).join(', ');
    if (query.length < 2) {
      setLocationStatusMsg('Enter a street address or city first.');
      return;
    }
    setGeocodingAddress(true);
    setLocationStatusMsg('');
    try {
      const results = await searchAddresses(query);
      if (results.length === 0) {
        setLocationStatusMsg('Could not match that address — enter coordinates manually.');
        return;
      }
      const match = results[0];
      setLatitude(String(Number(match.lat).toFixed(6)));
      setLongitude(String(Number(match.lng).toFixed(6)));
      setLocationStatusMsg(
        `Matched: ${match.formattedAddress || `${match.lat}, ${match.lng}`}`
      );
    } catch {
      setLocationStatusMsg('Unable to look up address coordinates right now.');
    } finally {
      setGeocodingAddress(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!name.trim() || !email.trim()) {
      setErrorMsg('Full name and email address are required.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please verify both password fields.');
      return;
    }

    const isOwnerRole = selectedPortalRole === 'business_owner';
    setLoading(true);
    try {
      let resolvedLat = latitude;
      let resolvedLng = longitude;
      let cLat = customerLat;
      let cLng = customerLng;
      const cAddress = customerAddress.trim();
      const cCity = customerCity.trim();

      if (isOwnerRole) {
        const pair = parseCoordinatePairString(resolvedLat);
        if (pair && !String(resolvedLng || '').trim()) {
          resolvedLat = String(pair.lat);
          resolvedLng = String(pair.lng);
        }

        const hasLatText = String(resolvedLat ?? '').trim() !== '';
        const hasLngText = String(resolvedLng ?? '').trim() !== '';

        if (!hasLatText && !hasLngText && (address.trim() || city.trim())) {
          const query = [address.trim(), city.trim()].filter(Boolean).join(', ');
          if (query.length >= 2) {
            try {
              const matches = await searchAddresses(query);
              if (matches.length > 0) {
                resolvedLat = String(Number(matches[0].lat).toFixed(6));
                resolvedLng = String(Number(matches[0].lng).toFixed(6));
              }
            } catch {
              // Proceed without failing registration if geocoder is offline
            }
          }
        } else if (
          (hasLatText || hasLngText) &&
          !isValidCoordinates(resolvedLat, resolvedLng)
        ) {
          setErrorMsg(
            'Please enter valid Latitude (-90 to 90) and Longitude (-180 to 180) coordinates.'
          );
          setLoading(false);
          return;
        }
      } else {
        if (!isValidCoordinates(cLat, cLng) && cAddress.length >= 2) {
          try {
            const matches = await searchAddresses(cAddress);
            if (matches.length > 0) {
              cLat = String(Number(matches[0].lat).toFixed(6));
              cLng = String(Number(matches[0].lng).toFixed(6));
            }
          } catch {
            // Optional customer geocoding failure should not block registration
          }
        }
      }

      const ownerHasCoords = isOwnerRole && isValidCoordinates(resolvedLat, resolvedLng);
      const customerHasCoords = !isOwnerRole && isValidCoordinates(cLat, cLng);

      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          role: selectedPortalRole,
          phone: phone.trim(),
          ...(isOwnerRole
            ? {
                workshopName: workshopName.trim(),
                specialty: specialty.trim(),
                address: address.trim(),
                city: city.trim(),
                bayCount: Number(bayCount) || 4,
                offersRentals,
                offersRepairs,
                ...(ownerHasCoords
                  ? {
                      latitude: Number(resolvedLat),
                      longitude: Number(resolvedLng),
                    }
                  : {}),
              }
            : {
                ...(cAddress ? { address: cAddress } : {}),
                ...(cCity ? { city: cCity } : {}),
                ...(customerHasCoords
                  ? {
                      latitude: Number(cLat),
                      longitude: Number(cLng),
                    }
                  : {}),
                vehicleMake: vehicleMake.trim(),
                vehicleModel: vehicleModel.trim(),
                vehicleYear: Number(vehicleYear) || 2023,
                licensePlate: licensePlate.trim().toUpperCase(),
                driverLicenseNumber: driverLicenseNumber.trim().toUpperCase(),
                driverLicenseState: driverLicenseState.trim().toUpperCase(),
              }),
        }),
      });
      saveSessionAndProceed(
        res,
        customerHasCoords
          ? { lat: Number(cLat), lng: Number(cLng), address: cAddress || cCity }
          : null
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create account.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!resetEmail.trim() || newPassword.length < 6) {
      setErrorMsg('Enter your registered email and a new password (min 6 characters).');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail.trim(), newPassword }),
      });
      setSuccessMsg(res.message || 'Password updated. You can now sign in.');
      setEmail(resetEmail.trim());
      setNewPassword('');
      setAuthMode('login');
    } catch (err) {
      setErrorMsg(err.message || 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const filteredDemoAccounts = demoAccounts.filter(
    (acc) => acc.role === selectedPortalRole
  );
  const strength = getPasswordStrength(password);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Visual Brand Showcase */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-5 relative bg-obsidian-950 text-white flex-col justify-between p-10 overflow-hidden">
        <img
          src="/images/hero-hub.jpg"
          alt="AutoMechanix Modern Rental Fleet and Repair Hub"
          className="absolute inset-0 w-full h-full object-cover opacity-40 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/80 to-obsidian-950/45" />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center justify-between">
          <BrandLogo
            variant="full"
            theme="dark"
            size="lg"
            subtitle="Vehicle Rental & Repair Suite"
          />
        </div>

        {/* Middle Feature Highlights */}
        <div className="relative z-10 space-y-6 my-auto py-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur border border-white/15 text-xs text-blue-200 font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Unified Fleet Dispatch &amp; Workshop Platform</span>
          </div>

          <h2 className="text-3xl xl:text-4xl font-bold tracking-tight leading-tight">
            Rent vehicles, book certified repairs, and run your fleet hub from one place.
          </h2>

          <p className="text-sm text-slate-300 leading-relaxed max-w-md">
            Seamless mobility for drivers and real-time operational control for automotive
            workshops &amp; rental operators — complete with digital inspections, courtesy
            loaners, and live bay tracking.
          </p>

          {/* Subtle Metallic Brand Crest Preview */}
          <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10">
            <img
              src="/images/brand-emblem.jpg"
              alt="AutoMechanix Signature Metallic Crest"
              className="w-16 h-11 rounded-xl object-cover border border-white/15 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-display font-semibold text-white">
                Precision Mobility &amp; Service Standard
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">
                Verified workshops, multi-point DVI inspections, and instant fleet dispatch.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/10">
              <div className="flex items-center gap-2 text-blue-300 text-xs font-semibold">
                <Car className="w-4 h-4" />
                <span>Instant Fleet Rentals</span>
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                Sedans, EVs, SUVs &amp; vans with pickup/return inspections and loaner discounts.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/10">
              <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" />
                <span>Digital Inspections</span>
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                Live lift bay scheduling, transparent estimates, and OEM parts tracking.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Stats Strip */}
        <div className="relative z-10 pt-6 border-t border-white/15 grid grid-cols-3 gap-4 text-xs">
          <div>
            <div className="text-xl font-bold tabular-nums">4 Hubs</div>
            <div className="text-slate-400 text-[11px]">NYC &amp; NJ Network</div>
          </div>
          <div>
            <div className="text-xl font-bold tabular-nums">19 Bays</div>
            <div className="text-slate-400 text-[11px]">ASE Certified Lifts</div>
          </div>
          <div>
            <div className="text-xl font-bold tabular-nums">4.9 ★</div>
            <div className="text-slate-400 text-[11px]">Verified Customer Rating</div>
          </div>
        </div>
      </div>

      {/* Right Authentication Area */}
      <div className="lg:col-span-7 xl:col-span-7 flex flex-col justify-between min-h-screen bg-white">
        {/* Top Mobile/Desktop Header */}
        <header className="h-16 border-b border-slate-200/80 px-5 sm:px-8 flex items-center justify-between bg-white/95 backdrop-blur">
          <div className="lg:hidden">
            <BrandLogo variant="compact" theme="light" size="sm" />
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Encrypted JWT Session • Role-Isolated Portals</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200/70 text-[11px] font-semibold">
            {selectedPortalRole === 'business_owner'
              ? 'Business Hub Portal'
              : 'Customer Mobility Portal'}
          </div>
        </header>

        {/* Main Form Container */}
        <main className="flex-1 flex items-center justify-center px-5 sm:px-8 py-8 sm:py-10">
          <div className="w-full max-w-md space-y-6">
            {/* Portal Role Switcher */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => handleSelectPortalRole('customer')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                  selectedPortalRole === 'customer'
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <User className="w-4 h-4 text-blue-600" />
                <span>Customer Portal</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectPortalRole('business_owner')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                  selectedPortalRole === 'business_owner'
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Building2 className="w-4 h-4 text-indigo-600" />
                <span>Business Hub Portal</span>
              </button>
            </div>

            {/* Heading */}
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {authMode === 'forgot'
                  ? 'Reset your password'
                  : selectedPortalRole === 'business_owner'
                  ? authMode === 'login'
                    ? 'Business Hub Sign In'
                    : 'Register Your Fleet & Repair Hub'
                  : authMode === 'login'
                  ? 'Welcome back'
                  : 'Create your Customer Account'}
              </h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                {authMode === 'forgot'
                  ? 'Enter your account email and choose a new password to regain instant access.'
                  : selectedPortalRole === 'business_owner'
                  ? authMode === 'login'
                    ? 'Sign in to manage rental fleet dispatch, service bay work orders, parts inventory, and analytics.'
                    : 'Set up your workshop and rental fleet hub to start accepting bookings immediately.'
                  : authMode === 'login'
                  ? 'Sign in to reserve rental vehicles, book certified repairs, track inspections, and manage your garage.'
                  : 'Create an account to rent vehicles, schedule maintenance, and receive courtesy loaner discounts.'}
              </p>
            </div>

            {/* Alerts */}
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* MODE 1: SIGN IN */}
            {authMode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        selectedPortalRole === 'business_owner'
                          ? 'marcus@apexauto.io'
                          : 'alex.mercer@customer.io'
                      }
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetEmail(email);
                        switchMode('forgot');
                      }}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-xs text-slate-600">
                    Keep me signed in on this browser
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-blue-600/25 transition-all"
                >
                  <span>
                    {loading
                      ? 'Authenticating...'
                      : selectedPortalRole === 'business_owner'
                      ? 'Sign In to Business Hub'
                      : 'Sign In to Customer Portal'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* MODE 2: REGISTER */}
            {authMode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jordan Taylor"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone number
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (212) 555-0199"
                        className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      selectedPortalRole === 'business_owner'
                        ? 'owner@yourhub.com'
                        : 'you@example.com'
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Password *
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirm password *
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                {password && (
                  <div className="space-y-1">
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${strength.color}`}
                        style={{ width: `${strength.pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>Password strength: {strength.label}</span>
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        className="text-blue-600 font-medium"
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                )}

                {selectedPortalRole === 'business_owner' ? (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                        <MapPin className="w-3.5 h-3.5 text-blue-600" />
                        <span>Hub &amp; Workshop Details</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleDetectMyLocation}
                        disabled={locatingAddress}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[11px] font-semibold"
                      >
                        <Navigation className="w-3 h-3" />
                        <span>{locatingAddress ? 'Locating...' : 'Use My Location'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        required
                        value={workshopName}
                        onChange={(e) => setWorkshopName(e.target.value)}
                        placeholder="Hub / Workshop Name *"
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        value={specialty}
                        onChange={(e) => setSpecialty(e.target.value)}
                        placeholder="Specialty"
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Street Address *"
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="City, State / Country"
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        value={latitude}
                        onChange={(e) => {
                          const val = e.target.value;
                          const pair = parseCoordinatePairString(val);
                          if (pair) {
                            setLatitude(String(pair.lat));
                            setLongitude(String(pair.lng));
                          } else {
                            setLatitude(val);
                          }
                        }}
                        placeholder="Latitude (e.g. 31.4805)"
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono text-slate-900"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        value={longitude}
                        onChange={(e) => setLongitude(e.target.value)}
                        placeholder="Longitude (e.g. 74.3239)"
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono text-slate-900"
                      />
                      <input
                        type="number"
                        min="1"
                        max="25"
                        value={bayCount}
                        onChange={(e) => setBayCount(e.target.value)}
                        placeholder="Service Bays"
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono text-slate-900"
                      />
                      <div className="flex items-center gap-3 text-xs text-slate-700 px-1">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={offersRentals}
                            onChange={(e) => setOffersRentals(e.target.checked)}
                            className="rounded text-blue-600"
                          />
                          <span>Rentals</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={offersRepairs}
                            onChange={(e) => setOffersRepairs(e.target.checked)}
                            className="rounded text-blue-600"
                          />
                          <span>Repairs</span>
                        </label>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={handleGeocodeWorkshopAddress}
                        disabled={geocodingAddress || (!address.trim() && !city.trim())}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-300 text-slate-700 text-[11px] font-semibold"
                      >
                        <Crosshair className="w-3 h-3 text-blue-600" />
                        <span>
                          {geocodingAddress
                            ? 'Looking up coordinates...'
                            : 'Find Coords from Address'}
                        </span>
                      </button>
                      {locationStatusMsg && (
                        <span className="text-[11px] text-blue-700 font-medium">
                          {locationStatusMsg}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                          <MapPin className="w-3.5 h-3.5 text-blue-600" />
                          <span>Your Current Location (Optional)</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleDetectMyLocation}
                          disabled={locatingAddress}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[11px] font-semibold"
                        >
                          <Navigation className="w-3 h-3" />
                          <span>
                            {locatingAddress ? 'Detecting...' : 'Use Current Location'}
                          </span>
                        </button>
                      </div>
                      <input
                        type="text"
                        value={customerAddress}
                        onChange={(e) => {
                          setCustomerAddress(e.target.value);
                          setCustomerLat('');
                          setCustomerLng('');
                        }}
                        placeholder="Current address or city (auto-detected or enter manually)"
                        className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                      />
                      {locationStatusMsg && (
                        <p className="text-[11px] text-blue-700 font-medium">
                          {locationStatusMsg}
                        </p>
                      )}
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                        <Car className="w-3.5 h-3.5 text-blue-600" />
                        <span>Personal Vehicle &amp; Driver License (Optional)</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={vehicleMake}
                          onChange={(e) => setVehicleMake(e.target.value)}
                          placeholder="Vehicle Make (e.g. Honda)"
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                        />
                        <input
                          type="text"
                          value={vehicleModel}
                          onChange={(e) => setVehicleModel(e.target.value)}
                          placeholder="Model (e.g. Accord)"
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                        />
                        <input
                          type="number"
                          value={vehicleYear}
                          onChange={(e) => setVehicleYear(e.target.value)}
                          placeholder="Year"
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono text-slate-900"
                        />
                        <input
                          type="text"
                          value={licensePlate}
                          onChange={(e) => setLicensePlate(e.target.value)}
                          placeholder="License Plate"
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono uppercase text-slate-900"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div className="col-span-2 relative">
                          <CreditCard className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={driverLicenseNumber}
                            onChange={(e) => setDriverLicenseNumber(e.target.value)}
                            placeholder="Driver License # (for rentals)"
                            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono uppercase text-slate-900"
                          />
                        </div>
                        <input
                          type="text"
                          value={driverLicenseState}
                          onChange={(e) => setDriverLicenseState(e.target.value)}
                          placeholder="State (NY)"
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono uppercase text-slate-900"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-blue-600/25 transition-all"
                >
                  <span>
                    {loading ? 'Creating your account...' : 'Create Account & Continue'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* MODE 3: FORGOT PASSWORD */}
            {authMode === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Registered Email
                  </label>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Choose a new password (min 6 chars)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{loading ? 'Updating Password...' : 'Update Password'}</span>
                </button>
              </form>
            )}

            {/* Switch Auth Mode Links */}
            <div className="text-center text-xs text-slate-500">
              {authMode === 'login' ? (
                <>
                  New to AutoMechanix?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Create a{' '}
                    {selectedPortalRole === 'business_owner'
                      ? 'Business Hub'
                      : 'Customer'}{' '}
                    account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Back to Sign In
                  </button>
                </>
              )}
            </div>

            {/* Subtle, Collapsible Evaluation Credentials Drawer (Closed by Default!) */}
            {authMode === 'login' && filteredDemoAccounts.length > 0 && (
              <div className="pt-4 border-t border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setShowDemoTray((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs text-slate-600 font-medium transition-colors"
                >
                  <span>Need test access? Quick-fill demo credentials</span>
                  {showDemoTray ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {showDemoTray && (
                  <div className="mt-2.5 space-y-1.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between px-1 pb-1 text-[11px] text-slate-500">
                      <span>Click any account for instant 1-click login</span>
                      <span className="font-mono text-slate-600">pw: password123</span>
                    </div>
                    {filteredDemoAccounts.map((acc) => (
                      <button
                        key={acc._id}
                        type="button"
                        onClick={async () => {
                          setEmail(acc.email);
                          setPassword(HARDCODED_PASSWORD);
                          setErrorMsg('');
                          setLoading(true);
                          try {
                            const res = await apiRequest('/auth/login', {
                              method: 'POST',
                              body: JSON.stringify({
                                email: acc.email,
                                password: HARDCODED_PASSWORD,
                                expectedRole: acc.role,
                              }),
                            });
                            saveSessionAndProceed(res);
                          } catch (err) {
                            setErrorMsg(
                              err.message || 'Demo login failed. Ensure backend server is running.'
                            );
                          } finally {
                            setLoading(false);
                          }
                        }}
                        className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between text-xs transition-colors ${
                          email === acc.email
                            ? 'bg-blue-50 border-blue-300 text-blue-900'
                            : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <div className="truncate pr-2">
                          <span className="font-semibold block truncate">
                            {acc.role === 'business_owner'
                              ? acc.workshopProfile?.workshopName || acc.name
                              : acc.name}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {acc.email}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-blue-600 shrink-0">
                          Instant Login →
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Footer */}
        <footer className="h-12 border-t border-slate-200/80 px-5 sm:px-8 flex items-center justify-between text-[11px] text-slate-400">
          <span>© {new Date().getFullYear()} AutoMechanix OS</span>
          <span>Vehicle Rental &amp; Repair Management</span>
        </footer>
      </div>
    </div>
  );
}
