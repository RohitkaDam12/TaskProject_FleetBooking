const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const authController = require('../controllers/authController');
const rideController = require('../controllers/rideController');
const adminController = require('../controllers/adminController');

// Auth
router.post('/auth/login', authController.login);

// Rides
router.post('/rides', authenticate, authorize(['CUSTOMER']), rideController.createRide);
router.get('/rides', authenticate, rideController.getRides);
router.get('/rides/:id', authenticate, rideController.getRideById);
router.post('/rides/:id/accept', authenticate, authorize(['DRIVER']), rideController.acceptRide);
router.post('/rides/:id/reject', authenticate, authorize(['DRIVER']), rideController.rejectRide);
router.patch('/rides/:id/status', authenticate, authorize(['DRIVER']), rideController.updateRideStatus);
router.post('/rides/:id/cancel', authenticate, authorize(['CUSTOMER']), rideController.cancelRide);

// Admin
router.get('/admin/metrics', authenticate, authorize(['ADMIN']), adminController.getMetrics);

module.exports = router;
