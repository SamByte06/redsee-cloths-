const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const prisma = require('./config/prisma');

dotenv.config();

const importData = async () => {
  try {
    await prisma.$connect();
    console.log('PostgreSQL Connected via Prisma');

    await prisma.user.deleteMany();
    await prisma.product.deleteMany();

    const salt = await bcrypt.genSalt(10);
    const superAdminPassword = await bcrypt.hash('12345678', salt);
    const defaultPassword = await bcrypt.hash('password123', salt);

    const users = [
      {
        name: 'Sudhanshu Admin',
        email: 'sudhanshu@redsee.com',
        password: superAdminPassword,
        role: 'admin',
        hasPassword: true,
      },
      {
        name: 'Staff Member',
        email: 'staff@redsee.com',
        password: defaultPassword,
        role: 'coadmin',
        hasPassword: true,
      },
      {
        name: 'Regular Customer',
        email: 'user@redsee.com',
        password: defaultPassword,
        role: 'user',
        hasPassword: true,
      },
    ];

    await prisma.user.createMany({ data: users });

    const dummyProducts = [
      {
        name: 'Redsee Signature Oversized Hoodie',
        slug: 'redsee-signature-oversized-hoodie',
        description: 'Premium dark red oversized hoodie with custom prints. Luxury streetwear essential.',
        images: ['https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=1000'],
        pricing: { originalPrice: 1499, discountPercentage: 15, finalPrice: 1299 },
        category: 'Hoodies',
        section: 'Men',
        variants: [
          { size: 'M', color: 'Dark Red', stock: 25 },
          { size: 'L', color: 'Black', stock: 25 },
        ],
        totalStock: 50,
        inventoryStatus: 'In Stock',
        published: true,
      },
      {
        name: 'Cyberpunk Aesthetic Sneakers',
        slug: 'cyberpunk-aesthetic-sneakers',
        description: 'Black and red futuristic sneakers designed for comfort and urban exploration.',
        images: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=1000'],
        pricing: { originalPrice: 2499, discountPercentage: 0, finalPrice: 2499 },
        category: 'Sneakers',
        section: 'Men',
        variants: [
          { size: '8', color: 'Black/Red', stock: 10 },
          { size: '9', color: 'Black/Red', stock: 10 },
        ],
        totalStock: 20,
        inventoryStatus: 'In Stock',
        published: true,
      },
      {
        name: 'Midnight Stealth Cargo Pants',
        slug: 'midnight-stealth-cargo-pants',
        description: 'Utility meets luxury. Multi-pocket design with a sleek dark aesthetic.',
        images: ['https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&q=80&w=1000'],
        pricing: { originalPrice: 1499, discountPercentage: 0, finalPrice: 1499 },
        category: 'Men',
        section: 'Men',
        variants: [
          { size: '30', color: 'Black', stock: 50 },
          { size: '32', color: 'Black', stock: 50 },
        ],
        totalStock: 100,
        inventoryStatus: 'In Stock',
        published: true,
      },
    ];

    for (const p of dummyProducts) {
      await prisma.product.create({ data: p });
    }

    console.log('Data Imported to PostgreSQL!');
    await prisma.$disconnect();
    process.exit(0);
  } catch (error) {
    console.error(`Error: ${error.message}`);
    await prisma.$disconnect();
    process.exit(1);
  }
};

importData();
