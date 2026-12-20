const prisma = require('../config/prisma');
const { getVapidPublicKey } = require('../utils/pushService');

const getPublicKey = (req, res) => {
  const publicKey = getVapidPublicKey();
  if (!publicKey) {
    return res.status(503).json({ message: 'Web Push VAPID keys not configured on server' });
  }
  res.json({ publicKey });
};

const subscribePush = async (req, res) => {
  try {
    const { subscription } = req.body;
    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return res.status(400).json({ message: 'Invalid push subscription payload' });
    }

    const saved = await prisma.pushSubscription.upsert({
      where: { endpoint: subscription.endpoint },
      update: {
        userId: req.user.id,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userAgent: req.headers['user-agent'] || null,
      },
      create: {
        userId: req.user.id,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userAgent: req.headers['user-agent'] || null,
      },
    });

    res.status(201).json({ message: 'Subscribed to admin push notifications', id: saved.id });
  } catch (error) {
    console.error('subscribePush error:', error);
    res.status(500).json({ message: 'Failed to save push subscription' });
  }
};

const unsubscribePush = async (req, res) => {
  try {
    const { endpoint } = req.body;
    if (endpoint) {
      await prisma.pushSubscription.deleteMany({ where: { endpoint } });
    }
    res.json({ message: 'Unsubscribed from push notifications' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to unsubscribe' });
  }
};

module.exports = {
  getPublicKey,
  subscribePush,
  unsubscribePush,
};
