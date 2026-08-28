const User = require('../models/User');
const bcrypt = require('bcryptjs');

const seedUsers = async () => {
  try {
    const customerExists = await User.findOne({ email: 'customer@test.com' });
    if (customerExists) return; // Already seeded

    const passwordHash = await bcrypt.hash('password123', 10);

    const users = [
      {
        name: 'Test Customer',
        email: 'customer@test.com',
        passwordHash,
        role: 'CUSTOMER'
      },
      {
        name: 'Test Driver 1',
        email: 'driver1@test.com',
        passwordHash,
        role: 'DRIVER'
      },
      {
        name: 'Test Driver 2',
        email: 'driver2@test.com',
        passwordHash,
        role: 'DRIVER'
      },
      {
        name: 'Test Driver 3',
        email: 'driver3@test.com',
        passwordHash,
        role: 'DRIVER'
      },
      {
        name: 'Test Driver 4',
        email: 'driver4@test.com',
        passwordHash,
        role: 'DRIVER'
      },
      {
        name: 'Test Driver 5',
        email: 'driver5@test.com',
        passwordHash,
        role: 'DRIVER'
      },
      {
        name: 'Test Driver 6',
        email: 'driver6@test.com',
        passwordHash,
        role: 'DRIVER'
      },
      {
        name: 'Test Driver 7',
        email: 'driver7@test.com',
        passwordHash,
        role: 'DRIVER'
      },
      {
        name: 'Test Driver 8',
        email: 'driver8@test.com',
        passwordHash,
        role: 'DRIVER'
      },
      {
        name: 'Test Driver 9',
        email: 'driver9@test.com',
        passwordHash,
        role: 'DRIVER'
      },
      {
        name: 'Test Driver 10',
        email: 'driver10@test.com',
        passwordHash,
        role: 'DRIVER'
      },
      {
        name: 'Test Admin',
        email: 'admin@test.com',
        passwordHash,
        role: 'ADMIN'
      }
    ];

    await User.insertMany(users);
    console.log('Seeded initial test users (customer, driver1, driver2, admin) with password "password123".');
  } catch (error) {
    console.error('Error seeding users:', error);
  }
};

module.exports = seedUsers;
