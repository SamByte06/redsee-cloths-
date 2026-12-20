const prisma = require('../config/prisma');
const { sendAdminPushNotification } = require('../utils/pushService');
const {
  validateAndCalculate,
  calculateTotals,
  decrementStock,
  generateUniqueOrderId,
} = require('./paymentController');

// Helper to hydrate products.product (and optionally userId -> { _id, id, name, email }) on orders
const hydrateOrders = async (orders, { includeUser = false } = {}) => {
  const isArray = Array.isArray(orders);
  const list = isArray ? orders : orders ? [orders] : [];
  if (list.length === 0) return isArray ? [] : null;

  const productIds = new Set();
  for (const o of list) {
    if (Array.isArray(o.products)) {
      for (const item of o.products) {
        if (item && typeof item.product === 'string') {
          productIds.add(item.product);
        }
      }
    }
  }

  const prodMap = new Map();
  if (productIds.size > 0) {
    const prods = await prisma.product.findMany({
      where: { id: { in: Array.from(productIds) } },
    });
    for (const p of prods) {
      prodMap.set(p.id, p);
    }
  }

  const hydrated = list.map((o) => {
    const { user, ...rest } = o;
    return {
      ...rest,
      userId: includeUser && user ? user : rest.userId,
      products: Array.isArray(rest.products)
        ? rest.products.map((item) => ({
            ...item,
            product: prodMap.get(item.product) || item.product,
          }))
        : [],
    };
  });

  return isArray ? hydrated : hydrated[0];
};

const createOrder = async (req, res) => {
  try {
    const { products, shippingAddress, paymentMethod, razorpayPaymentId, utrNumber } = req.body;

    // Block Razorpay orders from this endpoint — they must go through /api/payment/verify
    if (paymentMethod === 'Razorpay') {
      return res.status(400).json({ message: 'Razorpay orders must be placed through /api/payment/verify after payment verification' });
    }

    if (!products || products.length === 0) {
      return res.status(400).json({ message: 'No order items' });
    }

    if (!paymentMethod || !['COD', 'UPI'].includes(paymentMethod)) {
      return res.status(400).json({ message: 'Invalid payment method. Use COD or UPI.' });
    }

    // HARDCODED FALLBACK FOR PREVIEW
    if (['1', '2', '3'].includes(req.user.id?.toString())) {
      const mockId = Math.floor(10000000 + Math.random() * 90000000).toString();
      return res.status(201).json({
        _id: mockId,
        userId: req.user.id,
        products,
        shippingAddress,
        paymentMethod,
        totalAmount: 0,
        paymentStatus: 'Pending',
        orderStatus: 'Confirmed',
        razorpayPaymentId,
      });
    }

    // Server-side validation: fetch products from DB, verify stock, calculate prices
    const items = products.map((p) => ({
      product: p.product,
      quantity: p.quantity,
      size: p.size,
      color: p.color,
    }));

    const { validatedItems, subtotal } = await validateAndCalculate(items);
    const { totalAmount } = calculateTotals(subtotal);

    const orderId = await generateUniqueOrderId();
    const createdOrder = await prisma.order.create({
      data: {
        id: orderId,
        userId: req.user.id,
        products: validatedItems,
        shippingAddress,
        paymentMethod,
        totalAmount,
        paymentStatus: 'Pending',
        orderStatus: 'Pending',
        utrNumber: paymentMethod === 'UPI' ? (utrNumber || razorpayPaymentId || null) : null,
        razorpayPaymentId: paymentMethod === 'UPI' ? (razorpayPaymentId || utrNumber || null) : null,
      },
    });

    // Decrement stock and increment salesCount
    await decrementStock(validatedItems);

    // Notify Admin Panel in real-time (when running with Socket.IO)
    const customerName = shippingAddress?.name || req.user?.name || 'Customer';
    const io = req.app.get('socketio');
    if (io) {
      io.emit('new_order', {
        _id: createdOrder.id,
        totalAmount: createdOrder.totalAmount,
        paymentMethod: createdOrder.paymentMethod,
        utrNumber: createdOrder.utrNumber,
        customerName,
        createdAt: createdOrder.createdAt,
      });
    }

    // Send Web Push Notification to Admin phone/browsers (even when Chrome is closed)
    sendAdminPushNotification({
      title: `New ${createdOrder.paymentMethod} Order #${createdOrder.id}`,
      body: `${customerName} placed an order for ₹${Number(createdOrder.totalAmount).toLocaleString('en-IN')}`,
      url: '/admin/orders',
      orderId: createdOrder.id,
    }).catch((err) => console.error('Admin push error:', err.message));

    res.status(201).json(createdOrder);
  } catch (error) {
    console.error('createOrder error:', error);
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message });
  }
};

const getOrderById = async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (order) {
      const populated = await hydrateOrders(order, { includeUser: true });
      res.json(populated);
    } else {
      res.status(404).json({ message: 'Order not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getMyOrders = async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    const populated = await hydrateOrders(orders);
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getAllOrders = async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    const populated = await hydrateOrders(orders, { includeUser: true });
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const { status, paymentStatus, courier, trackingId, meeshoOrderId, resellerNotes } = req.body;
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });

    if (order) {
      const data = {};
      if (status !== undefined) data.orderStatus = status;
      if (paymentStatus !== undefined) data.paymentStatus = paymentStatus;
      if (courier !== undefined) data.courier = courier;
      if (trackingId !== undefined) data.trackingId = trackingId;
      if (meeshoOrderId !== undefined) data.meeshoOrderId = meeshoOrderId;
      if (resellerNotes !== undefined) data.resellerNotes = resellerNotes;

      if (status === 'Delivered') {
        data.isDelivered = true;
        data.deliveredAt = new Date();
      }

      const updatedOrder = await prisma.order.update({
        where: { id: order.id },
        data,
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });

      const populated = await hydrateOrders(updatedOrder, { includeUser: true });
      res.json(populated);
    } else {
      res.status(404).json({ message: 'Order not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateMyOrderAddress = async (req, res) => {
  try {
    const { name, street, city, state, zipCode, country, phone } = req.body;
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Verify ownership
    if (order.userId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this order' });
    }

    // Verify order is active
    if (['Delivered', 'Cancelled'].includes(order.orderStatus)) {
      return res.status(400).json({ message: 'Cannot change shipping details for delivered or cancelled orders' });
    }

    const currentAddr = order.shippingAddress || {};
    const updatedShippingAddress = {
      name: name || currentAddr.name,
      street: street || currentAddr.street,
      city: city || currentAddr.city,
      state: state || currentAddr.state,
      zipCode: zipCode || currentAddr.zipCode,
      country: country || currentAddr.country,
      phone: phone || currentAddr.phone,
    };

    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: { shippingAddress: updatedShippingAddress },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    const populated = await hydrateOrders(updatedOrder, { includeUser: true });
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createOrder,
  getOrderById,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  updateMyOrderAddress,
};
