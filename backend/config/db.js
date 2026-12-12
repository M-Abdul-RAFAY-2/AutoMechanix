const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ServiceItem = require('../models/ServiceItem');
const Booking = require('../models/Booking');
const RentalVehicle = require('../models/RentalVehicle');
const RentalBooking = require('../models/RentalBooking');
const Review = require('../models/Review');

let isMongoConnected = false;
let connectionPromise = null;

const isReadOnlyEnv = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    __dirname.startsWith('/var/task')
);
const STORE_DIR = isReadOnlyEnv
  ? path.join('/tmp', 'data')
  : path.join(__dirname, '..', 'data');
let STORE_FILE = path.join(STORE_DIR, 'store.json');
const STORE_VERSION = 3;

const getDateOffset = (daysOffset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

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
  const R = 6371;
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

const createInitialSeedData = () => {
  const passwordHash = bcrypt.hashSync('password123', 10);
  const yesterday = getDateOffset(-1);
  const threeDaysAgo = getDateOffset(-3);
  const today = getDateOffset(0);
  const tomorrow = getDateOffset(1);
  const dayAfter = getDateOffset(2);
  const inFourDays = getDateOffset(4);
  const inSixDays = getDateOffset(6);

  const users = [
    {
      _id: '673200000000000000000101',
      name: 'Marcus Vance',
      email: 'marcus@apexauto.io',
      password: passwordHash,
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
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000102',
      name: 'Elena Rostova',
      email: 'elena@voltgarage.io',
      password: passwordHash,
      role: 'business_owner',
      phone: '+1 (212) 555-0192',
      driverLicense: {},
      workshopProfile: {
        workshopName: 'Volt & Torque EV Service & Mobility',
        description:
          'High-voltage EV, hybrid repair facility, and zero-emission rental depot in SoHo. Thermal coolant flushes, regenerative brakes, and Tesla/EV daily rentals.',
        specialty: 'EV, Hybrid & Electric Rentals',
        address: '215 Lafayette St, SoHo',
        city: 'New York, NY',
        openHours: '07:30 AM - 06:30 PM',
        bayCount: 4,
        rating: 4.8,
        reviewCount: 99,
        isVerified: true,
        image: '/images/workshop-volt.jpg',
        offersRentals: true,
        offersRepairs: true,
        amenities: [
          'DC Fast Charging',
          'EV Courtesy Fleet',
          'Battery Diagnostics',
          'Contactless Pickup',
        ],
        location: {
          type: 'Point',
          coordinates: [-73.9977, 40.7223],
        },
      },
      vehicleInfo: {},
      savedVehicles: [],
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000103',
      name: 'Devon Brooks',
      email: 'devon@ironworksauto.io',
      password: passwordHash,
      role: 'business_owner',
      phone: '+1 (718) 555-0277',
      driverLicense: {},
      workshopProfile: {
        workshopName: 'Brooklyn Ironworks Motor & Fleet Club',
        description:
          'Performance workshop & curated sports/SUV rental fleet in Williamsburg. Hunter laser alignments, European maintenance, and weekend grand tourers.',
        specialty: 'Brakes, Performance & Touring Fleet',
        address: '134 Wythe Ave, Williamsburg',
        city: 'Brooklyn, NY',
        openHours: '08:30 AM - 07:00 PM',
        bayCount: 6,
        rating: 4.9,
        reviewCount: 189,
        isVerified: true,
        image: '/images/workshop-ironworks.jpg',
        offersRentals: true,
        offersRepairs: true,
        amenities: [
          'Hunter Laser Alignment',
          'Performance Fleet',
          'Valet Pickup',
          'OEM Parts Vault',
        ],
        location: {
          type: 'Point',
          coordinates: [-73.9592, 40.7202],
        },
      },
      vehicleInfo: {},
      savedVehicles: [],
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000104',
      name: 'Tariq Mahmood',
      email: 'tariq@hudsonbaymotors.io',
      password: passwordHash,
      role: 'business_owner',
      phone: '+1 (201) 555-0311',
      driverLicense: {},
      workshopProfile: {
        workshopName: 'Hudson Bay Express Repair & Commercial Fleet',
        description:
          'Fast-turnaround express lube, tire service, commercial vans, and heavy-duty truck rentals with transparent upfront pricing.',
        specialty: 'Express Lube, Commercial Vans & Trucks',
        address: '88 Newark Ave, Downtown',
        city: 'Jersey City, NJ',
        openHours: '08:00 AM - 05:30 PM',
        bayCount: 4,
        rating: 4.7,
        reviewCount: 78,
        isVerified: true,
        image: '/images/workshop-hudson.jpg',
        offersRentals: true,
        offersRepairs: true,
        amenities: [
          '30-Min Express Lube',
          'Cargo & Truck Rentals',
          'Commercial Accounts',
          'Tire Road Hazard',
        ],
        location: {
          type: 'Point',
          coordinates: [-74.0431, 40.7215],
        },
      },
      vehicleInfo: {},
      savedVehicles: [],
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000201',
      name: 'Alex Mercer',
      email: 'alex.mercer@customer.io',
      password: passwordHash,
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
          vin: '2HGFE1F9XPH504821',
          color: 'Sonic Grey Pearl',
          mileage: 24350,
          lastServiceDate: threeDaysAgo,
        },
        {
          _id: '673200000000000000000902',
          make: 'Subaru',
          model: 'Outback Wilderness',
          year: 2024,
          licensePlate: 'NY-OBK-7190',
          vin: '4S4BTGPDXR3117190',
          color: 'Geyser Blue',
          mileage: 11800,
          lastServiceDate: '',
        },
      ],
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000202',
      name: 'Samantha Chen',
      email: 'samantha.chen@customer.io',
      password: passwordHash,
      role: 'customer',
      phone: '+1 (646) 555-0819',
      driverLicense: {
        number: 'NY-312-990-418',
        state: 'NY',
        expiryDate: '2030-03-22',
        verified: true,
      },
      workshopProfile: {},
      vehicleInfo: {
        make: 'BMW',
        model: '330i xDrive',
        year: 2022,
        licensePlate: 'NY-BMX-9012',
      },
      savedVehicles: [
        {
          _id: '673200000000000000000903',
          make: 'BMW',
          model: '330i xDrive',
          year: 2022,
          licensePlate: 'NY-BMX-9012',
          vin: '3MW5R7J09N8C29012',
          color: 'Mineral White',
          mileage: 31200,
          lastServiceDate: '',
        },
        {
          _id: '673200000000000000000904',
          make: 'Audi',
          model: 'Q5 Quattro',
          year: 2023,
          licensePlate: 'NY-AUD-3319',
          vin: 'WA1EAAFYXP2043319',
          color: 'Navarra Blue',
          mileage: 18900,
          lastServiceDate: '',
        },
      ],
      createdAt: new Date().toISOString(),
    },
  ];

  const rentalVehicles = [
    // Hub 1: Apex Precision Auto & Fleet Hub
    {
      _id: '673200000000000000000501',
      workshop: '673200000000000000000101',
      make: 'BMW',
      model: '330i xDrive M-Sport',
      year: 2025,
      trim: 'Executive Package',
      category: 'Sedan',
      licensePlate: 'APX-330M',
      vin: '3MW89FF08S8D40112',
      color: 'Skyscraper Grey Metallic',
      transmission: 'Automatic',
      fuelType: 'Gasoline',
      seats: 5,
      mileage: 9420,
      dailyRate: 89,
      weeklyRate: 549,
      securityDeposit: 250,
      image: '/images/car-sedan.jpg',
      features: ['AWD', 'Apple CarPlay', 'Heated Seats', 'Adaptive Cruise', '360 Camera'],
      status: 'available',
      fuelLevel: 95,
      nextServiceMileage: 15000,
      lastInspectionDate: yesterday,
      conditionNotes: 'Freshly detailed and multi-point inspected. Courtesy loaner eligible.',
      rating: 4.9,
      tripsCount: 34,
      isCourtesyLoaner: true,
    },
    {
      _id: '673200000000000000000502',
      workshop: '673200000000000000000101',
      make: 'Audi',
      model: 'Q5 Prestige Quattro',
      year: 2024,
      trim: 'S-Line AWD',
      category: 'SUV',
      licensePlate: 'APX-Q590',
      vin: 'WA1EAAFY5R2098502',
      color: 'Navarra Blue Metallic',
      transmission: 'Automatic',
      fuelType: 'Hybrid',
      seats: 5,
      mileage: 14850,
      dailyRate: 109,
      weeklyRate: 679,
      securityDeposit: 300,
      image: '/images/car-suv.jpg',
      features: ['Quattro AWD', 'Panoramic Roof', 'Bang & Olufsen Audio', 'Navigation', 'Wireless Charging'],
      status: 'rented',
      fuelLevel: 80,
      nextServiceMileage: 20000,
      lastInspectionDate: threeDaysAgo,
      conditionNotes: 'Currently out on active reservation RNT-4102.',
      rating: 4.9,
      tripsCount: 41,
      isCourtesyLoaner: true,
    },
    {
      _id: '673200000000000000000503',
      workshop: '673200000000000000000101',
      make: 'Ford',
      model: 'F-150 Lariat Hybrid',
      year: 2024,
      trim: 'PowerBoost 4x4',
      category: 'Truck',
      licensePlate: 'APX-F150',
      vin: '1FTFW1ED7RFA40503',
      color: 'Carbonized Grey',
      transmission: 'Automatic',
      fuelType: 'Hybrid',
      seats: 5,
      mileage: 19680,
      dailyRate: 118,
      weeklyRate: 720,
      securityDeposit: 350,
      image: '/images/car-truck.jpg',
      features: ['4x4 Crew Cab', 'Pro Power Onboard', 'Tow Package', 'Bed Liner', 'Apple CarPlay'],
      status: 'in_maintenance',
      fuelLevel: 65,
      nextServiceMileage: 20000,
      lastInspectionDate: threeDaysAgo,
      conditionNotes: 'Scheduled in Bay 4 for 20k-mile brake & synthetic oil turnaround.',
      rating: 4.8,
      tripsCount: 27,
      isCourtesyLoaner: false,
    },

    // Hub 2: Volt & Torque EV Service & Mobility
    {
      _id: '673200000000000000000504',
      workshop: '673200000000000000000102',
      make: 'Tesla',
      model: 'Model Y Long Range',
      year: 2025,
      trim: 'Dual Motor AWD',
      category: 'EV / Hybrid',
      licensePlate: 'VLT-EV01',
      vin: '7SAYGDEE5SF500504',
      color: 'Pearl White Multi-Coat',
      transmission: 'Automatic',
      fuelType: 'Electric',
      seats: 5,
      mileage: 6150,
      dailyRate: 98,
      weeklyRate: 599,
      securityDeposit: 300,
      image: '/images/car-ev.jpg',
      features: ['330-Mi Range', 'Autopilot', 'Supercharger Access', 'Glass Roof', 'Sentry Mode'],
      status: 'available',
      fuelLevel: 94,
      nextServiceMileage: 25000,
      lastInspectionDate: yesterday,
      conditionNotes: 'Charged to 94%. Cabin HEPA filter replaced this week.',
      rating: 5.0,
      tripsCount: 52,
      isCourtesyLoaner: true,
    },
    {
      _id: '673200000000000000000505',
      workshop: '673200000000000000000102',
      make: 'Polestar',
      model: '2 Long Range Dual Motor',
      year: 2024,
      trim: 'Pilot + Plus Pack',
      category: 'EV / Hybrid',
      licensePlate: 'VLT-PS22',
      vin: 'YS3ED48E4R3000505',
      color: 'Magnesium Silver',
      transmission: 'Automatic',
      fuelType: 'Electric',
      seats: 5,
      mileage: 11200,
      dailyRate: 92,
      weeklyRate: 560,
      securityDeposit: 250,
      image: '/images/car-compact.jpg',
      features: ['Google Built-In', 'Harman Kardon Audio', 'AWD', 'Heat Pump', 'Pixel LED'],
      status: 'available',
      fuelLevel: 88,
      nextServiceMileage: 20000,
      lastInspectionDate: yesterday,
      conditionNotes: 'Software v3.1 updated, tire tread 7/32".',
      rating: 4.8,
      tripsCount: 29,
      isCourtesyLoaner: true,
    },

    // Hub 3: Brooklyn Ironworks Motor & Fleet Club
    {
      _id: '673200000000000000000506',
      workshop: '673200000000000000000103',
      make: 'Ford',
      model: 'Mustang GT Premium',
      year: 2024,
      trim: '5.0L V8 Performance',
      category: 'Sports',
      licensePlate: 'BK-GT500',
      vin: '1FA6P8CF0R5400506',
      color: 'Rapid Red Metallic',
      transmission: 'Automatic',
      fuelType: 'Gasoline',
      seats: 4,
      mileage: 8340,
      dailyRate: 135,
      weeklyRate: 810,
      securityDeposit: 450,
      image: '/images/car-coupe.jpg',
      features: ['Active Valve Exhaust', 'Brembo Brakes', 'MagneRide', 'Recaro Seats', 'Track Apps'],
      status: 'available',
      fuelLevel: 92,
      nextServiceMileage: 12000,
      lastInspectionDate: yesterday,
      conditionNotes: 'Alignment verified on Hunter rack. Michelin Pilot Sport 4S at 85%.',
      rating: 4.9,
      tripsCount: 23,
      isCourtesyLoaner: false,
    },
    {
      _id: '673200000000000000000507',
      workshop: '673200000000000000000103',
      make: 'Audi',
      model: 'SQ5 Sportback',
      year: 2025,
      trim: 'Black Optic AWD',
      category: 'SUV',
      licensePlate: 'BK-SQ50',
      vin: 'WA1B4AFY6S2000507',
      color: 'Ultra Blue Metallic',
      transmission: 'Automatic',
      fuelType: 'Gasoline',
      seats: 5,
      mileage: 14950,
      dailyRate: 124,
      weeklyRate: 745,
      securityDeposit: 350,
      image: '/images/car-sport-suv.jpg',
      features: ['Turbo V6', 'Air Suspension', 'Carbon Atlas Inlays', 'Apple CarPlay', 'AWD'],
      status: 'inspection_due',
      fuelLevel: 72,
      nextServiceMileage: 15000,
      lastInspectionDate: threeDaysAgo,
      conditionNotes: 'Within 50 miles of 15,000-mile scheduled fluid & brake check.',
      rating: 4.9,
      tripsCount: 19,
      isCourtesyLoaner: true,
    },

    // Hub 4: Hudson Bay Express Repair & Commercial Fleet
    {
      _id: '673200000000000000000508',
      workshop: '673200000000000000000104',
      make: 'Mercedes-Benz',
      model: 'Sprinter 2500 High Roof',
      year: 2024,
      trim: '144" WB Cargo / Utility',
      category: 'Van',
      licensePlate: 'NJ-SPR88',
      vin: 'W1Y4EBHY8RT100508',
      color: 'Iridium Silver',
      transmission: 'Automatic',
      fuelType: 'Diesel',
      seats: 3,
      mileage: 22410,
      dailyRate: 112,
      weeklyRate: 660,
      securityDeposit: 400,
      image: '/images/car-van.jpg',
      features: ['High Roof Standing Cargo', 'Backup Camera', 'Tie-Down Rails', 'Blind Spot Assist', 'Bluetooth'],
      status: 'available',
      fuelLevel: 100,
      nextServiceMileage: 30000,
      lastInspectionDate: yesterday,
      conditionNotes: 'Commercial DOT inspection current. Cargo floor sanitized.',
      rating: 4.7,
      tripsCount: 46,
      isCourtesyLoaner: false,
    },
  ];

  const serviceItems = [
    // Workshop 1: Apex Precision Auto & Fleet Hub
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
      lowStockThreshold: 10,
      inStock: true,
      warrantyMonths: 6,
      supplier: 'Apex Service Bay',
      image: '/images/service-oil.jpg',
      isPopular: true,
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
      lowStockThreshold: 10,
      inStock: true,
      warrantyMonths: 12,
      supplier: 'Apex Service Bay',
      image: '/images/service-filters.jpg',
      isPopular: false,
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
      lowStockThreshold: 10,
      inStock: true,
      warrantyMonths: 24,
      supplier: 'Apex Service Bay',
      image: '/images/service-brakes.jpg',
      isPopular: true,
    },
    {
      _id: '673200000000000000000304',
      workshop: '673200000000000000000101',
      name: 'OBD-II Deep Computer & Sensor Diagnostic Scan',
      category: 'service',
      subCategory: 'Diagnostics',
      sku: 'SRV-DGN-104',
      description:
        'Full bi-directional OEM telemetry scan for Check Engine, ABS, Airbag, and transmission fault codes with digital live-data health report.',
      price: 75.0,
      estimatedDuration: 45,
      stockQuantity: 99,
      lowStockThreshold: 10,
      inStock: true,
      warrantyMonths: 3,
      supplier: 'Apex Diagnostics Lab',
      image: '/images/service-diagnostics.jpg',
      isPopular: true,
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
      lowStockThreshold: 12,
      inStock: true,
      warrantyMonths: 12,
      supplier: 'ExxonMobil Direct',
      image: '/images/service-oil.jpg',
      isPopular: false,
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
      stockQuantity: 7,
      lowStockThreshold: 15,
      inStock: true,
      warrantyMonths: 12,
      supplier: 'Bosch OEM Automotive',
      image: '/images/service-oil.jpg',
      isPopular: false,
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
      stockQuantity: 4,
      lowStockThreshold: 8,
      inStock: true,
      warrantyMonths: 24,
      supplier: 'Akebono Brake Corp',
      image: '/images/service-brakes.jpg',
      isPopular: true,
    },

    // Workshop 2: Volt & Torque EV Service & Mobility
    {
      _id: '673200000000000000000308',
      workshop: '673200000000000000000102',
      name: 'Hybrid Engine 0W-16 Oil & HV Inverter Coolant Service',
      category: 'service',
      subCategory: 'Maintenance',
      sku: 'SRV-HYB-201',
      description:
        'Specialized 0W-16 synthetic oil & OEM filter change tailored for start-stop hybrid powertrains, plus HV inverter coolant check.',
      price: 94.0,
      estimatedDuration: 45,
      stockQuantity: 99,
      lowStockThreshold: 10,
      inStock: true,
      warrantyMonths: 12,
      supplier: 'Volt & Torque Bay',
      image: '/images/service-diagnostics.jpg',
      isPopular: true,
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
      lowStockThreshold: 10,
      inStock: true,
      warrantyMonths: 12,
      supplier: 'Volt & Torque Bay',
      image: '/images/service-filters.jpg',
      isPopular: false,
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
      lowStockThreshold: 5,
      inStock: true,
      warrantyMonths: 36,
      supplier: 'EnerSys Odyssey',
      image: '/images/service-battery.jpg',
      isPopular: false,
    },

    // Workshop 3: Brooklyn Ironworks Motor & Fleet Club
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
      lowStockThreshold: 10,
      inStock: true,
      warrantyMonths: 12,
      supplier: 'Liqui Moly USA',
      image: '/images/service-oil.jpg',
      isPopular: true,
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
      lowStockThreshold: 10,
      inStock: true,
      warrantyMonths: 12,
      supplier: 'Ironworks Alignment Rack',
      image: '/images/service-tires.jpg',
      isPopular: true,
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
      stockQuantity: 6,
      lowStockThreshold: 8,
      inStock: true,
      warrantyMonths: 24,
      supplier: 'Brembo North America',
      image: '/images/service-brakes.jpg',
      isPopular: false,
    },

    // Workshop 4: Hudson Bay Express Repair & Commercial Fleet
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
      lowStockThreshold: 10,
      inStock: true,
      warrantyMonths: 6,
      supplier: 'Hudson Bay Express',
      image: '/images/service-oil.jpg',
      isPopular: true,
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
      lowStockThreshold: 10,
      inStock: true,
      warrantyMonths: 24,
      supplier: 'NGK Spark Plugs',
      image: '/images/service-diagnostics.jpg',
      isPopular: false,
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
      workshopName: 'Apex Precision Auto & Fleet Hub',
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
        vin: '2HGFE1F9XPH504821',
        odometer: 24350,
        notes: 'Please reset maintenance minder oil life to 100%.',
      },
      totalPrice: 106.49,
      status: 'in_progress',
      priority: 'normal',
      bayAssigned: 'Bay 1',
      assignedTechnician: 'Carlos Mendez (ASE Master)',
      mechanicNotes:
        'Vehicle on lift in Bay 1; oil drained clean. Noticed front wiper blades streaking and rear brake pads at 3mm.',
      paymentStatus: 'unpaid',
      isFleetMaintenance: false,
      fleetVehicleId: '',
      needsLoanerCar: true,
      linkedRentalId: '673200000000000000000602',
      diagnosticChecklist: [
        { area: 'Engine & Fluids', status: 'pass', notes: 'Fresh 0W-20 synthetic filled, no leaks' },
        { area: 'Brakes & Rotors', status: 'attention', notes: 'Rear pads at 3mm — recommend replacement soon' },
        { area: 'Tires & Alignment', status: 'pass', notes: '6/32" tread even across all 4 corners' },
        { area: 'Battery & Electrical', status: 'pass', notes: '12.6V healthy CCA test' },
        { area: 'Suspension & Steering', status: 'pass', notes: 'Struts & bushings tight' },
        { area: 'Filters & Wipers', status: 'attention', notes: 'Cabin air filter dusty, front wipers worn' },
      ],
      additionalWorkEstimate: {
        description: 'Rear Brake Pad Replacement + OEM Bosch Wiper Blade Pair',
        amount: 145.0,
        status: 'pending_approval',
        requestedAt: new Date().toISOString(),
        respondedAt: '',
      },
      reviewed: false,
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
      workshopName: 'Apex Precision Auto & Fleet Hub',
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
        vin: '3MW5R7J09N8C29012',
        odometer: 31200,
        notes: 'Slight squeak under light braking at low speeds.',
      },
      totalPrice: 249.0,
      status: 'confirmed',
      priority: 'normal',
      bayAssigned: 'Bay 2',
      assignedTechnician: 'Nina Patel',
      mechanicNotes: 'Akebono ceramic pads staged at Bay 2 workbench.',
      paymentStatus: 'unpaid',
      isFleetMaintenance: false,
      fleetVehicleId: '',
      needsLoanerCar: false,
      linkedRentalId: '',
      diagnosticChecklist: [],
      additionalWorkEstimate: {
        description: '',
        amount: 0,
        status: 'none',
        requestedAt: '',
        respondedAt: '',
      },
      reviewed: false,
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000403',
      bookingCode: 'AMX-8534',
      customer: '673200000000000000000101',
      customerName: 'Apex Rental Fleet (Internal)',
      customerEmail: 'marcus@apexauto.io',
      customerPhone: '+1 (212) 555-0148',
      workshop: '673200000000000000000101',
      workshopName: 'Apex Precision Auto & Fleet Hub',
      serviceItem: '673200000000000000000303',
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
        model: 'F-150 Lariat Hybrid',
        year: 2024,
        licensePlate: 'APX-F150',
        vin: '1FTFW1ED7RFA40503',
        odometer: 19680,
        notes: 'Internal 20,000-mile rental fleet preventive turnaround before weekend rentals.',
      },
      totalPrice: 164.99,
      status: 'in_progress',
      priority: 'fleet_turnaround',
      bayAssigned: 'Bay 4',
      assignedTechnician: 'Marcus Vance',
      mechanicNotes: 'Fleet vehicle in Bay 4 for 20k turnaround. Mark complete to release back to rental pool.',
      paymentStatus: 'paid',
      isFleetMaintenance: true,
      fleetVehicleId: '673200000000000000000503',
      needsLoanerCar: false,
      linkedRentalId: '',
      diagnosticChecklist: [
        { area: 'Engine & Fluids', status: 'pass', notes: 'Synthetic oil & coolant topped' },
        { area: 'Brakes & Rotors', status: 'pass', notes: '7mm front & rear' },
        { area: 'Tires & Alignment', status: 'pass', notes: 'Rotated and balanced' },
      ],
      additionalWorkEstimate: {
        description: '',
        amount: 0,
        status: 'none',
        requestedAt: '',
        respondedAt: '',
      },
      reviewed: false,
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
      workshopName: 'Apex Precision Auto & Fleet Hub',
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
        vin: 'WA1EAAFYXP2043319',
        odometer: 18900,
        notes: 'Routine 20k interval maintenance.',
      },
      totalPrice: 89.99,
      status: 'pending',
      priority: 'normal',
      bayAssigned: 'Bay 1',
      assignedTechnician: 'Carlos Mendez (ASE Master)',
      mechanicNotes: '',
      paymentStatus: 'unpaid',
      isFleetMaintenance: false,
      fleetVehicleId: '',
      needsLoanerCar: false,
      linkedRentalId: '',
      diagnosticChecklist: [],
      additionalWorkEstimate: {
        description: '',
        amount: 0,
        status: 'none',
        requestedAt: '',
        respondedAt: '',
      },
      reviewed: false,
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
      workshopName: 'Volt & Torque EV Service & Mobility',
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
      scheduledDate: threeDaysAgo,
      timeSlot: '01:00 PM',
      vehicleDetails: {
        make: 'Honda',
        model: 'Civic Touring',
        year: 2023,
        licensePlate: 'NY-KXZ-4821',
        vin: '2HGFE1F9XPH504821',
        odometer: 24210,
        notes: 'HVAC airflow check completed.',
      },
      totalPrice: 59.0,
      status: 'completed',
      priority: 'normal',
      bayAssigned: 'Bay 2',
      assignedTechnician: 'Elena Rostova',
      mechanicNotes: 'Installed dual-layer HEPA filter; blower motor airflow restored to spec.',
      paymentStatus: 'paid',
      isFleetMaintenance: false,
      fleetVehicleId: '',
      needsLoanerCar: false,
      linkedRentalId: '',
      diagnosticChecklist: [
        { area: 'HVAC & Cabin Filter', status: 'pass', notes: 'New HEPA filter installed' },
        { area: 'Battery & Electrical', status: 'pass', notes: 'Charging system nominal' },
      ],
      additionalWorkEstimate: {
        description: '',
        amount: 0,
        status: 'none',
        requestedAt: '',
        respondedAt: '',
      },
      reviewed: false,
      createdAt: new Date().toISOString(),
    },
  ];

  const rentalBookings = [
    {
      _id: '673200000000000000000601',
      rentalCode: 'RNT-4102',
      customer: '673200000000000000000202',
      customerName: 'Samantha Chen',
      customerEmail: 'samantha.chen@customer.io',
      customerPhone: '+1 (646) 555-0819',
      driverLicenseNumber: 'NY-312-990-418',
      workshop: '673200000000000000000101',
      workshopName: 'Apex Precision Auto & Fleet Hub',
      vehicle: '673200000000000000000502',
      vehicleSnapshot: {
        make: 'Audi',
        model: 'Q5 Prestige Quattro',
        year: 2024,
        licensePlate: 'APX-Q590',
        category: 'SUV',
        image: '/images/car-suv.jpg',
        dailyRate: 109,
        transmission: 'Automatic',
        fuelType: 'Hybrid',
      },
      pickupDate: yesterday,
      returnDate: dayAfter,
      pickupTime: '09:30 AM',
      returnTime: '05:00 PM',
      days: 3,
      insurancePlan: 'standard',
      insuranceCost: 45,
      addOns: [
        { id: 'unlimited_miles', name: 'Unlimited Mileage', pricePerDay: 12, total: 36 },
      ],
      addOnsCost: 36,
      subtotal: 327,
      discountAmount: 0,
      depositAmount: 300,
      damageFee: 0,
      totalPrice: 408,
      paymentStatus: 'deposit_held',
      status: 'active',
      linkedRepairBookingId: '',
      pickupInspection: {
        odometer: 14850,
        fuelLevel: 100,
        exteriorCondition: 'Mint — zero scratches',
        notes: 'Customer verified walkaround photos.',
        checkedAt: new Date().toISOString(),
      },
      returnInspection: {},
      customerNotes: 'Upstate Hudson Valley business trip.',
      staffNotes: 'Dispatched with EZ-Pass transponder #4419.',
      reviewed: false,
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000602',
      rentalCode: 'RNT-4188',
      customer: '673200000000000000000201',
      customerName: 'Alex Mercer',
      customerEmail: 'alex.mercer@customer.io',
      customerPhone: '+1 (917) 555-0420',
      driverLicenseNumber: 'NY-849-201-773',
      workshop: '673200000000000000000101',
      workshopName: 'Apex Precision Auto & Fleet Hub',
      vehicle: '673200000000000000000501',
      vehicleSnapshot: {
        make: 'BMW',
        model: '330i xDrive M-Sport',
        year: 2025,
        licensePlate: 'APX-330M',
        category: 'Sedan',
        image: '/images/car-sedan.jpg',
        dailyRate: 89,
        transmission: 'Automatic',
        fuelType: 'Gasoline',
      },
      pickupDate: today,
      returnDate: tomorrow,
      pickupTime: '09:00 AM',
      returnTime: '06:00 PM',
      days: 1,
      insurancePlan: 'basic',
      insuranceCost: 0,
      addOns: [],
      addOnsCost: 0,
      subtotal: 89,
      discountAmount: 20,
      depositAmount: 250,
      damageFee: 0,
      totalPrice: 69,
      paymentStatus: 'paid',
      status: 'confirmed',
      linkedRepairBookingId: '673200000000000000000401',
      pickupInspection: {},
      returnInspection: {},
      customerNotes: 'Courtesy loaner while Honda Civic Touring is in Bay 1 (AMX-8492).',
      staffNotes: 'Applied $20 Repair-Customer Courtesy Loaner discount.',
      reviewed: false,
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000603',
      rentalCode: 'RNT-4215',
      customer: '673200000000000000000201',
      customerName: 'Alex Mercer',
      customerEmail: 'alex.mercer@customer.io',
      customerPhone: '+1 (917) 555-0420',
      driverLicenseNumber: 'NY-849-201-773',
      workshop: '673200000000000000000102',
      workshopName: 'Volt & Torque EV Service & Mobility',
      vehicle: '673200000000000000000504',
      vehicleSnapshot: {
        make: 'Tesla',
        model: 'Model Y Long Range',
        year: 2025,
        licensePlate: 'VLT-EV01',
        category: 'EV / Hybrid',
        image: '/images/car-ev.jpg',
        dailyRate: 98,
        transmission: 'Automatic',
        fuelType: 'Electric',
      },
      pickupDate: inFourDays,
      returnDate: inSixDays,
      pickupTime: '10:00 AM',
      returnTime: '05:00 PM',
      days: 2,
      insurancePlan: 'premium',
      insuranceCost: 56,
      addOns: [
        { id: 'roadside', name: '24/7 Priority Roadside', pricePerDay: 9, total: 18 },
      ],
      addOnsCost: 18,
      subtotal: 196,
      discountAmount: 0,
      depositAmount: 300,
      damageFee: 0,
      totalPrice: 270,
      paymentStatus: 'paid',
      status: 'confirmed',
      linkedRepairBookingId: '',
      pickupInspection: {},
      returnInspection: {},
      customerNotes: 'Weekend coastal drive — please ensure 90%+ charge at pickup.',
      staffNotes: '',
      reviewed: false,
      createdAt: new Date().toISOString(),
    },
    {
      _id: '673200000000000000000604',
      rentalCode: 'RNT-3980',
      customer: '673200000000000000000201',
      customerName: 'Alex Mercer',
      customerEmail: 'alex.mercer@customer.io',
      customerPhone: '+1 (917) 555-0420',
      driverLicenseNumber: 'NY-849-201-773',
      workshop: '673200000000000000000103',
      workshopName: 'Brooklyn Ironworks Motor & Fleet Club',
      vehicle: '673200000000000000000506',
      vehicleSnapshot: {
        make: 'Ford',
        model: 'Mustang GT Premium',
        year: 2024,
        licensePlate: 'BK-GT500',
        category: 'Sports',
        image: '/images/car-coupe.jpg',
        dailyRate: 135,
        transmission: 'Automatic',
        fuelType: 'Gasoline',
      },
      pickupDate: threeDaysAgo,
      returnDate: yesterday,
      pickupTime: '10:00 AM',
      returnTime: '04:00 PM',
      days: 2,
      insurancePlan: 'standard',
      insuranceCost: 30,
      addOns: [],
      addOnsCost: 0,
      subtotal: 270,
      discountAmount: 0,
      depositAmount: 450,
      damageFee: 0,
      totalPrice: 300,
      paymentStatus: 'refunded',
      status: 'returned',
      linkedRepairBookingId: '',
      pickupInspection: {
        odometer: 8110,
        fuelLevel: 100,
        exteriorCondition: 'Showroom condition',
        notes: 'Keys handed over at 10:05 AM.',
        checkedAt: threeDaysAgo,
      },
      returnInspection: {
        odometer: 8340,
        fuelLevel: 92,
        exteriorCondition: 'Clean, zero damage',
        damageReported: false,
        damageFee: 0,
        notes: 'Deposit released in full.',
        checkedAt: yesterday,
      },
      customerNotes: 'Anniversary weekend rental.',
      staffNotes: 'Returned cleanly on time.',
      reviewed: false,
      createdAt: new Date().toISOString(),
    },
  ];

  const reviews = [
    {
      _id: '673200000000000000000701',
      customer: '673200000000000000000201',
      customerName: 'Alex Mercer',
      targetType: 'workshop',
      targetId: '673200000000000000000101',
      workshopId: '673200000000000000000101',
      rating: 5,
      title: 'Seamless repair + courtesy BMW loaner!',
      comment:
        'Dropped off my Civic for synthetic oil and brake inspection, drove out in a spotless 330i loaner in 10 minutes. The digital inspection checklist was crystal clear.',
      createdAt: threeDaysAgo,
    },
    {
      _id: '673200000000000000000702',
      customer: '673200000000000000000202',
      customerName: 'Samantha Chen',
      targetType: 'vehicle',
      targetId: '673200000000000000000504',
      workshopId: '673200000000000000000102',
      rating: 5,
      title: 'Immaculate Model Y charged to 95%',
      comment:
        'Volt & Torque had the Model Y waiting right at the charging bay. Super quiet, smelled brand new, and return check-in took under 3 minutes.',
      createdAt: yesterday,
    },
    {
      _id: '673200000000000000000703',
      customer: '673200000000000000000202',
      customerName: 'Samantha Chen',
      targetType: 'workshop',
      targetId: '673200000000000000000103',
      workshopId: '673200000000000000000103',
      rating: 5,
      title: 'Best laser alignment in Brooklyn',
      comment:
        'Devon and the Ironworks crew dialed in my BMW alignment to exact factory tolerances and showed me the before/after printouts.',
      createdAt: threeDaysAgo,
    },
  ];

  return {
    storeVersion: STORE_VERSION,
    users,
    serviceItems,
    bookings,
    rentalVehicles,
    rentalBookings,
    reviews,
  };
};

