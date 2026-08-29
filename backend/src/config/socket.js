const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

let io = null;

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'PUT'],
      credentials: true
    }
  });

  // Authentication middleware for socket connections
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
    
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
        socket.user = decoded;
      } catch (err) {
        console.warn('Socket token verification failed:', err.message);
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    if (user) {
      const userRoom = `user:${user.id}`;
      socket.join(userRoom);

      if (user.role === 'DRIVER') {
        socket.join('drivers');
      } else if (user.role === 'ADMIN') {
        socket.join('admins');
      } else if (user.role === 'CUSTOMER') {
        socket.join('customers');
      }
    }

    // Allow manual join/re-auth if token was set after connection
    socket.on('authenticate', (token) => {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
        socket.user = decoded;
        socket.join(`user:${decoded.id}`);
        if (decoded.role === 'DRIVER') {
          socket.join('drivers');
        } else if (decoded.role === 'ADMIN') {
          socket.join('admins');
        } else if (decoded.role === 'CUSTOMER') {
          socket.join('customers');
        }
      } catch (err) {
        console.warn('Socket re-authentication failed:', err.message);
      }
    });

    socket.on('disconnect', () => {
      // Clean disconnect
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.io has not been initialized!');
  }
  return io;
};

// Helper event emitters
const emitRideCreated = (ride) => {
  if (!io) return;
  const customerId = ride.customerId?._id ? ride.customerId._id.toString() : ride.customerId?.toString();
  
  io.to('drivers').emit('ride:created', ride);
  io.to('admins').emit('ride:created', ride);
  if (customerId) {
    io.to(`user:${customerId}`).emit('ride:created', ride);
  }
};

const emitRideAccepted = (ride) => {
  if (!io) return;
  const customerId = ride.customerId?._id ? ride.customerId._id.toString() : ride.customerId?.toString();
  const driverId = ride.driverId?._id ? ride.driverId._id.toString() : ride.driverId?.toString();

  // Notify the customer their ride was accepted
  if (customerId) {
    io.to(`user:${customerId}`).emit('ride:accepted', ride);
    io.to(`user:${customerId}`).emit('ride:updated', ride);
  }
  // Notify the driver
  if (driverId) {
    io.to(`user:${driverId}`).emit('ride:accepted', ride);
    io.to(`user:${driverId}`).emit('ride:updated', ride);
  }
  // Notify other drivers so they can remove it from available broadcasts
  io.to('drivers').emit('ride:accepted', ride);
  // Notify admins
  io.to('admins').emit('ride:accepted', ride);
  io.to('admins').emit('ride:updated', ride);
};

const emitRideUpdated = (ride) => {
  if (!io) return;
  const customerId = ride.customerId?._id ? ride.customerId._id.toString() : ride.customerId?.toString();
  const driverId = ride.driverId?._id ? ride.driverId._id.toString() : ride.driverId?.toString();

  if (customerId) {
    io.to(`user:${customerId}`).emit('ride:updated', ride);
  }
  if (driverId) {
    io.to(`user:${driverId}`).emit('ride:updated', ride);
  }
  io.to('admins').emit('ride:updated', ride);
};

const emitRideCancelled = (ride) => {
  if (!io) return;
  const customerId = ride.customerId?._id ? ride.customerId._id.toString() : ride.customerId?.toString();
  const driverId = ride.driverId?._id ? ride.driverId._id.toString() : ride.driverId?.toString();

  if (customerId) {
    io.to(`user:${customerId}`).emit('ride:cancelled', ride);
    io.to(`user:${customerId}`).emit('ride:updated', ride);
  }
  if (driverId) {
    io.to(`user:${driverId}`).emit('ride:cancelled', ride);
    io.to(`user:${driverId}`).emit('ride:updated', ride);
  }
  io.to('drivers').emit('ride:cancelled', ride);
  io.to('admins').emit('ride:cancelled', ride);
  io.to('admins').emit('ride:updated', ride);
};

module.exports = {
  initSocket,
  getIO,
  emitRideCreated,
  emitRideAccepted,
  emitRideUpdated,
  emitRideCancelled
};
