require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const connectDB = require('./src/config/db');
const apiRoutes = require('./src/routes/api');
const seedUsers = require('./src/seed/seedUsers');
const { initSocket } = require('./src/config/socket');

const app = express();
const server = http.createServer(app);

// Initialize Socket.io
initSocket(server);

// Connect to Database
connectDB().then(() => {
  // Seed initial users for testing
  seedUsers();
});

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api', apiRoutes);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => console.log(`Server running with Socket.io on port ${PORT}`));