// Load file-backed memoryStore for fallback mode
const loadInitialMemoryStore = () => {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
      if (parsed && parsed.storeVersion === STORE_VERSION && Array.isArray(parsed.users)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[AutoMechanix DB] Could not load persisted store.json, using fresh seed:', err.message);
  }
  return createInitialSeedData();
};

const memoryStore = loadInitialMemoryStore();

const persistMemoryStore = () => {
  if (
    isMongoConnected ||
    process.env.NODE_ENV === 'test' ||
    process.env.DISABLE_STORE_PERSIST === 'true'
  ) {
    return;
  }
  try {
    const dir = path.dirname(STORE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(memoryStore, null, 2), 'utf8');
  } catch (err) {
    if (
      (err.code === 'EROFS' || err.code === 'EACCES' || err.code === 'EPERM') &&
      !STORE_FILE.startsWith('/tmp')
    ) {
      STORE_FILE = path.join('/tmp', 'data', 'store.json');
      try {
        const fallbackDir = path.dirname(STORE_FILE);
        if (!fs.existsSync(fallbackDir)) {
          fs.mkdirSync(fallbackDir, { recursive: true });
        }
        fs.writeFileSync(STORE_FILE, JSON.stringify(memoryStore, null, 2), 'utf8');
        return;
      } catch (fallbackErr) {
        console.warn('[AutoMechanix DB] Failed to persist memory store to /tmp:', fallbackErr.message);
        return;
      }
    }
    console.warn('[AutoMechanix DB] Failed to persist memory store:', err.message);
  }
};

