# FleetFlow - Real-Time Fleet & Ride Booking System

A real-time ride booking and fleet management web application connecting Customers, Drivers, and Admins with live status tracking, instant Socket.io updates, and audio ringing alerts for drivers.

---

## 1. Problem Overview

In traditional fleet and taxi systems, coordinating rides between passengers, drivers, and operations teams often suffers from delayed notifications, missed ride requests, and lack of real-time visibility. 

FleetFlow solves this by providing:
- **For Customers**: A clean booking interface with popular destination presets, live ride progress tracking, driver details, and digital completion receipts.
- **For Drivers**: A dedicated driver terminal that alerts drivers with continuous audio ringing when a new ride is requested, and allows one-tap status updates (`Accepted` -> `Arrived at Pickup` -> `Trip Started` -> `Completed`).
- **For Admins**: A real-time command dashboard showing active rides, revenue metrics, driver status distribution, and complete trip audit logs.

---

## 2. Technology Stack

### Frontend
- **Framework**: Next.js (App Router, React 19)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Real-time Communication**: Socket.io Client
- **Sound Engine**: Web Audio API (custom in-browser synthesizer for ringing & notification chimes without external audio dependencies)
- **HTTP Client**: Axios

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Real-time Server**: Socket.io (WebSocket with room-based event broadcasting)
- **Authentication**: JWT (JSON Web Tokens) with Bcrypt password hashing
- **Environment**: Dotenv & Cors

---

## 3. Setup Instructions

### Prerequisites
- Node.js (v18 or higher recommended)
- npm (v9 or higher)
- MongoDB Atlas account or local MongoDB instance

### Project Structure
```
fleet_booking/
├── backend/
│   ├── server.js
│   ├── src/
│   │   ├── config/      # DB connection & Socket.io setup
│   │   ├── controllers/ # Auth, Ride & Admin controllers
│   │   ├── middleware/  # JWT auth & role protection
│   │   ├── models/      # User & Ride Mongoose models
│   │   ├── routes/      # REST API endpoints
│   │   └── seed/        # Auto-seed initial test accounts
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── login/       # Login portal
│   │   │   ├── customer/    # Customer dashboard
│   │   │   ├── driver/      # Driver terminal
│   │   │   └── admin/       # Admin command center
│   │   └── lib/             # API client, Socket instance, Sound synthesizer
│   └── package.json
└── README.md
```

---

## 4. Environment Variables

### Backend (`backend/.env`)
Create or edit `backend/.env`:
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
```

### Frontend (`frontend/.env.local` - Optional)
By default, the frontend connects to `http://localhost:5000`. If you need custom URLs, create `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
```

---

## 5. Database Setup

1. Put your MongoDB connection string in `backend/.env` under `MONGO_URI`.
2. When the backend starts up, it automatically connects to MongoDB and seeds demo accounts if they don't already exist.

### Default Seeded Accounts
All accounts use password: `password123`

| Role | Email | Password |
|---|---|---|
| Customer | `customer@test.com` | `password123` |
| Driver 1 | `driver1@test.com` | `password123` |
| Driver 2 | `driver2@test.com` | `password123` |
| Driver 3–10 | `driver3@test.com` ... `driver10@test.com` | `password123` |
| Admin | `admin@test.com` | `password123` |

---

## 6. How to Run the Backend

```bash
cd backend
npm install
npm run dev
```
The server will start on port `5000` and connect to MongoDB and Socket.io.

---

## 7. How to Run the Frontend

```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 8. Test Instructions (Step-by-Step)

To test the real-time interaction between customer and driver:

1. **Open Driver Terminal**:
   - Open browser tab 1: Go to `http://localhost:3000/login`
   - Log in with `driver1@test.com` / `password123`
   - The driver dashboard will show **"Online"** and start listening for ride broadcasts.

2. **Open Customer Portal**:
   - Open browser tab 2 (or Incognito): Go to `http://localhost:3000/login`
   - Log in with `customer@test.com` / `password123`
   - Click a popular destination (e.g., *Phoenix Mall of Viman Nagar* or *Wakad*) or type your own destination.
   - Click **"Request Ride"**.

