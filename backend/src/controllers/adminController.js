const Ride = require('../models/Ride');

const getMetrics = async (req, res) => {
  try {
    const totalUsers = await require('../models/User').countDocuments();
    const totalRides = await Ride.countDocuments();
    
    // Group rides by status
    const ridesByStatus = await Ride.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    // Ensure all statuses are present in the array even if 0
    const statuses = ['REQUESTED', 'ACCEPTED', 'DRIVER_ARRIVING', 'STARTED', 'COMPLETED', 'CANCELLED'];
    const formattedRidesByStatus = statuses.map(status => {
      const found = ridesByStatus.find(r => r._id === status);
      return { _id: status, count: found ? found.count : 0 };
    });

    const completedRidesList = await Ride.find({ status: 'COMPLETED' });
    const totalRevenue = completedRidesList.reduce((acc, ride) => acc + ride.estimatedFare, 0);

    const allRides = await Ride.find()
      .populate('customerId', 'name email')
      .populate('driverId', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      totalUsers,
      totalRides,
      totalRevenue,
      ridesByStatus: formattedRidesByStatus,
      allRides
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch metrics' });
  }
};

module.exports = { getMetrics };