// Idempotent MongoDB seed & upgrade (preserves user-created accounts while adding new rental collections & rich fields)
const seedOrUpgradeMongo = async () => {
  try {
    const seed = createInitialSeedData();

    const userCount = await User.countDocuments();
    if (userCount === 0) {
      await User.insertMany(seed.users);
      await ServiceItem.insertMany(seed.serviceItems);
      await Booking.insertMany(seed.bookings);
      await RentalVehicle.insertMany(seed.rentalVehicles);
      await RentalBooking.insertMany(seed.rentalBookings);
      await Review.insertMany(seed.reviews);
      console.log('[AutoMechanix DB] Seeded fresh MongoDB with full Rental & Repair dataset.');
      return;
    }

    // Upgrade existing seeded users with distinct hub images, amenities, offersRentals, savedVehicles, driverLicense
    for (const seedUser of seed.users) {
      const existing = await User.findById(seedUser._id);
      if (existing) {
        let changed = false;
        if (seedUser.role === 'business_owner') {
          if (
            !existing.workshopProfile?.amenities ||
            existing.workshopProfile.amenities.length <= 2 ||
            existing.workshopProfile.image === '/images/workshop-apex.jpg' &&
              seedUser.workshopProfile.image !== '/images/workshop-apex.jpg'
          ) {
            existing.workshopProfile.image = seedUser.workshopProfile.image;
            existing.workshopProfile.offersRentals = true;
            existing.workshopProfile.offersRepairs = true;
            existing.workshopProfile.amenities = seedUser.workshopProfile.amenities;
            existing.workshopProfile.workshopName = seedUser.workshopProfile.workshopName;
            existing.workshopProfile.specialty = seedUser.workshopProfile.specialty;
            existing.workshopProfile.description = seedUser.workshopProfile.description;
            changed = true;
          }
        } else if (seedUser.role === 'customer') {
          if (!existing.savedVehicles || existing.savedVehicles.length === 0) {
            existing.savedVehicles = seedUser.savedVehicles;
            changed = true;
          }
          if (!existing.driverLicense || !existing.driverLicense.number) {
            existing.driverLicense = seedUser.driverLicense;
            changed = true;
          }
        }
        if (changed) {
          await existing.save();
        }
      }
    }

    // Upgrade existing seeded ServiceItems with dedicated images, supplier, & lowStockThreshold
    for (const seedItem of seed.serviceItems) {
      const existingItem = await ServiceItem.findById(seedItem._id);
      if (
        existingItem &&
        (existingItem.supplier === 'OEM Direct Supply' ||
          existingItem.image !== seedItem.image)
      ) {
        existingItem.image = seedItem.image;
        existingItem.lowStockThreshold = seedItem.lowStockThreshold;
        existingItem.supplier = seedItem.supplier;
        existingItem.isPopular = seedItem.isPopular;
        if (seedItem.stockQuantity < seedItem.lowStockThreshold) {
          existingItem.stockQuantity = seedItem.stockQuantity;
        }
        await existingItem.save();
      }
    }

    // Upgrade existing seeded RentalVehicles with dedicated unique photos
    for (const seedVeh of seed.rentalVehicles) {
      const existingVeh = await RentalVehicle.findById(seedVeh._id);
      if (existingVeh && existingVeh.image !== seedVeh.image) {
        existingVeh.image = seedVeh.image;
        await existingVeh.save();
      }
    }

    // Upgrade existing seeded Bookings with DVI checklist / estimate / fleet maintenance
    for (const seedBooking of seed.bookings) {
      const existingBooking = await Booking.findById(seedBooking._id);
      if (existingBooking) {
        const needsDvi =
          (!existingBooking.diagnosticChecklist ||
            existingBooking.diagnosticChecklist.length === 0) &&
          seedBooking.diagnosticChecklist.length > 0;
        const needsFleetUpgrade =
          seedBooking.isFleetMaintenance && !existingBooking.isFleetMaintenance;
        if (needsDvi || needsFleetUpgrade) {
          existingBooking.diagnosticChecklist = seedBooking.diagnosticChecklist;
          existingBooking.additionalWorkEstimate = seedBooking.additionalWorkEstimate;
          existingBooking.assignedTechnician = seedBooking.assignedTechnician;
          existingBooking.priority = seedBooking.priority;
          existingBooking.isFleetMaintenance = seedBooking.isFleetMaintenance;
          existingBooking.fleetVehicleId = seedBooking.fleetVehicleId;
          existingBooking.needsLoanerCar = seedBooking.needsLoanerCar;
          existingBooking.linkedRentalId = seedBooking.linkedRentalId;
          existingBooking.workshopName = seedBooking.workshopName;
          existingBooking.vehicleDetails = seedBooking.vehicleDetails;
          existingBooking.customerName = seedBooking.customerName;
          existingBooking.status = seedBooking.status;
          existingBooking.bayAssigned = seedBooking.bayAssigned;
          existingBooking.mechanicNotes = seedBooking.mechanicNotes;
          await existingBooking.save();
        }
      }
    }

    // Seed newly added collections if empty
    const vehicleCount = await RentalVehicle.countDocuments();
    if (vehicleCount === 0) {
      await RentalVehicle.insertMany(seed.rentalVehicles);
      console.log('[AutoMechanix DB] Seeded RentalVehicle fleet collection.');
    }

    const rentalCount = await RentalBooking.countDocuments();
    if (rentalCount === 0) {
      await RentalBooking.insertMany(seed.rentalBookings);
      console.log('[AutoMechanix DB] Seeded RentalBooking reservations collection.');
    }

    const reviewCount = await Review.countDocuments();
    if (reviewCount === 0) {
      await Review.insertMany(seed.reviews);
      console.log('[AutoMechanix DB] Seeded Review collection.');
    }
  } catch (err) {
    console.warn('[AutoMechanix DB] Seed/Upgrade warning:', err.message);
  }
};