3. **Verify Incoming Alert & Ringing**:
   - Switch back to the Driver tab.
   - An **Incoming Assignment** modal immediately appears and plays a continuous audio ring tone.
   - Click **"ACCEPT"**. The ringing stops and both tabs update.

4. **Follow the Ride Lifecycle**:
   - On Driver tab: Click **"📍 I Have Arrived at Pickup Location"** &rarr; status updates to `DRIVER_ARRIVING` on both screens.
   - On Driver tab: Click **"🚀 Passenger Boarded — Start Trip"** &rarr; status updates to `STARTED`.
   - On Driver tab: Click **"🏁 Complete Trip & Collect Fare"** &rarr; ride is marked `COMPLETED`.
   - Customer tab shows completion receipt and a 5-star feedback prompt.

5. **Check Admin Command Center**:
   - Open a third tab and log in as `admin@test.com` / `password123`.
   - See real-time metrics, revenue totals, status breakdown, and the live dispatch audit log.

---

## 9. API Documentation

Base URL: `http://localhost:5000/api`

### Authentication
- `POST /auth/login`
  - Body: `{ "email": "...", "password": "..." }`
  - Response: `{ "token": "jwt_token", "user": { "id", "name", "email", "role" } }`

### Rides
- `POST /rides` *(Customer only)*
  - Headers: `Authorization: Bearer <token>`
  - Body: `{ "pickup": "...", "destination": "...", "estimatedDistance": 8 }`
  - Creates a new ride with status `REQUESTED` and broadcasts to online drivers via Socket.io.

- `GET /rides` *(Authenticated)*
  - Query params: `?myRides=true` (fetches rides for logged in user) or `?status=REQUESTED`
  - Returns list of rides matching query.

- `GET /rides/:id` *(Authenticated)*
  - Returns specific ride details.

- `POST /rides/:id/accept` *(Driver only)*
  - Accepts a `REQUESTED` ride, assigns driver ID, and emits `ride:accepted` socket event.

- `POST /rides/:id/reject` *(Driver only)*
  - Declines the ride for the current driver.

- `PATCH /rides/:id/status` *(Driver only)*
  - Body: `{ "status": "DRIVER_ARRIVING" | "STARTED" | "COMPLETED" }`
  - Updates ride status and logs state transition history.

- `POST /rides/:id/cancel` *(Customer only)*
  - Cancels an active ride if it has not yet started.

### Admin
- `GET /admin/metrics` *(Admin only)*
  - Returns total users, total rides, gross revenue, status distribution counts, and full ride history.

---

## 10. Assumptions

1. **Pricing Model**: Fares are calculated dynamically as `Base Fare (₹50) + (Distance in km × ₹15)`.
2. **Dispatch Algorithm**: Rides are broadcasted to all online drivers simultaneously. The first driver to accept gets the ride assigned.
3. **Predefined Destinations**: Standard distance estimates are provided for popular locations (Railway Station, Vanaz, Wakad, EON Free Park, Phoenix Mall).

---

## 11. Known Limitations

1. **Map Coordinates**: Visual route progress on the customer screen is rendered using interactive SVG path simulation rather than a paid Google Maps Directions API key.
2. **Audio Autoplay Policy**: Modern web browsers require at least one user interaction (such as clicking on the page or submitting login) before playing synthetic Web Audio sound.
3. **Single Active Ride**: A customer or driver can have one active ride in progress at a time.

---

## 12. Features Not Completed / Future Roadmap

1. **Live GPS Telemetry**: Integration with mobile device GPS background location stream for real-time turn-by-turn map coordinates.
2. **Payment Gateway**: Real payment gateway integration (Razorpay / Stripe UPI / Cards) — currently rides settle directly upon completion.
3. **In-App Messaging Backend**: Direct in-app chat persistence and voice calling (currently simulated with quick call/SMS triggers).
4. **Push Notifications**: Web Push / FCM notifications for mobile when the browser tab is in the background.
