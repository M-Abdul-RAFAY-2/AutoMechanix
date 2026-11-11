const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ServiceItem = require('../models/ServiceItem');
const Booking = require('../models/Booking');

let isMongoConnected = false;

// Helper to get YYYY-MM-DD offset from today
const getDateOffset = (daysOffset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Haversine formula to calculate distance in kilometers between two coordinates
const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (
    lat1 === undefined ||
    lon1 === undefined ||
    lat2 === undefined ||
    lon2 === undefined
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth's mean radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
};

// Pre-seeded realistic workshops, customers, services/parts, and bookings
const createInitialSeedData = () => {
  const passwordHash = bcrypt.hashSync('password123', 10);
  const today = getDateOffset(0);
  const tomorrow = getDateOffset(1);
  const dayAfter = getDateOffset(2);

  const users = [
    {
      _id: '673200000000000000000101',
      name: 'Marcus Vance',
      email: 'marcus@apexauto.io',
      password: passwordHash,
      role: 'business_owner',
      phone: '+1 (212) 555-0148',
      workshopProfile: {
        workshopName: 'Apex Precision Auto & Diagnostics',
        description:
          'ASE-Certified master technicians specializing in preventative maintenance, precision oil & filter service, brake systems, and computer diagnostics.',
        specialty: 'General Repair & Diagnostics',
        address: '418 W 42nd St, Hell\'s Kitchen',
        city: 'New York, NY',
        openHours: '08:00 AM - 06:00 PM',
        bayCount: 5,
        rating: 4.9,
        reviewCount: 142,
        isVerified: true,
        location: {
          type: 'Point',
          coordinates: [-73.9934, 40.7589], // Midtown West
        },
      },
      vehicleInfo: {},
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000102',
      name: 'Elena Rostova',
      email: 'elena@voltgarage.io',
      password: passwordHash,
      role: 'business_owner',
      phone: '+1 (212) 555-0192',
      workshopProfile: {
        workshopName: 'Volt & Torque Hybrid/EV Garage',
        description:
          'Modern high-voltage and internal combustion service center. Thermal coolant flushes, regenerative brake service, cabin filtration, and OEM parts.',
        specialty: 'EV, Hybrid & Modern Imports',
        address: '215 Lafayette St, SoHo',
        city: 'New York, NY',
        openHours: '07:30 AM - 06:30 PM',
        bayCount: 4,
        rating: 4.8,
        reviewCount: 98,
        isVerified: true,
        location: {
          type: 'Point',
          coordinates: [-73.9977, 40.7223], // SoHo
        },
      },
      vehicleInfo: {},
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000103',
      name: 'Devon Brooks',
      email: 'devon@ironworksauto.io',
      password: passwordHash,
      role: 'business_owner',
      phone: '+1 (718) 555-0277',
      workshopProfile: {
        workshopName: 'Brooklyn Ironworks Motor Club',
        description:
          'Full-service performance & daily-driver workshop. Suspension geometry, laser alignment, oil/filter packages, and performance brake hardware.',
        specialty: 'Brakes, Suspension & Performance',
        address: '134 Wythe Ave, Williamsburg',
        city: 'Brooklyn, NY',
        openHours: '08:30 AM - 07:00 PM',
        bayCount: 6,
        rating: 4.9,
        reviewCount: 187,
        isVerified: true,
        location: {
          type: 'Point',
          coordinates: [-73.9592, 40.7202], // Williamsburg
        },
      },
      vehicleInfo: {},
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000104',
      name: 'Tariq Mahmood',
      email: 'tariq@hudsonbaymotors.io',
      password: passwordHash,
      role: 'business_owner',
      phone: '+1 (201) 555-0311',
      workshopProfile: {
        workshopName: 'Hudson Bay Tire & Express Lube',
        description:
          'Fast-turnaround express oil changes, OEM filter replacements, battery testing, and multi-point safety inspections with transparent pricing.',
        specialty: 'Express Lube, Filters & Tires',
        address: '88 Newark Ave, Downtown',
        city: 'Jersey City, NJ',
        openHours: '08:00 AM - 05:30 PM',
        bayCount: 4,
        rating: 4.7,
        reviewCount: 76,
        isVerified: true,
        location: {
          type: 'Point',
          coordinates: [-74.0431, 40.7215], // Jersey City
        },
      },
      vehicleInfo: {},
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000201',
      name: 'Alex Mercer',
      email: 'alex.mercer@customer.io',
      password: passwordHash,
      role: 'customer',
      phone: '+1 (917) 555-0420',
      workshopProfile: {},
      vehicleInfo: {
        make: 'Honda',
        model: 'Civic Touring',
        year: 2023,
        licensePlate: 'NY-KXZ-4821',
      },
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000202',
      name: 'Samantha Chen',
      email: 'samantha.chen@customer.io',
      password: passwordHash,
      role: 'customer',
      phone: '+1 (646) 555-0819',
      workshopProfile: {},
      vehicleInfo: {
        make: 'BMW',
        model: '330i xDrive',
        year: 2022,
        licensePlate: 'NY-BMX-9012',
      },
      createdAt: new Date().toISOString(),
    },
  ];

  const serviceItems = [
    // Workshop 1: Apex Precision Auto & Diagnostics
    {
      _id: '673200000000000000000301',
      workshop: '673200000000000000000101',
      name: 'Full Synthetic Oil & Filter Change',
      category: 'service',
      subCategory: 'Maintenance',
      sku: 'SRV-OIL-101',
      description:
        'Complete engine oil drain and refill up to 6 quarts of 0W-20 / 5W-30 full synthetic oil, new OEM-spec spin-on filter, and 27-point digital safety inspection.',
      price: 89.99,
      estimatedDuration: 45,
      stockQuantity: 99,
      inStock: true,
      warrantyMonths: 6,
    },
    {
      _id: '673200000000000000000302',
      workshop: '673200000000000000000101',
      name: 'Engine & Cabin Dual Filter Change Service',
      category: 'service',
      subCategory: 'Filters & Fluids',
      sku: 'SRV-FLT-102',
      description:
        'Replacement of both engine intake air filter and activated-carbon HEPA cabin air filter, including HVAC intake sanitization.',
      price: 64.5,
      estimatedDuration: 30,
      stockQuantity: 99,
      inStock: true,
      warrantyMonths: 12,
    },
    {
      _id: '673200000000000000000303',
      workshop: '673200000000000000000101',
      name: 'Front Ceramic Brake Pad & Rotor Resurfacing',
      category: 'service',
      subCategory: 'Brakes',
      sku: 'SRV-BRK-103',
      description:
        'Installation of low-dust ceramic brake pads, precision rotor resurfacing, caliper slide pin lubrication, and DOT-4 brake fluid top-off.',
      price: 249.0,
      estimatedDuration: 90,
      stockQuantity: 99,
      inStock: true,
      warrantyMonths: 24,
    },
    {
      _id: '673200000000000000000304',
      workshop: '673200000000000000000101',
      name: 'OBD-II Deep Computer & Sensor Diagnostic Scan',
      category: 'service',
      subCategory: 'Diagnostics',
      sku: 'SRV-DGN-104',
      description:
        'Full bi-directional OEM telemetry scan for Check Engine, ABS, Airbag, and transmission fault codes with printed live-data health report.',
      price: 75.0,
      estimatedDuration: 45,
      stockQuantity: 99,
      inStock: true,
      warrantyMonths: 3,
    },
    {
      _id: '673200000000000000000305',
      workshop: '673200000000000000000101',
      name: 'Mobil 1 Advanced Full Synthetic 5W-30 (5-Quart Jug)',
      category: 'part',
      subCategory: 'Filters & Fluids',
      sku: 'PRT-OIL-530',
      description:
        'API SP / ILSAC GF-6A certified full synthetic motor oil engineered for turbo and high-compression engines.',
      price: 38.99,
      estimatedDuration: 0,
      stockQuantity: 42,
      inStock: true,
      warrantyMonths: 12,
    },
    {
      _id: '673200000000000000000306',
      workshop: '673200000000000000000101',
      name: 'Bosch DistancePlus High-Capacity Oil Filter',
      category: 'part',
      subCategory: 'Filters & Fluids',
      sku: 'PRT-FLT-204',
      description:
        '99.9% efficiency synthetic media oil filter with silicone anti-drainback valve for cold-start protection.',
      price: 16.5,
      estimatedDuration: 0,
      stockQuantity: 65,
      inStock: true,
      warrantyMonths: 12,
    },
    {
      _id: '673200000000000000000307',
      workshop: '673200000000000000000101',
      name: 'Akebono ProACT Ultra-Premium Ceramic Brake Pads',
      category: 'part',
      subCategory: 'Brakes',
      sku: 'PRT-BRK-880',
      description:
        'OEM-grade ceramic front brake pad kit with stainless steel acoustic shims. Zero break-in required.',
      price: 84.0,
      estimatedDuration: 0,
      stockQuantity: 18,
      inStock: true,
      warrantyMonths: 24,
    },

    // Workshop 2: Volt & Torque Hybrid/EV Garage
    {
      _id: '673200000000000000000308',
      workshop: '673200000000000000000102',
      name: 'Hybrid Engine 0W-16 Ultra-Low Viscosity Oil & Filter Service',
      category: 'service',
      subCategory: 'Maintenance',
      sku: 'SRV-HYB-201',
      description:
        'Specialized 0W-16 synthetic oil & OEM filter change tailored for frequent start-stop hybrid powertrains, plus HV inverter coolant check.',
      price: 94.0,
      estimatedDuration: 45,
      stockQuantity: 99,
      inStock: true,
      warrantyMonths: 12,
    },
    {
      _id: '673200000000000000000309',
      workshop: '673200000000000000000102',
      name: 'HEPA Activated Carbon Cabin Filter Installation',
      category: 'service',
      subCategory: 'Filters & Fluids',
      sku: 'SRV-CAB-202',
      description:
        'Multi-layer HEPA + activated charcoal cabin filter replacement blocking 99.5% of PM2.5 particulates and exhaust odors.',
      price: 59.0,
      estimatedDuration: 25,
      stockQuantity: 99,
      inStock: true,
      warrantyMonths: 12,
    },
    {
      _id: '673200000000000000000310',
      workshop: '673200000000000000000102',
      name: 'Odyssey AGM Group 48 Heavy-Duty 12V Battery',
      category: 'part',
      subCategory: 'Electrical',
      sku: 'PRT-BAT-748',
      description:
        'Absorbed Glass Mat (AGM) deep-cycle auxiliary and starter battery with 760 CCA for start-stop and EV 12V systems.',
      price: 219.0,
      estimatedDuration: 0,
      stockQuantity: 11,
      inStock: true,
      warrantyMonths: 36,
    },

    // Workshop 3: Brooklyn Ironworks Motor Club
    {
      _id: '673200000000000000000311',
      workshop: '673200000000000000000103',
      name: 'Liqui Moly 5W-40 European Spec Oil & Mann Filter Service',
      category: 'service',
      subCategory: 'Maintenance',
      sku: 'SRV-EUR-301',
      description:
        'German-engineered Liqui Moly Leichtlauf 5W-40 oil change with OEM Mann cartridge filter and crush washer replacement.',
      price: 115.0,
      estimatedDuration: 60,
      stockQuantity: 99,
      inStock: true,
      warrantyMonths: 12,
    },
    {
      _id: '673200000000000000000312',
      workshop: '673200000000000000000103',
      name: '4-Wheel Laser Alignment & Suspension Geometry Check',
      category: 'service',
      subCategory: 'Tires & Suspension',
      sku: 'SRV-ALG-302',
      description:
        'Hunter HawkEye Elite 4-wheel laser camber, caster, and toe alignment with digital steering angle sensor calibration.',
      price: 139.0,
      estimatedDuration: 60,
      stockQuantity: 99,
      inStock: true,
      warrantyMonths: 12,
    },
    {
      _id: '673200000000000000000313',
      workshop: '673200000000000000000103',
      name: 'Brembo Cross-Drilled Front Rotor Pair (340mm)',
      category: 'part',
      subCategory: 'Brakes',
      sku: 'PRT-BRM-340',
      description:
        'UV-coated high-carbon vented and cross-drilled brake rotors for superior heat dissipation and wet-weather bite.',
      price: 235.0,
      estimatedDuration: 0,
      stockQuantity: 8,
      inStock: true,
      warrantyMonths: 24,
    },

    // Workshop 4: Hudson Bay Tire & Express Lube
    {
      _id: '673200000000000000000314',
      workshop: '673200000000000000000104',
      name: 'Express 30-Min Synthetic Blend Oil & Filter Change',
      category: 'service',
      subCategory: 'Maintenance',
      sku: 'SRV-EXP-401',
      description:
        'Rapid 30-minute oil and filter change, tire pressure adjustment, windshield washer refill, and battery voltage test.',
      price: 59.99,
      estimatedDuration: 30,
      stockQuantity: 99,
      inStock: true,
      warrantyMonths: 6,
    },
    {
      _id: '673200000000000000000315',
      workshop: '673200000000000000000104',
      name: 'NGK Laser Iridium Spark Plug Set (4-Pack)',
      category: 'part',
      subCategory: 'Engine',
      sku: 'PRT-NGK-404',
      description:
        'Fine-wire iridium center electrode spark plugs for crisp ignition, fuel efficiency, and 100,000-mile durability.',
      price: 54.0,
      estimatedDuration: 0,
      stockQuantity: 29,
      inStock: true,
      warrantyMonths: 24,
    },
  ];

  const bookings = [
    {
      _id: '673200000000000000000401',
      bookingCode: 'AMX-8492',
      customer: '673200000000000000000201',
      customerName: 'Alex Mercer',
      customerEmail: 'alex.mercer@customer.io',
      customerPhone: '+1 (917) 555-0420',
      workshop: '673200000000000000000101',
      workshopName: 'Apex Precision Auto & Diagnostics',
      serviceItem: '673200000000000000000301',
      items: [
        {
          serviceItem: '673200000000000000000301',
          name: 'Full Synthetic Oil & Filter Change',
          category: 'service',
          sku: 'SRV-OIL-101',
          price: 89.99,
          quantity: 1,
        },
        {
          serviceItem: '673200000000000000000306',
          name: 'Bosch DistancePlus High-Capacity Oil Filter',
          category: 'part',
          sku: 'PRT-FLT-204',
          price: 16.5,
          quantity: 1,
        },
      ],
      scheduledDate: today,
      timeSlot: '09:00 AM',
      vehicleDetails: {
        make: 'Honda',
        model: 'Civic Touring',
        year: 2023,
        licensePlate: 'NY-KXZ-4821',
        notes: 'Please reset maintenance minder oil life to 100%.',
      },
      totalPrice: 106.49,
      status: 'in_progress',
      bayAssigned: 'Bay 1',
      mechanicNotes: 'Vehicle on lift in Bay 1; draining oil and inspecting undercarriage.',
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000402',
      bookingCode: 'AMX-8510',
      customer: '673200000000000000000202',
      customerName: 'Samantha Chen',
      customerEmail: 'samantha.chen@customer.io',
      customerPhone: '+1 (646) 555-0819',
      workshop: '673200000000000000000101',
      workshopName: 'Apex Precision Auto & Diagnostics',
      serviceItem: '673200000000000000000303',
      items: [
        {
          serviceItem: '673200000000000000000303',
          name: 'Front Ceramic Brake Pad & Rotor Resurfacing',
          category: 'service',
          sku: 'SRV-BRK-103',
          price: 249.0,
          quantity: 1,
        },
      ],
      scheduledDate: today,
      timeSlot: '11:00 AM',
      vehicleDetails: {
        make: 'BMW',
        model: '330i xDrive',
        year: 2022,
        licensePlate: 'NY-BMX-9012',
        notes: 'Slight squeak under light braking at low speeds.',
      },
      totalPrice: 249.0,
      status: 'confirmed',
      bayAssigned: 'Bay 2',
      mechanicNotes: 'Parts staged at Bay 2 workbench.',
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000403',
      bookingCode: 'AMX-8534',
      customer: '673200000000000000000201',
      customerName: 'Daniel Kowalski',
      customerEmail: 'd.kowalski@fleetmail.io',
      customerPhone: '+1 (347) 555-0633',
      workshop: '673200000000000000000101',
      workshopName: 'Apex Precision Auto & Diagnostics',
      serviceItem: '673200000000000000000302',
      items: [
        {
          serviceItem: '673200000000000000000302',
          name: 'Engine & Cabin Dual Filter Change Service',
          category: 'service',
          sku: 'SRV-FLT-102',
          price: 64.5,
          quantity: 1,
        },
        {
          serviceItem: '673200000000000000000304',
          name: 'OBD-II Deep Computer & Sensor Diagnostic Scan',
          category: 'service',
          sku: 'SRV-DGN-104',
          price: 75.0,
          quantity: 1,
        },
      ],
      scheduledDate: today,
      timeSlot: '02:30 PM',
      vehicleDetails: {
        make: 'Ford',
        model: 'F-150 Lariat',
        year: 2021,
        licensePlate: 'NJ-TRK-7710',
        notes: 'Intermittent O2 sensor code P0420.',
      },
      totalPrice: 139.5,
      status: 'pending',
      bayAssigned: 'Bay 3',
      mechanicNotes: '',
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000404',
      bookingCode: 'AMX-8601',
      customer: '673200000000000000000202',
      customerName: 'Samantha Chen',
      customerEmail: 'samantha.chen@customer.io',
      customerPhone: '+1 (646) 555-0819',
      workshop: '673200000000000000000101',
      workshopName: 'Apex Precision Auto & Diagnostics',
      serviceItem: '673200000000000000000301',
      items: [
        {
          serviceItem: '673200000000000000000301',
          name: 'Full Synthetic Oil & Filter Change',
          category: 'service',
          sku: 'SRV-OIL-101',
          price: 89.99,
          quantity: 1,
        },
      ],
      scheduledDate: tomorrow,
      timeSlot: '10:30 AM',
      vehicleDetails: {
        make: 'Audi',
        model: 'Q5 Quattro',
        year: 2023,
        licensePlate: 'NY-AUD-3319',
        notes: 'Second family vehicle scheduled for routine interval.',
      },
      totalPrice: 89.99,
      status: 'confirmed',
      bayAssigned: 'Bay 1',
      mechanicNotes: '',
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000405',
      bookingCode: 'AMX-8629',
      customer: '673200000000000000000201',
      customerName: 'Alex Mercer',
      customerEmail: 'alex.mercer@customer.io',
      customerPhone: '+1 (917) 555-0420',
      workshop: '673200000000000000000102',
      workshopName: 'Volt & Torque Hybrid/EV Garage',
      serviceItem: '673200000000000000000309',
      items: [
        {
          serviceItem: '673200000000000000000309',
          name: 'HEPA Activated Carbon Cabin Filter Installation',
          category: 'service',
          sku: 'SRV-CAB-202',
          price: 59.0,
          quantity: 1,
        },
      ],
      scheduledDate: dayAfter,
      timeSlot: '01:00 PM',
      vehicleDetails: {
        make: 'Honda',
        model: 'Civic Touring',
        year: 2023,
        licensePlate: 'NY-KXZ-4821',
        notes: 'HVAC airflow check requested.',
      },
      totalPrice: 59.0,
      status: 'confirmed',
      bayAssigned: 'Bay 2',
      mechanicNotes: '',
      createdAt: new Date().toISOString(),
    },
  ];

  return { users, serviceItems, bookings };
};

// In-memory store (used when MongoDB is not running locally)
const memoryStore = createInitialSeedData();

const seedMongoIfEmpty = async () => {
  try {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      const seed = createInitialSeedData();
      await User.insertMany(seed.users);
      await ServiceItem.insertMany(seed.serviceItems);
      await Booking.insertMany(seed.bookings);
      console.log('[AutoMechanix DB] Seeded MongoDB with initial workshops, services, parts, and bookings.');
    }
  } catch (err) {
    console.warn('[AutoMechanix DB] Seed warning:', err.message);
  }
};

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/automechanix';
  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 2500,
    });
    isMongoConnected = true;
    console.log(`[AutoMechanix DB] MongoDB connected: ${mongoUri}`);
    await seedMongoIfEmpty();
  } catch (error) {
    isMongoConnected = false;
    console.log(
      `[AutoMechanix DB] MongoDB not reachable at ${mongoUri} (${error.message}). Running with pre-seeded In-Memory MVC Data Store.`
    );
  }
};

const getDbStatus = () => ({
  isMongoConnected,
  mode: isMongoConnected ? 'mongodb' : 'in-memory-mvc',
});

module.exports = {
  connectDB,
  getDbStatus,
  memoryStore,
  calculateDistanceKm,
  getDateOffset,
};