const connectDB = async () => {
  if (isMongoConnected && mongoose.connection.readyState === 1) {
    return;
  }
  if (process.env.NODE_ENV === 'test' && !process.env.MONGODB_URI) {
    isMongoConnected = false;
    return;
  }
  if (connectionPromise) {
    return connectionPromise;
  }
  connectionPromise = (async () => {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/automechanix';
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: process.env.NODE_ENV === 'test' ? 5000 : 15000,
      });
      isMongoConnected = true;
      console.log(`[AutoMechanix DB] MongoDB connected: ${mongoUri}`);
      await seedOrUpgradeMongo();
    } catch (error) {
      isMongoConnected = false;
      connectionPromise = null;
      console.log(
        `[AutoMechanix DB] MongoDB not reachable at ${mongoUri} (${error.message}). Running with JSON-persisted In-Memory MVC Store.`
      );
      persistMemoryStore();
    }
  })();
  return connectionPromise;
};

/**
 * Resets the in-memory store back to initial seed data in-place
 * so existing controller references remain valid across test suites.
 */
const resetMemoryStore = () => {
  const fresh = createInitialSeedData();
  memoryStore.storeVersion = fresh.storeVersion;
  memoryStore.users = fresh.users;
  memoryStore.serviceItems = fresh.serviceItems;
  memoryStore.bookings = fresh.bookings;
  memoryStore.rentalVehicles = fresh.rentalVehicles;
  memoryStore.rentalBookings = fresh.rentalBookings;
  memoryStore.reviews = fresh.reviews;
};

/**
 * Closes any active Mongoose connection cleanly (used in test teardown).
 */
const disconnectDB = async () => {
  connectionPromise = null;
  isMongoConnected = false;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

const getDbStatus = () => ({
  isMongoConnected,
  mode: isMongoConnected ? 'mongodb' : 'in-memory-mvc',
});

module.exports = {
  connectDB,
  disconnectDB,
  getDbStatus,
  memoryStore,
  persistMemoryStore,
  resetMemoryStore,
  calculateDistanceKm,
  getDateOffset,
};
