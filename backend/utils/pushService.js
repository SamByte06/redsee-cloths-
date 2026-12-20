const webpush = require('web-push');
const prisma = require('../config/prisma');

let vapidConfigured = false;

const ensureVapidConfigured = () => {
  if (vapidConfigured) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY ? process.env.VAPID_PUBLIC_KEY.trim() : '';
  const privateKey = process.env.VAPID_PRIVATE_KEY ? process.env.VAPID_PRIVATE_KEY.trim() : '';
  const subject = (process.env.VAPID_SUBJECT || 'mailto:sudhanshu@redsee.com').trim();

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
};

const getVapidPublicKey = () => {
  return process.env.VAPID_PUBLIC_KEY ? process.env.VAPID_PUBLIC_KEY.trim() : '';
};

const sendPushToSubscriptions = async (subscriptions, payloadObj) => {
  if (!subscriptions || subscriptions.length === 0) return;

  const payload = JSON.stringify(payloadObj);

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          payload
        );
      } catch (err) {
        // 404 or 410 means the browser/phone revoked or expired the subscription
        if (err.statusCode === 404 || err.statusCode === 410) {
          await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
        } else {
          console.error('[WebPush] Send error:', err.statusCode || err.message);
        }
      }
    })
  );
};

// Sends to ALL admin & coadmin devices (new coadmins automatically receive alerts once they allow notifications)
const sendAdminPushNotification = async ({ title, body, url = '/admin/orders', orderId = '' }) => {
  if (!ensureVapidConfigured()) {
    console.warn('[WebPush] Skipped: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not configured');
    return;
  }

  try {
    const subscriptions = await prisma.pushSubscription.findMany({
      where: {
        user: {
          role: { in: ['admin', 'coadmin'] },
        },
      },
    });

    await sendPushToSubscriptions(subscriptions, {
      title,
      body,
      url,
      orderId,
      tag: orderId ? `order-${orderId}` : 'redsee-order',
    });
  } catch (err) {
    console.error('[WebPush] Failed to query/send admin notifications:', err.message);
  }
};

// Sends to subscribed customers for new products, offers, banners, and events
const sendUserPushNotification = async ({ title, body, url = '/shop', tag = 'redsee-promo' }) => {
  if (!ensureVapidConfigured()) return;

  try {
    const subscriptions = await prisma.pushSubscription.findMany({
      where: {
        user: {
          role: 'user',
        },
      },
    });

    await sendPushToSubscriptions(subscriptions, {
      title,
      body,
      url,
      tag,
    });
  } catch (err) {
    console.error('[WebPush] Failed to query/send user notifications:', err.message);
  }
};

module.exports = {
  getVapidPublicKey,
  sendAdminPushNotification,
  sendUserPushNotification,
};
