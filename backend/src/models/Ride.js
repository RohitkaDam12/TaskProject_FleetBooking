const mongoose = require('mongoose');

const rideStatusHistorySchema = new mongoose.Schema({
  previousStatus: { type: String },
  newStatus: { type: String, required: true },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  timestamp: { type: Date, default: Date.now }
});

const rideSchema = new mongoose.Schema({
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  driverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  pickup: { type: String, required: true },
  destination: { type: String, required: true },
  estimatedDistance: { type: Number, required: true },
  estimatedFare: { type: Number, required: true },
  status: { 
    type: String, 
    enum: ['REQUESTED', 'ACCEPTED', 'DRIVER_ARRIVING', 'STARTED', 'COMPLETED', 'CANCELLED'],
    default: 'REQUESTED' 
  },
  requestedTime: { type: Date, default: Date.now },
  statusHistory: [rideStatusHistorySchema]
}, { timestamps: true });

module.exports = mongoose.model('Ride', rideSchema);
