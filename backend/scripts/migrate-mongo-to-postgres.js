const dotenv = require('dotenv');
const mongoose = require('mongoose');
const prisma = require('../config/prisma');

dotenv.config();

const toId = (val) => (val ? String(val) : null);
const toIdArray = (arr) => (Array.isArray(arr) ? arr.map((v) => String(v)) : []);
const toDate = (val, fallback = undefined) => (val ? new Date(val) : fallback);

async function migrateCollection(db, collectionName, handler) {
  const exists = await db.listCollections({ name: collectionName }).hasNext();
  if (!exists) {
    console.log(`[skip] Collection "${collectionName}" not found in MongoDB`);
    return 0;
  }

  const docs = await db.collection(collectionName).find({}).toArray();
  let count = 0;
  for (const doc of docs) {
    try {
      await handler(doc);
      count++;
    } catch (err) {
      console.error(`[error] ${collectionName} (${doc._id}): ${err.message}`);
    }
  }
  console.log(`[ok] Migrated ${count}/${docs.length} documents from "${collectionName}"`);
  return count;
}

async function runMigration() {
  if (!process.env.MONGO_URI) {
    console.error('Error: MONGO_URI environment variable is required.');
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error('Error: DATABASE_URL environment variable is required.');
    process.exit(1);
  }

  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  console.log('Connected to MongoDB.');

  console.log('Connecting to PostgreSQL via Prisma...');
  await prisma.$connect();
  console.log('Connected to PostgreSQL.');

  const userIds = new Set();
  const productIds = new Set();

  // 1. Users
  await migrateCollection(db, 'users', async (doc) => {
    const id = toId(doc._id);
    userIds.add(id);
    const data = {
      firebaseUid: doc.firebaseUid || null,
      name: doc.name || 'User',
      email: doc.email || null,
      phone: doc.phone || null,
      password: doc.password || null,
      hasPassword: Boolean(doc.hasPassword),
      authProvider: doc.authProvider || 'email',
      avatar: doc.avatar || null,
      isVerified: Boolean(doc.isVerified),
      emailOtp: doc.emailOtp || null,
      otpExpire: toDate(doc.otpExpire, null),
      tempPassword: doc.tempPassword || null,
      gender: doc.gender || null,
      role: doc.role || 'user',
      permissions: Array.isArray(doc.permissions) ? doc.permissions : [],
      addresses: Array.isArray(doc.addresses) ? doc.addresses : [],
      wishlist: toIdArray(doc.wishlist),
      cart: Array.isArray(doc.cart) ? doc.cart : [],
      rewards: Number(doc.rewards) || 0,
      orderHistory: toIdArray(doc.orderHistory),
      recentlyViewed: Array.isArray(doc.recentlyViewed)
        ? doc.recentlyViewed.map((rv) => ({
            productId: toId(rv.productId),
            viewedAt: rv.viewedAt ? new Date(rv.viewedAt).toISOString() : new Date().toISOString(),
          }))
        : [],
    };
    await prisma.user.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  // 2. Categories
  await migrateCollection(db, 'categories', async (doc) => {
    const id = toId(doc._id);
    const data = {
      name: doc.name,
      slug: doc.slug,
      section: doc.section || null,
      parentCategory: toId(doc.parentCategory),
      imageUrl: doc.imageUrl || '',
      isActive: doc.isActive !== undefined ? Boolean(doc.isActive) : true,
      order: Number(doc.order) || 0,
    };
    await prisma.category.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  // 3. Banners
  await migrateCollection(db, 'banners', async (doc) => {
    const id = toId(doc._id);
    const data = {
      imageUrl: doc.imageUrl,
      linkUrl: doc.linkUrl || '/shop',
      title: doc.title || null,
      description: doc.description || null,
      isActive: doc.isActive !== undefined ? Boolean(doc.isActive) : true,
      order: Number(doc.order) || 0,
      startDate: toDate(doc.startDate, null),
      endDate: toDate(doc.endDate, null),
    };
    await prisma.banner.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  // 4. Products
  await migrateCollection(db, 'products', async (doc) => {
    const id = toId(doc._id);
    productIds.add(id);
    const data = {
      name: doc.name,
      slug: doc.slug,
      description: doc.description || '',
      category: doc.category || 'Uncategorized',
      section: doc.section || 'Men',
      navbarCategory: doc.navbarCategory || '',
      bannerId: toId(doc.bannerId),
      brand: doc.brand || 'Redsee Store',
      clicks: Number(doc.clicks) || 0,
      salesCount: Number(doc.salesCount) || 0,
      totalStock: Number(doc.totalStock) || 0,
      pricing: doc.pricing || { originalPrice: 0, discountPercentage: 0, finalPrice: 0 },
      supplierUrl: doc.supplierUrl || '',
      supplierCost: Number(doc.supplierCost) || 0,
      variants: Array.isArray(doc.variants) ? doc.variants : [],
      images: Array.isArray(doc.images) ? doc.images : [],
      tags: Array.isArray(doc.tags) ? doc.tags : [],
      inventoryStatus: doc.inventoryStatus || 'In Stock',
      featured: Boolean(doc.featured),
      published: doc.published !== undefined ? Boolean(doc.published) : true,
      createdBy: toId(doc.createdBy),
    };
    await prisma.product.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  // 5. Coupons
  await migrateCollection(db, 'coupons', async (doc) => {
    const id = toId(doc._id);
    const data = {
      code: doc.code,
      discount: Number(doc.discount) || 0,
      expiry: toDate(doc.expiry, new Date()),
      isActive: doc.isActive !== undefined ? Boolean(doc.isActive) : true,
    };
    await prisma.coupon.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  // 6. Events
  await migrateCollection(db, 'events', async (doc) => {
    const id = toId(doc._id);
    const data = {
      title: doc.title,
      description: doc.description || '',
      imageUrl: doc.imageUrl || '',
      date: toDate(doc.date, new Date()),
      link: doc.link || '',
      isActive: doc.isActive !== undefined ? Boolean(doc.isActive) : true,
    };
    await prisma.event.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  // 7. Lookbooks
  await migrateCollection(db, 'lookbooks', async (doc) => {
    const id = toId(doc._id);
    const data = {
      imageUrl: doc.imageUrl,
      chapter: doc.chapter,
      title: doc.title,
      span: doc.span || 'col-span-1 row-span-1 md:h-[217px]',
      isActive: doc.isActive !== undefined ? Boolean(doc.isActive) : true,
      order: Number(doc.order) || 0,
    };
    await prisma.lookbook.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  // 8. Orders
  await migrateCollection(db, 'orders', async (doc) => {
    const id = toId(doc._id);
    const userId = toId(doc.userId);
    if (!userIds.has(userId)) {
      throw new Error(`Referenced userId "${userId}" not found in users collection`);
    }
    const products = Array.isArray(doc.products)
      ? doc.products.map((item) => ({
          ...item,
          product: toId(item.product),
        }))
      : [];
    const data = {
      userId,
      products,
      paymentStatus: doc.paymentStatus || 'Pending',
      orderStatus: doc.orderStatus || 'Pending',
      shippingAddress: doc.shippingAddress || null,
      paymentMethod: doc.paymentMethod || 'COD',
      utrNumber: doc.utrNumber || null,
      meeshoOrderId: doc.meeshoOrderId || null,
      resellerNotes: doc.resellerNotes || null,
      trackingId: doc.trackingId || null,
      courier: doc.courier || null,
      totalAmount: Number(doc.totalAmount) || 0,
      razorpayOrderId: doc.razorpayOrderId || null,
      razorpayPaymentId: doc.razorpayPaymentId || null,
      razorpaySignature: doc.razorpaySignature || null,
      isDelivered: Boolean(doc.isDelivered),
      deliveredAt: toDate(doc.deliveredAt, null),
    };
    await prisma.order.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  // 9. PendingPayments
  await migrateCollection(db, 'pendingpayments', async (doc) => {
    const id = toId(doc._id);
    const userId = toId(doc.userId);
    if (!userIds.has(userId)) {
      throw new Error(`Referenced userId "${userId}" not found in users collection`);
    }
    const items = Array.isArray(doc.items)
      ? doc.items.map((item) => ({ ...item, product: toId(item.product) }))
      : [];
    const data = {
      razorpayOrderId: doc.razorpayOrderId,
      userId,
      items,
      shippingAddress: doc.shippingAddress || null,
      calculatedAmount: Number(doc.calculatedAmount) || 0,
      status: doc.status || 'pending',
      completedOrderId: doc.completedOrderId || null,
    };
    await prisma.pendingPayment.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  // 10. Reviews
  await migrateCollection(db, 'reviews', async (doc) => {
    const id = toId(doc._id);
    const userId = toId(doc.userId);
    const productId = toId(doc.productId);
    if (!userIds.has(userId) || !productIds.has(productId)) {
      throw new Error(`Missing user (${userId}) or product (${productId}) reference`);
    }
    const data = {
      productId,
      userId,
      orderId: toId(doc.orderId) || '',
      userName: doc.userName || 'Customer',
      userProfileImage: doc.userProfileImage || null,
      rating: Number(doc.rating) || 5,
      reviewTitle: doc.reviewTitle || null,
      reviewDescription: doc.reviewDescription || '',
      reviewImages: Array.isArray(doc.reviewImages) ? doc.reviewImages : [],
      reviewVideos: Array.isArray(doc.reviewVideos) ? doc.reviewVideos : [],
      isVerifiedPurchase: doc.isVerifiedPurchase !== undefined ? Boolean(doc.isVerifiedPurchase) : true,
      isHidden: Boolean(doc.isHidden),
      isFeatured: Boolean(doc.isFeatured),
      isPinned: Boolean(doc.isPinned),
      isResolved: Boolean(doc.isResolved),
      adminReply: doc.adminReply || null,
    };
    await prisma.review.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  // 11. Tickets
  await migrateCollection(db, 'tickets', async (doc) => {
    const id = toId(doc._id);
    const userId = toId(doc.userId);
    if (!userIds.has(userId)) {
      throw new Error(`Referenced userId "${userId}" not found in users collection`);
    }
    const assignedAdmin = toId(doc.assignedAdmin);
    const data = {
      userId,
      orderId: doc.orderId || null,
      subject: doc.subject || 'Support Ticket',
      category: doc.category || 'General',
      description: doc.description || '',
      attachments: Array.isArray(doc.attachments) ? doc.attachments : [],
      status: doc.status || 'Open',
      priority: doc.priority || 'Low',
      assignedAdmin: assignedAdmin && userIds.has(assignedAdmin) ? assignedAdmin : null,
      internalNotes: Array.isArray(doc.internalNotes) ? doc.internalNotes : [],
      messages: Array.isArray(doc.messages) ? doc.messages : [],
    };
    await prisma.ticket.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: toDate(doc.createdAt, new Date()) },
    });
  });

  console.log('\nMigration completed.');
  await prisma.$disconnect();
  await mongoose.disconnect();
}

runMigration().catch(async (err) => {
  console.error('Migration failed:', err);
  await prisma.$disconnect();
  await mongoose.disconnect();
  process.exit(1);
});
