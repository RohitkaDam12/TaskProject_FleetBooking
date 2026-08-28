# Mini Fleet Booking and Tracking Platform

## Problem Overview
This project is a full-stack application for a Mini Fleet Booking and Tracking Platform where customers can book rides, drivers can accept and update ride statuses, and administrators can monitor all activities through a dashboard.

## Technology Stack
**Frontend**: Next.js (App Router), React, Tailwind CSS, Lucide React (icons), Axios (API client).
**Backend**: Node.js, Express.js, Mongoose (MongoDB ODM), JWT (Authentication).
**Database**: MongoDB (Local or Atlas).

## Environment Variables
Create a `.env` file in the `backend/` directory with the following values:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/fleet_booking
JWT_SECRET=super_secret_jwt_key
```
*(Note: If `MONGO_URI` or `JWT_SECRET` is not provided, the backend falls back to defaults for ease of local testing).*

## Database Setup
1. Ensure you have MongoDB running locally on port `27017` or update the `MONGO_URI` to your MongoDB Atlas cluster.
2. The database schema includes two primary models: `User` and `Ride`.
3. The database will automatically be seeded with test users when the backend server starts for the first time.

### Test Credentials Seeded Automatically
- **Customer**: `customer@test.com`
- **Driver 1**: `driver1@test.com`
- **Driver 2**: `driver2@test.com`
- **Admin**: `admin@test.com`
- **Password (for all)**: `password123`

## How to run the Backend
1. Open a terminal and navigate to the `backend/` directory.
2. Run `npm install`
3. Run `npm run dev` (starts the server with nodemon on port 5000).

## How to run the Frontend
1. Open a terminal and navigate to the `frontend/` directory.
2. Run `npm install`
3. Run `npm run dev` (starts the Next.js app on port 3000).
4. Visit `http://localhost:3000` in your browser.

## Test Instructions
1. Log in as a customer, enter a pickup and destination to book a ride.
2. Open a new incognito window, log in as a driver, and you will see the new ride request in the available list.
3. Accept the ride as a driver and use the action button to transition the ride through its lifecycle (`ACCEPTED` -> `DRIVER_ARRIVING` -> `STARTED` -> `COMPLETED`).
4. Log in as an admin in another window to see overall metrics and filter all bookings by status.

## API Documentation
- `POST /api/auth/login` : Authenticate user and return JWT token.
- `POST /api/rides` : Create a new ride booking (Customer only).
- `GET /api/rides` : Get list of rides.
- `GET /api/rides/:id` : Get specific ride details.
- `POST /api/rides/:id/accept` : Accept a requested ride (Driver only). Uses atomic `$set` to prevent duplicate acceptance.
- `PATCH /api/rides/:id/status` : Update ride status through the lifecycle (Driver only).
- `POST /api/rides/:id/cancel` : Cancel a requested ride (Customer only).
- `GET /api/admin/metrics` : Fetch global metrics (Admin only).

## Assumptions
- Real map integration (Google Maps) was made optional; thus, distance calculation is randomized for demo purposes, and address inputs are plain text.
- Simple polling is used instead of WebSockets/Real-time updates to reduce complexity for this MVP.
- All drivers share the same global pool of requested rides.

## Known Limitations
- Does not use WebSockets for real-time ride tracking updates.
- Lacks pagination on the admin dashboard (currently fetches all rides).
- Does not include a CI/CD pipeline or Dockerfile in this current local MVP setup.

## Features not completed
- Map display using Google Maps / OpenStreetMap.
- Live location updates.
- Unit and integration tests (Jest configured but no test files were written due to time constraints).
