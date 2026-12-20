'use client';

import { useEffect, useState, useCallback } from 'react';
import { Bell, X } from 'lucide-react';
import api from '@/lib/axios';
import { urlBase64ToUint8Array } from '@/lib/pushUtils';

export default function AdminPushSubscriber() {
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [subscribing, setSubscribing] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const registerAndSubscribe = useCallback(async () => {
    try {
      setSubscribing(true);
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      const { data } = await api.get('/api/admin/push/vapid-key');
      if (!data?.publicKey) return;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(data.publicKey),
        });
      }

      await api.post('/api/admin/push/subscribe', { subscription: subscription.toJSON() });
      setPermission('granted');
    } catch (err) {
      console.error('Admin push subscription error:', err);
    } finally {
      setSubscribing(false);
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
    const currentPerm = Notification.permission;
    setPermission(currentPerm);

    if (currentPerm === 'granted') {
      registerAndSubscribe();
    } else if (currentPerm === 'default') {
      // Attempt permission request automatically; browsers that require a tap will keep 'default' and show the banner below
      Notification.requestPermission()
        .then((result) => {
          setPermission(result);
          if (result === 'granted') {
            registerAndSubscribe();
          }
        })
        .catch(() => {});
    }
  }, [registerAndSubscribe]);

  const handleEnableClick = async () => {
    if (!supported) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      await registerAndSubscribe();
    }
  };

  if (!supported || permission === 'granted' || dismissed) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E30613]/40 bg-[#E30613]/10 px-4 py-3 text-sm">
      <div className="flex items-center gap-2.5">
        <Bell size={18} className="text-[#E30613] shrink-0" />
        <span className="font-medium">
          {permission === 'denied'
            ? 'Order notifications are blocked in your browser settings. Allow notifications for redseestore.com to get phone alerts.'
            : 'Enable phone & browser notifications to get instant alerts whenever a customer places an order — even when Chrome is closed.'}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {permission === 'default' && (
          <button
            type="button"
            disabled={subscribing}
            onClick={handleEnableClick}
            className="rounded bg-[#E30613] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c20510] disabled:opacity-50 cursor-pointer"
          >
            {subscribing ? 'Enabling...' : 'Allow Notifications'}
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss notification prompt"
          className="p-1 text-zinc-400 hover:text-foreground cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
