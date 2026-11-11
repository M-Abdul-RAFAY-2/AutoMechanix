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
  Check,
} from 'lucide-react';
import { apiRequest } from './apiClient';

export default function AuthModal({ onAuthSuccess }) {
  // 'customer' | 'business_owner'
  const [selectedPortalRole, setSelectedPortalRole] = useState('customer');
  // 'login' | 'register'
  const [authMode, setAuthMode] = useState('login');

  const [demoAccounts, setDemoAccounts] = useState([]);
  const [email, setEmail] = useState('alex.mercer@customer.io');
  const [password, setPassword] = useState('password123');

  // Registration fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [workshopName, setWorkshopName] = useState('');
  const [specialty, setSpecialty] = useState('General Repair & Diagnostics');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('New York, NY');
  const [latitude, setLatitude] = useState('40.7527');
  const [longitude, setLongitude] = useState('-73.9772');
  const [vehicleMake, setVehicleMake] = useState('Toyota');
  const [vehicleModel, setVehicleModel] = useState('Camry');
  const [vehicleYear, setVehicleYear] = useState('2023');
  const [licensePlate, setLicensePlate] = useState('NY-KXZ-4821');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    apiRequest('/auth/demo-accounts')
      .then((res) => {
        if (res.accounts) setDemoAccounts(res.accounts);
      })
      .catch(() => {});
  }, []);

  // Update default email when switching between Customer Login and Business Portal Login
  const handleSelectPortalRole = (role) => {
    setSelectedPortalRole(role);
    setErrorMsg('');
    setAuthMode('login');
    if (role === 'business_owner') {
      setEmail('marcus@apexauto.io');
      setPassword('password123');
    } else {
      setEmail('alex.mercer@customer.io');
      setPassword('password123');
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          expectedRole: selectedPortalRole,
        }),
      });
      if (typeof window !== 'undefined' && res.token) {
        window.localStorage.setItem('automechanix_token', res.token);
      }
      onAuthSuccess(res.user);
    } catch (err) {
      setErrorMsg(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          password,
          role: selectedPortalRole,
          phone,
          workshopName,
          specialty,
          address,
          city,
          latitude: Number(latitude),
          longitude: Number(longitude),
          vehicleMake,
          vehicleModel,
          vehicleYear: Number(vehicleYear),
          licensePlate,
        }),
      });
      if (typeof window !== 'undefined' && res.token) {
        window.localStorage.setItem('automechanix_token', res.token);
      }
      onAuthSuccess(res.user);
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const filteredDemoAccounts = demoAccounts.filter(
    (acc) => acc.role === selectedPortalRole
  );

  return (
    <div className="min-h-screen bg-white text-zinc-800 flex flex-col justify-between">
      {/* Top Minimal Header */}
      <header className="h-16 border-b border-zinc-200 px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-zinc-800 flex items-center justify-center text-white">
            <Wrench className="w-4 h-4 stroke-[2]" />
          </div>
          <span className="font-semibold text-sm tracking-tight text-zinc-800">
            AutoMechanix Workspace
          </span>
        </div>

        <div className="text-xs text-zinc-500">
          {selectedPortalRole === 'business_owner'
            ? 'Workshop Administration Access'
            : 'Vehicle Owner Service Portal'}
        </div>
      </header>

      {/* Center Auth Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          {/* Separate Portal Login Selector */}
          <div className="grid grid-cols-2 p-1 bg-zinc-100 rounded-lg border border-zinc-200">
            <button
              type="button"
              onClick={() => handleSelectPortalRole('customer')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs font-medium transition-all ${
                selectedPortalRole === 'customer'
                  ? 'bg-white text-zinc-900 shadow-subtle border border-zinc-200/60'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Customer Portal</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectPortalRole('business_owner')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs font-medium transition-all ${
                selectedPortalRole === 'business_owner'
                  ? 'bg-white text-zinc-900 shadow-subtle border border-zinc-200/60'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Business Portal</span>
            </button>
          </div>

          {/* Portal Heading */}
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
              {selectedPortalRole === 'business_owner'
                ? authMode === 'login'
                  ? 'Sign in to Business Owner Portal'
                  : 'Register your Mechanic Workshop'
                : authMode === 'login'
                ? 'Sign in to Customer Portal'
                : 'Create a Customer Account'}
            </h1>
            <p className="text-xs text-zinc-500">
              {selectedPortalRole === 'business_owner'
                ? 'Manage your workshop inventory, service pricing, bay schedule, and map coordinates.'
                : 'Locate nearby mechanic workshops, view transparent service and part prices, and book appointments.'}
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-md bg-zinc-50 border border-zinc-300 text-zinc-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-zinc-700 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Sign In Form */}
          {authMode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      selectedPortalRole === 'business_owner'
                        ? 'owner@workshop.io'
                        : 'customer@example.com'
                    }
                    className="w-full pl-9 pr-3.5 py-2 rounded-md bg-white border border-zinc-300 text-sm text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2 rounded-md bg-white border border-zinc-300 text-sm text-zinc-800 focus:outline-none focus:border-zinc-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <span>
                  {loading
                    ? 'Signing in...'
                    : selectedPortalRole === 'business_owner'
                    ? 'Enter Business Owner Portal'
                    : 'Enter Customer Portal'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            /* Register Form */
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 focus:outline-none focus:border-zinc-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Phone number
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (212) 555-0199"
                      className="w-full pl-8 pr-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 focus:outline-none focus:border-zinc-800"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 focus:outline-none focus:border-zinc-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-800 focus:outline-none focus:border-zinc-800"
                  />
                </div>
              </div>

              {selectedPortalRole === 'business_owner' ? (
                <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                    <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Workshop Profile &amp; Location</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={workshopName}
                      onChange={(e) => setWorkshopName(e.target.value)}
                      placeholder="Workshop Name"
                      className="px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs text-zinc-800"
                    />
                    <input
                      type="text"
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      placeholder="Specialty"
                      className="px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs text-zinc-800"
                    />
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Street Address"
                      className="px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs text-zinc-800"
                    />
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City, State"
                      className="px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs text-zinc-800"
                    />
                    <input
                      type="number"
                      step="any"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                      placeholder="Latitude"
                      className="px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs font-mono text-zinc-800"
                    />
                    <input
                      type="number"
                      step="any"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                      placeholder="Longitude"
                      className="px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs font-mono text-zinc-800"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                    <Car className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Vehicle Details</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={vehicleMake}
                      onChange={(e) => setVehicleMake(e.target.value)}
                      placeholder="Make (e.g. Honda)"
                      className="px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs text-zinc-800"
                    />
                    <input
                      type="text"
                      value={vehicleModel}
                      onChange={(e) => setVehicleModel(e.target.value)}
                      placeholder="Model (e.g. Civic)"
                      className="px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs text-zinc-800"
                    />
                    <input
                      type="number"
                      value={vehicleYear}
                      onChange={(e) => setVehicleYear(e.target.value)}
                      placeholder="Year"
                      className="px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs font-mono text-zinc-800"
                    />
                    <input
                      type="text"
                      value={licensePlate}
                      onChange={(e) => setLicensePlate(e.target.value)}
                      placeholder="License Plate"
                      className="px-3 py-1.5 rounded bg-white border border-zinc-300 text-xs font-mono uppercase text-zinc-800"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <span>
                  {loading ? 'Creating account...' : 'Create Account & Sign In'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          {/* Toggle Login / Register */}
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'register' : 'login');
                setErrorMsg('');
              }}
              className="text-xs text-zinc-500 hover:text-zinc-900 underline underline-offset-4"
            >
              {authMode === 'login'
                ? `Need a ${
                    selectedPortalRole === 'business_owner'
                      ? 'Business Owner'
                      : 'Customer'
                  } account? Register here`
                : 'Already have an account? Sign in instead'}
            </button>
          </div>

          {/* Pre-configured Accounts for the Selected Portal */}
          {authMode === 'login' && filteredDemoAccounts.length > 0 && (
            <div className="pt-5 border-t border-zinc-200 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>
                  Available{' '}
                  {selectedPortalRole === 'business_owner'
                    ? 'Workshop Partner'
                    : 'Customer'}{' '}
                  Accounts
                </span>
                <span className="font-mono">Password: password123</span>
              </div>
              <div className="space-y-1.5">
                {filteredDemoAccounts.map((acc) => {
                  const isFilled = email === acc.email;
                  return (
                    <button
                      key={acc._id}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword('password123');
                      }}
                      className={`w-full px-3 py-2 rounded-md border text-left flex items-center justify-between text-xs transition-colors ${
                        isFilled
                          ? 'bg-zinc-100 border-zinc-400 text-zinc-900'
                          : 'bg-white border-zinc-200 hover:bg-zinc-50 text-zinc-600'
                      }`}
                    >
                      <div className="truncate pr-2">
                        <span className="font-medium text-zinc-800">
                          {acc.role === 'business_owner'
                            ? acc.workshopProfile?.workshopName || acc.name
                            : acc.name}
                        </span>
                        <span className="text-zinc-400 mx-1.5">•</span>
                        <span className="font-mono text-[11px] text-zinc-500">
                          {acc.email}
                        </span>
                      </div>
                      {isFilled && (
                        <Check className="w-3.5 h-3.5 text-zinc-800 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="h-12 border-t border-zinc-200 px-6 flex items-center justify-between text-[11px] text-zinc-400">
        <span>AutoMechanix Workspace</span>
        <span>Separate Customer &amp; Business Authentication</span>
      </footer>
    </div>
  );
}
