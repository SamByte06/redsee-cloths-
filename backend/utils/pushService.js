const prisma = require('../config/prisma');

let webpushModule = null;
let vapidConfigured = false;

// Dynamic import supports both Node 18 (EC2) and Node 22/24 for ESM-only web-push
const getWebPush = async () => {
  if (!webpushModule) {
    const mod = await import('web-push');
    webpushModule = mod.default || mod;
  }
  return webpushModule;
};

const ensureVapidConfigured = async () => {
  const publicKey = process.env.VAPID_PUBLIC_KEY ? process.env.VAPID_PUBLIC_KEY.trim() : '';
  const privateKey = process.env.VAPID_PRIVATE_KEY ? process.env.VAPID_PRIVATE_KEY.trim() : '';
  const subject = (process.env.VAPID_SUBJECT || 'mailto:sudhanshu@redsee.com').trim();

  if (!publicKey || !privateKey) {
    return null;
  }

  const webpush = await getWebPush();
  if (!vapidConfigured) {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
  }
  return webpush;
};

const getVapidPublicKey = () => {
  return process.env.VAPID_PUBLIC_KEY ? process.env.VAPID_PUBLIC_KEY.trim() : '';
};

const sendPushToSubscriptions = async (webpush, subscriptions, payloadObj) => {
  if (!webpush || !subscriptions || subscriptions.length === 0) return;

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
  const webpush = await ensureVapidConfigured();
  if (!webpush) {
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

    await sendPushToSubscriptions(webpush, subscriptions, {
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
  const webpush = await ensureVapidConfigured();
  if (!webpush) return;

  try {
    const subscriptions = await prisma.pushSubscription.findMany({
      where: {
        user: {
          role: 'user',
        },
      },
    });

    await sendPushToSubscriptions(webpush, subscriptions, {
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
