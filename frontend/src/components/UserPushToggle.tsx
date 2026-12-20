'use client';

import { useEffect, useState, useCallback } from 'react';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import api from '@/lib/axios';
import { urlBase64ToUint8Array } from '@/lib/pushUtils';

export default function UserPushToggle() {
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  const syncSubscriptionState = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing && Notification.permission === 'granted') {
        await api.post('/api/users/push/subscribe', { subscription: existing.toJSON() });
        setSubscribed(true);
      } else {
        setSubscribed(false);
      }
    } catch {
      // ignore initial sync errors
    }
  }, []);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return;
    }
    setSupported(true);
    setPermission(Notification.permission);
    if (Notification.permission === 'granted') {
      syncSubscriptionState();
    }
  }, [syncSubscriptionState]);

  const handleToggle = async () => {
    if (!supported || busy) return;
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      if (subscribed) {
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          await api.post('/api/users/push/unsubscribe', { endpoint: existing.endpoint });
          await existing.unsubscribe();
        }
        setSubscribed(false);
        return;
      }

      const perm = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') return;

      const { data } = await api.get('/api/users/push/vapid-key');
      if (!data?.publicKey) return;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(data.publicKey),
        });
      }

      await api.post('/api/users/push/subscribe', { subscription: sub.toJSON() });
      setSubscribed(true);
    } catch (err) {
      console.error('User push toggle error:', err);
    } finally {
      setBusy(false);
    }
  };

  if (!supported) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-black/30 p-4">
      <div className="flex items-start gap-3">
        {subscribed ? (
          <Bell size={18} className="text-[#E30613] mt-0.5 shrink-0" />
        ) : (
          <BellOff size={18} className="text-zinc-400 mt-0.5 shrink-0" />
        )}
        <div>
          <p className="text-zinc-900 dark:text-white font-montserrat text-sm font-semibold">
            Push Alerts (New Drops, Offers & Banners)
          </p>
          <p className="text-zinc-500 dark:text-gray-400 font-poppins text-xs">
            {permission === 'denied'
              ? 'Blocked in browser settings — allow notifications for redseestore.com to enable.'
              : subscribed
                ? 'Active on this device. You will be notified of new drops and offers.'
                : 'Allow push notifications to get instant alerts on your phone for new arrivals & deals.'}
          </p>
        </div>
      </div>
      <button
        type="button"
        disabled={busy || permission === 'denied'}
        onClick={handleToggle}
        className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-montserrat font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50 ${
          subscribed
            ? 'border border-zinc-300 dark:border-white/20 text-zinc-700 dark:text-gray-200 hover:bg-zinc-100 dark:hover:bg-white/10'
            : 'bg-[#E30613] text-white hover:bg-[#c20510]'
        }`}
      >
        {busy && <Loader2 size={14} className="animate-spin" />}
        {subscribed ? 'Disable' : 'Allow Notifications'}
      </button>
    </div>
  );
}
