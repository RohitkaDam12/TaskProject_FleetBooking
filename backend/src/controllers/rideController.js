const Ride = require('../models/Ride');
const User = require('../models/User');
const {
  emitRideCreated,
  emitRideAccepted,
  emitRideUpdated,
  emitRideCancelled
} = require('../config/socket');

const createRide = async (req, res) => {
  try {
    const { pickup, destination, notes, estimatedDistance } = req.body;
    
    // Simple fare calculation: Base 50 + 15 per km
    const distance = estimatedDistance || 5;
    const estimatedFare = 50 + distance * 15;

    const ride = new Ride({
      customerId: req.user.id,
      pickup,
      destination,
      estimatedDistance: distance,
      estimatedFare,
      status: 'REQUESTED'
    });

    await ride.save();

    const populatedRide = await Ride.findById(ride._id)
      .populate('customerId', 'name email')
      .populate('driverId', 'name email');

    emitRideCreated(populatedRide);

    res.status(201).json(populatedRide);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create ride' });
  }
};

const getRides = async (req, res) => {
  try {
    let query = {};
    
    if (req.user.role === 'DRIVER') {
      if (req.query.myRides) {
        query = { driverId: req.user.id };
      } else {
        query = { status: 'REQUESTED' };
      }
    } else if (req.user.role === 'CUSTOMER') {
      query = { customerId: req.user.id };
    }
    
    if (req.query.status) {
      query.status = req.query.status;
    }

    const rides = await Ride.find(query)
      .populate('customerId', 'name email')
      .populate('driverId', 'name email')
      .sort({ createdAt: -1 });

    res.json(rides);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch rides' });
  }
};

const getRideById = async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id)
      .populate('customerId', 'name email')
      .populate('driverId', 'name email');
      
    if (!ride) return res.status(404).json({ error: 'Ride not found' });
    
    if (req.user.role === 'CUSTOMER' && ride.customerId._id.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    
    if (req.user.role === 'DRIVER' && ride.driverId && ride.driverId._id.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    
    res.json(ride);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch ride' });
  }
};

const acceptRide = async (req, res) => {
  try {
    const ride = await Ride.findOneAndUpdate(
      { _id: req.params.id, status: 'REQUESTED' },
      { 
        $set: { 
          status: 'ACCEPTED', 
          driverId: req.user.id 
        },
        $push: {
          statusHistory: {
            previousStatus: 'REQUESTED',
            newStatus: 'ACCEPTED',
            changedBy: req.user.id
          }
        }
      },
      { returnDocument: 'after' }
    );

    if (!ride) {
      const existingRide = await Ride.findById(req.params.id);
      if (existingRide && existingRide.status !== 'REQUESTED') {
        return res.status(409).json({ error: 'Ride has already been accepted or is no longer available' });
      }
      return res.status(404).json({ error: 'Ride not found' });
    }

    const populatedRide = await Ride.findById(ride._id)
      .populate('customerId', 'name email')
      .populate('driverId', 'name email');

    emitRideAccepted(populatedRide);

    res.json(populatedRide);
  } catch (error) {
    res.status(500).json({ error: 'Failed to accept ride' });
  }
};

const rejectRide = async (req, res) => {
  try {
    const ride = await Ride.findOneAndUpdate(
      { _id: req.params.id, status: 'REQUESTED' },
      { 
        $unset: { driverId: 1 }
      },
      { returnDocument: 'after' }
    );

    if (!ride) {
      return res.status(404).json({ error: 'Ride not found' });
    }

    const populatedRide = await Ride.findById(ride._id)
      .populate('customerId', 'name email')
      .populate('driverId', 'name email');

    res.json(populatedRide);
  } catch (error) {
    res.status(500).json({ error: 'Failed to reject ride' });
  }
};

const updateRideStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const ride = await Ride.findById(req.params.id);
    
    if (!ride) return res.status(404).json({ error: 'Ride not found' });
    
    if (req.user.role === 'DRIVER' && ride.driverId?.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized. You are not the assigned driver.' });
    }

    const validTransitions = {
      'REQUESTED': ['ACCEPTED', 'CANCELLED'],
      'ACCEPTED': ['DRIVER_ARRIVING'],
      'DRIVER_ARRIVING': ['STARTED'],
      'STARTED': ['COMPLETED'],
      'COMPLETED': [],
      'CANCELLED': []
    };

    if (!validTransitions[ride.status].includes(status)) {
      return res.status(400).json({ error: `Invalid transition from ${ride.status} to ${status}` });
    }

    const previousStatus = ride.status;
    ride.status = status;
    ride.statusHistory.push({
      previousStatus,
      newStatus: status,
      changedBy: req.user.id
    });

    await ride.save();

    const populatedRide = await Ride.findById(ride._id)
      .populate('customerId', 'name email')
      .populate('driverId', 'name email');

    emitRideUpdated(populatedRide);

    res.json(populatedRide);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update status' });
  }
};

const cancelRide = async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    
    if (!ride) return res.status(404).json({ error: 'Ride not found' });
    
    if (ride.customerId.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    
    if (ride.status === 'STARTED' || ride.status === 'COMPLETED') {
      return res.status(400).json({ error: 'Cannot cancel a ride that has started or completed' });
    }

    const previousStatus = ride.status;
    ride.status = 'CANCELLED';
    ride.statusHistory.push({
      previousStatus,
      newStatus: 'CANCELLED',
      changedBy: req.user.id
    });

    await ride.save();

    const populatedRide = await Ride.findById(ride._id)
      .populate('customerId', 'name email')
      .populate('driverId', 'name email');

    emitRideCancelled(populatedRide);

    res.json(populatedRide);
  } catch (error) {
    res.status(500).json({ error: 'Failed to cancel ride' });
  }
};

module.exports = {
  createRide,
  getRides,
  getRideById,
  acceptRide,
  rejectRide,
  updateRideStatus,
  cancelRide
};

