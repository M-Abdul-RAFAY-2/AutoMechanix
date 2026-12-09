# AutoMechanix — Vehicle Rental & Repair Management System

[![Next.js](https://img.shields.io/badge/Next.js-14.2-black?logo=next.js)](https://nextjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-Express_4.21-339933?logo=node.js)](https://expressjs.com/)
[![Socket.IO](https://img.shields.io/badge/WebSockets-Socket.IO_4.8-010101?logo=socket.io)](https://socket.io/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.0-47A248?logo=mongodb)](https://www.mongodb.com/)
[![JWT](https://img.shields.io/badge/Auth-JWT_%2B_bcryptjs-000000?logo=jsonwebtokens)](https://jwt.io/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker)](https://www.docker.com/)

> **A unified full-stack web platform bridging mechanic workshop repair operations and vehicle rental fleet management into a single, role-based automotive service hub.**

---

## Table of Contents

- [Executive Overview](#executive-overview)
- [Project Scope](#project-scope)
  - [What the System Is](#what-the-system-is)
  - [In Scope](#in-scope)
  - [Out of Scope](#out-of-scope)
- [Target Users & Benefits](#target-users--benefits)
- [Functional Requirements (Prioritized)](#functional-requirements-prioritized)
  - [Customer Requirements](#customer-requirements-role-customer)
  - [Business Owner Requirements](#business-owner-requirements-role-business_owner)
  - [Platform & Shared Requirements](#platform--shared-requirements)
- [Non-Functional Requirements](#non-functional-requirements)
- [Technology Stack & System Architecture](#technology-stack--system-architecture)
  - [Tech Stack](#tech-stack)
  - [High-Level Architecture](#high-level-architecture)
  - [Repository Structure](#repository-structure)
  - [REST API Overview](#rest-api-overview)
- [Testing & Quality Assurance](#testing--quality-assurance)
- [CI/CD Pipeline](#cicd-pipeline)
- [Getting Started](#getting-started)
  - [Option 1: Run with Docker Compose (Recommended)](#option-1-run-with-docker-compose-recommended)
  - [Option 2: Run Locally for Development](#option-2-run-locally-for-development)
  - [Demo Accounts](#demo-accounts)
- [Future Enhancements](#future-enhancements)
- [Academic Project Context](#academic-project-context)

---

## Executive Overview

**AutoMechanix** is a full-stack **Vehicle Rental & Repair Management System** built as a university semester software engineering project. Traditional automotive ecosystems separate mechanic workshops from vehicle rental agencies, forcing drivers to juggle multiple portals when their vehicle is in the shop and forcing multi-service garages to track service bays, OEM spare parts, and rental/courtesy loaner fleets in disconnected spreadsheets.

AutoMechanix solves this fragmentation by providing a single unified hub where:
- **Customers** can discover nearby verified hubs on an interactive map, book scheduled maintenance/repair work orders, approve or decline additional diagnostic work estimates, manage a multi-vehicle personal garage, rent fleet vehicles (or link courtesy loaners to active repairs), and leave verified reviews.
- **Business Owners** can manage their workshop profile, configure service catalogs and OEM parts inventory with low-stock monitoring, assign bays and technicians to repair orders, execute digital pickup/return inspections on rental vehicles, send fleet vehicles into maintenance turnaround, and monitor revenue and operational KPIs from an owner analytics dashboard.

---

## Project Scope

### What the System Is

AutoMechanix is a **role-based, multi-hub web application** built with a **Next.js (JavaScript) + Tailwind CSS** frontend and an **Express.js MVC + MongoDB** backend (with automatic local JSON store fallback for zero-downtime development/demos).

### In Scope

| Domain | Included Capabilities |
| :--- | :--- |
| **Authentication & Profiles** | Role-based registration and login (`customer` and `business_owner`), password reset request flow, JWT session persistence, multi-vehicle personal garage (`savedVehicles`), and driver's license metadata management. |
| **Geospatial Hub Discovery** | MongoDB `2dsphere` location indexing and Haversine distance calculation (`calculateDistanceKm`), paired with an interactive frontend `LocalityMap` component to browse nearby verified workshops and rental hubs. |
| **Repair Booking & Bay Scheduling** | Date and time-slot availability lookup, multi-item repair/parts cart booking, priority classification (`normal`, `urgent`, `fleet_turnaround`), bay assignment, and technician assignment. |
| **Digital Diagnostics & Estimate Approval** | Structured `diagnosticChecklist` inspection results (`pass`, `attention`, `fail`) and an interactive `additionalWorkEstimate` workflow allowing customers to approve or decline extra repair costs before execution. |
| **Services & OEM Parts Inventory** | CRUD management for workshop services and replacement parts (`service` / `part`), SKU tracking, warranty duration, supplier metadata, and low-stock threshold tracking with quick stock adjustments. |
| **Vehicle Rental & Courtesy Loaners** | Fleet vehicle catalog management (`Sedan`, `SUV`, `EV / Hybrid`, `Truck`, `Sports`, `Van`, `Compact`), date-based rental booking, insurance plans (`basic`, `standard`, `premium`), add-ons, security deposits, and courtesy loaner linking (`linkedRepairBookingId` / `linkedRentalId`). |
| **Pickup/Return Inspections & Fleet Turnaround** | Digital checkout and check-in inspections recording odometer readings, fuel levels, exterior condition, and damage fees, plus one-click fleet-to-maintenance work order creation (`send-to-maintenance`). |
| **Reviews & Owner Analytics** | Verified ratings and reviews for both workshops and rental vehicles, alongside an owner analytics API summarizing revenue, bookings, fleet utilization, and operational metrics. |
| **Real-Time WebSockets (`socket.io`)** | Bidirectional WebSocket communication using `socket.io` and `socket.io-client` with room isolation (`workshop:<workshopId>`, `user:<userId>`, `live-updates`), automatic portal state refresh, live toast notifications, **"Live Connected"** header badge, and a real-time **Workshop–Customer Chat Drawer** inside repair bookings. |
| **Containerized Deployment & Data Resilience** | Multi-container `docker-compose.yml` orchestration (MongoDB 7, Express backend, Next.js frontend) and an automatic `data/store.json` persistence fallback if MongoDB is unavailable. |

### Out of Scope

To maintain clear academic boundaries and realistic semester delivery milestones, the following capabilities are **excluded** from the current release:

- **Live Payment Gateway Settlement:** Real credit/debit card processing, PCI-DSS compliance, and third-party payout gateways (e.g., Stripe, PayPal); payment statuses (`unpaid`, `paid`, `deposit_held`, `refunded`) are modeled as internal workflow states.
- **External Regulatory & Telematics Integrations:** Live DMV driver's license verification APIs, third-party insurance underwriting APIs, NHTSA VIN decoding, and real-time GPS/OBD-II vehicle telematics hardware feeds.
- **Native Mobile Applications:** Dedicated iOS (Swift) or Android (Kotlin) native binaries; mobile users are served via the responsive Next.js web interface.
- **Automated Supply Chain & Tax Accounting:** Direct ERP vendor purchase-order dispatch, automated tax filing, and payroll accounting.
- **External Messaging Gateways:** Live SMS (Twilio) or SMTP email server dispatch for notifications and password-recovery links.

---

## Target Users & Benefits

| User Persona | System Role | Key Needs | Benefits Delivered by AutoMechanix |
| :--- | :--- | :--- | :--- |
| **Vehicle Owners & Renters** | `customer` | Reliable nearby repairs, transparent pricing, mobility while a car is serviced, and fast rental booking. | **Unified Mobility Portal:** Discover verified hubs by distance, book repairs into open time slots, review digital diagnostic checklists, approve/decline supplemental estimates transparently, store multiple personal vehicles, book rentals or courtesy loaners, and track invoices in one place. |
| **Workshop & Fleet Hub Operators** | `business_owner` | Efficient bay scheduling, inventory control, fleet turnaround tracking, and clear revenue visibility. | **All-in-One Operations Hub:** Manage service catalogs and OEM stock levels, assign bays and technicians, dispatch additional work estimates, oversee rental checkout/check-in inspections with damage logging, route fleet cars directly into maintenance, and view consolidated hub analytics. |
| **Unauthenticated Visitors** | Guest | Explore available workshops, services, and rental fleets before committing to an account. | **Frictionless Discovery:** Browse verified workshops, service/parts pricing, ratings, and available rental vehicles on the landing portal and map prior to signing up or trying seeded demo accounts. |

---

## Functional Requirements (Prioritized)

Requirements are prioritized using the **MoSCoW** framework (`Must Have`, `Should Have`, `Could Have`).

### Customer Requirements (Role: `customer`)

| ID | Priority | Requirement | Codebase Mapping |
| :--- | :---: | :--- | :--- |
| **FR-C1** | **Must Have** | **Account Registration & Authentication:** Customers can register, log in, retrieve their profile, and initiate password recovery. | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/forgot-password` |
| **FR-C2** | **Must Have** | **Hub & Service Discovery:** Customers can browse verified workshops, filter by service/rental offerings, and sort by proximity using coordinates. | `GET /api/workshops`, `GET /api/workshops/:id`, `LocalityMap.js` |
| **FR-C3** | **Must Have** | **Repair Appointment Booking:** Customers can check workshop slot availability and schedule repair work orders with vehicle details and selected services/parts. | `GET /api/bookings/availability`, `POST /api/bookings`, `BookingModal.js` |
| **FR-C4** | **Must Have** | **Vehicle Rental Booking:** Customers can browse available fleet vehicles, select pickup/return dates, insurance tiers, and add-ons, and reserve rentals (or courtesy loaners). | `GET /api/vehicles`, `POST /api/rentals`, `RentalBookingModal.js` |
| **FR-C5** | **Should Have** | **Personal Multi-Vehicle Garage & License Profile:** Customers can save and update multiple vehicles (`savedVehicles`) and driver's license details in their profile. | `PUT /api/auth/profile`, `CustomerPortal.js` |
| **FR-C6** | **Should Have** | **Estimate Approval Workflow:** Customers can review diagnostic checklists and approve or decline mechanic-submitted `additionalWorkEstimate` requests. | `PATCH /api/bookings/:id/estimate-response`, `InvoiceReviewModal.js` |
| **FR-C7** | **Could Have** | **Verified Reviews & Ratings:** Customers can submit star ratings and written reviews tied to completed repair bookings or rental trips. | `POST /api/reviews`, `GET /api/reviews`, `InvoiceReviewModal.js` |

### Business Owner Requirements (Role: `business_owner`)

| ID | Priority | Requirement | Codebase Mapping |
| :--- | :---: | :--- | :--- |
| **FR-O1** | **Must Have** | **Workshop Hub Profile Management:** Business owners can configure hub metadata (name, specialty, address, hours, bay count, coordinates, amenities). | `PUT /api/workshops/profile`, `PUT /api/workshops/:id`, `OwnerPortal.js` |
| **FR-O2** | **Must Have** | **Repair Work-Order Lifecycle Management:** Owners can track bookings (`pending` -> `confirmed` -> `in_progress` -> `completed`/`cancelled`), assign bays/technicians, and log mechanic notes. | `GET /api/bookings`, `PATCH /api/bookings/:id/status` |
| **FR-O3** | **Must Have** | **Rental Fleet CRUD:** Owners can add, update, and remove fleet vehicles with pricing (`dailyRate`, `weeklyRate`), specs, courtesy loaner flags, and availability statuses. | `POST /api/vehicles`, `PUT /api/vehicles/:id`, `DELETE /api/vehicles/:id` |
| **FR-O4** | **Must Have** | **Rental Checkout & Check-In Inspections:** Owners can dispatch rentals (`checkout`) and process returns (`checkin`) with odometer, fuel level, exterior notes, and damage fees. | `POST /api/rentals/:id/checkout`, `POST /api/rentals/:id/checkin`, `PATCH /api/rentals/:id/status` |
| **FR-O5** | **Should Have** | **Service & OEM Parts Catalog + Stock Control:** Owners can manage repair services and replacement parts, including SKU, warranty, and quick stock quantity adjustments. | `GET /api/services`, `POST /api/services`, `PUT /api/services/:id`, `PATCH /api/services/:id/stock`, `DELETE /api/services/:id` |
| **FR-O6** | **Should Have** | **Fleet-to-Maintenance Turnaround:** Owners can send a rental vehicle directly into an internal `fleet_turnaround` repair work order (`isFleetMaintenance: true`). | `POST /api/vehicles/:id/send-to-maintenance` |
| **FR-O7** | **Could Have** | **Owner Analytics Dashboard:** Owners can view aggregated operational and financial metrics for their workshop and fleet hub. | `GET /api/analytics/owner/:workshopId`, `OwnerPortal.js` |

### Platform & Shared Requirements

| ID | Priority | Requirement | Codebase Mapping |
| :--- | :---: | :--- | :--- |
| **FR-P1** | **Must Have** | **System Health & Persistence Reporting:** The backend exposes live database connection mode (`MongoDB` vs. local JSON store fallback) and timestamp diagnostics. | `GET /api/health`, `config/db.js` |
| **FR-P2** | **Should Have** | **Seeded Demo Accounts & Sample Data:** The platform automatically seeds realistic workshops, services, fleet vehicles, bookings, and rentals for immediate evaluation. | `GET /api/auth/demo-accounts`, `config/db.js` |

---

## Non-Functional Requirements

| Category | Requirement & Implementation Details |
| :--- | :--- |
| **Security** | • **Password Hashing:** Passwords are salted and hashed using `bcryptjs` prior to persistence; API responses strip sensitive password hashes (`sanitizeUser`).<br>• **Stateless Authentication:** Login and registration issue signed JSON Web Tokens (`jsonwebtoken`) with a 7-day expiration (`expiresIn: '7d'`) and configurable `JWT_SECRET`.<br>• **Role-Based Access Control (RBAC):** Distinct `customer` and `business_owner` roles enforce separate portal views and backend authorization checks.<br>• **Input & Transport Hygiene:** Mongoose schemas enforce required fields, enums, and numeric bounds; Express applies JSON payload limits (`5mb`) and CORS middleware. |
| **Performance** | • **Spatial Indexing:** `User` documents define a MongoDB `2dsphere` index on `workshopProfile.location` to support fast geospatial queries.<br>• **Lightweight REST Architecture:** Express.js serves lean JSON payloads over modular route handlers without heavy server-side session overhead.<br>• **Optimized Frontend Builds:** Next.js 14 production builds bundle React 18 and purged Tailwind CSS utility classes for fast initial load and client transitions. |
| **Usability** | • **Role-Dedicated Workspaces:** Users land directly in tailored `CustomerPortal` or `OwnerPortal` interfaces with clear navigation (`Navbar.js`) and status badges.<br>• **Guided Modal Workflows:** Complex actions (repair booking, rental configuration, invoice/estimate review, authentication) are isolated in dedicated modals (`BookingModal.js`, `RentalBookingModal.js`, `InvoiceReviewModal.js`, `AuthModal.js`).<br>• **One-Click Demo Exploration:** Pre-seeded demo accounts enable instant role switching and workflow testing during evaluations. |
| **Accessibility** | • **Responsive Design:** Tailwind CSS breakpoints adapt layouts cleanly across desktop, tablet, and mobile viewports.<br>• **Visual Clarity & Affordance:** Status indicators pair semantic color coding with clear text labels and `lucide-react` iconography rather than relying on color alone.<br>• **Interactive Form Feedback:** Validation messages and action states provide clear, immediate feedback inside forms and modals. |
| **Reliability & Maintainability** | • **MVC Modularity:** Backend code is cleanly separated into `models/`, `controllers/`, `routes/`, and `config/` for straightforward maintenance and team collaboration.<br>• **Graceful Database Fallback:** If MongoDB is unreachable in local/offline environments, `config/db.js` seamlessly operates against a seeded `data/store.json` persistence layer so the application remains usable.<br>• **Environment Parity:** `docker-compose.yml` guarantees consistent MongoDB, Node.js, and Next.js execution across developer machines and grading environments. |

---

## Technology Stack & System Architecture

### Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js `14.2.18` (Pages Router, JavaScript), React `18.3.1`, Tailwind CSS `3.4.15`, PostCSS, Autoprefixer, Lucide React `0.460.0`, `socket.io-client` `4.8.4` |
| **Backend API** | Node.js, Express.js `4.21.1` (MVC Pattern + Centralized Middleware), `socket.io` `4.8.4`, Mongoose `8.8.1`, CORS `2.8.5`, dotenv `16.4.5` |
| **Authentication** | JSON Web Tokens (`jsonwebtoken ^9.0.2`), `bcryptjs ^2.4.3`, reusable `protect` & `authorizeRoles` RBAC middleware |
| **Database** | MongoDB `7` (Docker image `mongo:7`) with `2dsphere` geospatial indexing + local `data/store.json` fallback |
| **Testing & CI/CD** | Jest, Supertest, React Testing Library (`@testing-library/react`), GitHub Actions (`.github/workflows/ci.yml`), Docker & Docker Compose (`docker-compose.yml`) |

### High-Level Architecture

```mermaid
flowchart LR
    U["Customer / Business Owner Browser"] --> FE["Next.js 14 Frontend (Port 3000)"]
    FE -->|"REST JSON + JWT Bearer"| BE["Express.js MVC API (Port 5000)"]
    FE <-->|"Socket.IO WebSockets (Live Updates & Chat)"| BE
    BE -->|"Mongoose ODM (Primary)"| DB[("MongoDB 7 (Port 27017)")]
    BE -.->|"Offline Fallback"| JSON[("data/store.json")]
```

### Repository Structure

```text
mechanic workshop management system/
├── .github/workflows/
│   └── ci.yml                     # GitHub Actions CI/CD (Backend + Frontend + Docker build)
├── backend/
│   ├── config/
│   │   ├── db.js                  # MongoDB connection, Haversine helper, seed data & JSON fallback
│   │   └── socket.js              # Socket.IO singleton, room management & booking chat relay
│   ├── controllers/               # MVC business logic (auth, workshops, services, bookings, vehicles, rentals, reviews, analytics)
│   ├── middleware/
│   │   ├── authMiddleware.js      # JWT verification, sanitizeUser & RBAC authorizeRoles
│   │   └── errorMiddleware.js     # AppError, 404 & centralized Express error handler
│   ├── models/                    # Mongoose schemas (User, ServiceItem, Booking, RentalVehicle, RentalBooking, Review)
│   ├── routes/                    # Express REST route definitions with RBAC protection
│   ├── tests/
│   │   ├── unit/                  # Unit tests (Haversine, sanitizeUser, JWT & RBAC middleware)
│   │   └── integration/           # Supertest REST + RBAC + Socket.IO integration tests
│   ├── app.js                     # Express application & route mounting (Supertest-ready)
│   ├── jest.config.js             # Backend Jest configuration
│   ├── .env.example               # Backend environment template
│   ├── Dockerfile                 # Backend container build
│   ├── package.json
│   └── server.js                  # Node HTTP + Socket.IO server entry point
├── docs/
│   ├── MANUAL_TEST_PLAN.md        # Structured manual system & exploratory test cases
│   └── USABILITY_TESTING_PROTOCOL.md # Ethical consent, think-aloud tasks & SUS template
├── frontend/
│   ├── __tests__/                 # Jest + React Testing Library component & flow tests
│   ├── components/                # UI portals, modals, Navbar, LocalityMap, BookingChatDrawer, socketClient & apiClient
│   ├── pages/                     # Next.js Pages Router entry (_app.js, index.js)
│   ├── public/                    # Static assets
│   ├── styles/                    # Global & Tailwind CSS styles
│   ├── jest.config.js             # Frontend Next.js Jest configuration
│   ├── .env.example               # Frontend environment template (API & Socket URLs)
│   ├── Dockerfile                 # Frontend container build
│   └── package.json
├── docker-compose.yml             # Multi-service orchestration (mongo, backend, frontend)
└── README.md                      # Project documentation
```

### REST API Overview

| Resource | Base Path | Key Endpoints |
| :--- | :--- | :--- |
| **System Health** | `/api/health` | `GET /` (API status, architecture & active DB mode) |
| **Authentication** | `/api/auth` | `POST /register`, `POST /login`, `POST /forgot-password`, `GET /me`, `PUT /profile`, `GET /demo-accounts` |
| **Workshops** | `/api/workshops` | `GET /`, `GET /:id`, `PUT /profile`, `PUT /:id` |
| **Services & Parts** | `/api/services` | `GET /`, `POST /`, `PUT /:id`, `PATCH /:id/stock`, `DELETE /:id` |
| **Repair Bookings** | `/api/bookings` | `GET /`, `GET /availability`, `POST /`, `PATCH /:id/status`, `PATCH /:id/estimate-response` |
| **Rental Fleet** | `/api/vehicles` | `GET /`, `POST /`, `PUT /:id`, `DELETE /:id`, `POST /:id/send-to-maintenance` |
| **Rental Bookings** | `/api/rentals` | `GET /`, `POST /`, `PATCH /:id/status`, `POST /:id/checkout`, `POST /:id/checkin` |
| **Reviews** | `/api/reviews` | `GET /`, `POST /` |
| **Owner Analytics** | `/api/analytics` | `GET /owner/:workshopId` |

---

## Testing & Quality Assurance

AutoMechanix includes automated **Unit**, **Integration**, **WebSocket**, and **Frontend UI** test suites, alongside manual and usability testing protocols under `docs/`.

### Run Backend Tests (Jest + Supertest + Socket.IO Client)
```bash
cd backend
npm test
npm run test:coverage
```
- **Unit Tests (`backend/tests/unit/`):** `calculateDistanceKm` Haversine accuracy, `sanitizeUser` password stripping, JWT token signing/verification, and `protect` / `authorizeRoles` RBAC middleware.
- **Integration & WebSocket Tests (`backend/tests/integration/`):** Auth lifecycle (`/register`, `/login`, `/me`), full CRUD & RBAC across `ServiceItem`, `RentalVehicle`, and `Booking` + estimate approvals, and two-client live Socket.IO event propagation (`booking:created`, `booking:updated`, `booking:message`).
- Works against MongoDB (`MONGODB_URI`) or automatically in isolated memory mode without modifying `backend/data/store.json`.

### Run Frontend Tests (Jest + React Testing Library)
```bash
cd frontend
npm test
npm run test:coverage
```
- **Component & Flow Tests (`frontend/__tests__/`):** Role-specific `Navbar` rendering (Guest, Customer, Business Owner), `AuthModal` portal/tab switching and password validation, and `BookingModal` / `InvoiceModal` / `CustomerPortal` estimate approval flows.

### Manual & Usability Testing Templates
- [Manual System Test Plan](docs/MANUAL_TEST_PLAN.md)
- [Usability Testing Protocol & SUS Template](docs/USABILITY_TESTING_PROTOCOL.md)

---

## CI/CD Pipeline

The repository includes an automated GitHub Actions pipeline at `.github/workflows/ci.yml` triggered on every `push` and `pull_request` to `main`:

1. **`backend-tests`:** Spins up a `mongo:7` service container, installs `backend` dependencies via `npm ci`, and runs `npm test -- --coverage --forceExit`.
2. **`frontend-tests-and-build`:** Installs `frontend` dependencies via `npm ci`, runs `npm test -- --coverage`, and builds the Next.js 14 production bundle (`npm run build`).
3. **`docker-build-check`:** Runs after both test jobs pass to validate `docker compose config --quiet` and build the backend and frontend Docker images.

---

## Getting Started

### Option 1: Run with Docker Compose (Recommended)

Ensure [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose) is running, then execute from the repository root:

```bash
docker compose up --build
```

Once all containers are healthy:
- **Frontend Web App:** `http://localhost:3000`
- **Backend API Health Check:** `http://localhost:5000/api/health`
- **MongoDB:** `localhost:27017`

To stop the services:

```bash
docker compose down
```

### Option 2: Run Locally for Development

1. **Configure & start the Backend (`backend/`):**
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run dev
   ```
   > **Note:** Check `backend/.env` and update `MONGODB_URI` and `JWT_SECRET` as needed. If MongoDB is not running locally, the server automatically falls back to a seeded local JSON store (`backend/data/store.json`).

2. **Configure & start the Frontend (`frontend/`):**
   ```bash
   cd frontend
   cp .env.example .env.local
   npm install
   npm run dev
   ```
   > Optional map provider keys (`NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`) can be configured in `frontend/.env.local`.

3. Open `http://localhost:3000` in your browser.

### Demo Accounts

The database initializer seeds pre-configured workshop hubs, rental vehicles, service catalogs, and sample bookings/rentals. You can inspect available demo accounts directly in the login modal or via `GET /api/auth/demo-accounts` (for example, seeded Business Owner `marcus@apexauto.io` with default demo password `password123`).

---

## Future Enhancements

- Integration with live payment gateways (e.g., Stripe) for automated rental security deposit holds and repair invoice settlement.
- Automated email/SMS reminders for upcoming service intervals, overdue rentals, and low-stock alerts.
- NHTSA VIN decoder integration for instant customer garage and fleet vehicle onboarding.
- Exportable PDF invoices, inspection reports, and monthly owner financial statements.

---

## Academic Project Context

Developed as a **University Semester Project** demonstrating full-stack software engineering principles, MVC API design, role-based access control, spatial data indexing, containerized deployment, and user-centered workflow design for the **Vehicle Rental & Repair Management** domain.
