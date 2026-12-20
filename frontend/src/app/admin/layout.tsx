'use client';

import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@/store/store';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { 
  LayoutDashboard, Package, ShoppingBag, Users, Settings, Archive, Tags, 
  BadgePercent, Headphones, CalendarDays, Sparkles, Menu, X, User, LogOut, Camera, Star, Bell
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { logout } from '@/store/authSlice';
import api from '@/lib/axios';
import { getSocket } from '@/lib/socket';
import AdminPushSubscriber from '@/components/AdminPushSubscriber';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = useSelector((state: RootState) => state.auth);
  const router = useRouter();
  const dispatch = useDispatch();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newOrderAlert, setNewOrderAlert] = useState<any>(null);
  const [unreadOrders, setUnreadOrders] = useState(0);

  useEffect(() => {
    if (!user || !['admin', 'coadmin'].includes(user.role)) {
      router.push('/auth');
      return;
    }

    const socket = getSocket();
    socket.connect();
    const handleNewOrder = (orderData: any) => {
      setNewOrderAlert(orderData);
      setUnreadOrders((prev) => prev + 1);
    };
    socket.on('new_order', handleNewOrder);

    return () => {
      socket.off('new_order', handleNewOrder);
    };
  }, [user, router]);

  if (!user || !['admin', 'coadmin'].includes(user.role)) return null;

  const isAdmin = user.role === 'admin';

  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (err) {
      console.error('Logout error:', err);
    }
    dispatch(logout());
    router.push('/auth');
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-background text-foreground">
      {/* Mobile Header Bar */}
      <header className="md:hidden sticky top-0 z-40 bg-[#111111] text-white border-b border-[#262626] flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="text-white p-1.5 -ml-1.5 rounded hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Menu size={22} />
          </button>
          <h2 className="text-xl font-bebas tracking-wider text-[#E30613]">
            STAFF PANEL
          </h2>
        </div>

        <button
          onClick={handleLogout}
          aria-label="Logout"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#E30613] hover:bg-[#c20510] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
        >
          <LogOut size={14} />
          <span>Logout</span>
        </button>
      </header>

      {/* Mobile Drawer (Menu overlay) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex md:hidden"
          >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
            
            {/* Sidebar drawer content */}
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="relative w-[280px] bg-zinc-950 h-full border-r border-zinc-200 dark:border-white/10 flex flex-col p-6 overflow-y-auto text-white z-10"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bebas tracking-widest text-[#ff0033]">
                  STAFF MENU
                </h2>
                <button onClick={() => setMobileMenuOpen(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                  <X size={20} />
                </button>
              </div>

              <nav className="flex-1 space-y-4" onClick={() => setMobileMenuOpen(false)}>
                <Link href="/admin" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                  <LayoutDashboard size={20} className="mr-3" /> Dashboard
                </Link>
                <Link href="/admin/products" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                  <Package size={20} className="mr-3" /> Products
                </Link>
                <Link href="/admin/inventory" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                  <Archive size={20} className="mr-3" /> Inventory
                </Link>
                <Link href="/admin/categories" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                  <Tags size={20} className="mr-3" /> Categories
                </Link>
                <Link href="/admin/banners" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                  <Sparkles size={20} className="mr-3" /> Manage Banners
                </Link>
                <Link href="/admin/studio" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                  <Camera size={20} className="mr-3" /> Studio Management
                </Link>
                <Link href="/admin/orders" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                  <ShoppingBag size={20} className="mr-3" /> Orders
                </Link>
                <Link href="/admin/discounts" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                  <BadgePercent size={20} className="mr-3" /> Discounts
                </Link>
                <Link href="/admin/support" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                  <Headphones size={20} className="mr-3" /> Support
                </Link>
                <Link href="/admin/reviews" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                  <Star size={20} className="mr-3" /> Reviews
                </Link>
                {isAdmin && (
                  <>
                    <Link href="/admin/users" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                      <Users size={20} className="mr-3" /> Staff Management
                    </Link>
                    <Link href="/admin/settings" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                      <Settings size={20} className="mr-3" /> Settings
                    </Link>
                  </>
                )}
              </nav>

              {/* User section at bottom of Mobile Sidebar */}
              <div className="mt-auto pt-6 border-t border-white/10 flex flex-col space-y-4">
                <Link 
                  href="/admin/profile" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center space-x-3 p-2 rounded-lg hover:bg-white/5 transition-all group cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[#ff0033] group-hover:border-[#ff0033]/50 transition-colors">
                    <User size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-poppins font-medium text-white truncate group-hover:text-[#ff0033] transition-colors">{user.name}</p>
                    <p className="text-[10px] font-montserrat uppercase tracking-widest text-zinc-500">{user.role}</p>
                  </div>
                </Link>
                <button 
                  onClick={handleLogout}
                  className="flex items-center justify-center space-x-2 w-full bg-white/5 hover:bg-[#ff0033]/10 text-gray-300 hover:text-[#ff0033] py-2.5 rounded-lg text-xs font-montserrat font-bold tracking-widest uppercase transition-colors border border-white/10 hover:border-[#ff0033]/20 cursor-pointer"
                >
                  <LogOut size={14} />
                  <span>Logout</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <aside className="w-64 bg-[#111111] text-white border-r border-[#262626] hidden md:flex flex-col p-6 h-screen sticky top-0">
        <h2 className="text-2xl font-bebas tracking-widest mb-8 text-[#E30613]">
          STAFF PANEL
        </h2>
        
        <nav className="flex-1 space-y-4 overflow-y-auto no-scrollbar pb-6">
          <Link href="/admin" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
            <LayoutDashboard size={20} className="mr-3" /> Dashboard
          </Link>
          <Link href="/admin/products" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
            <Package size={20} className="mr-3" /> Products
          </Link>
          <Link href="/admin/inventory" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
            <Archive size={20} className="mr-3" /> Inventory
          </Link>
          <Link href="/admin/categories" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
            <Tags size={20} className="mr-3" /> Categories
          </Link>
          <Link href="/admin/banners" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
            <Sparkles size={20} className="mr-3" /> Manage Banners
          </Link>
          <Link href="/admin/studio" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
            <Camera size={20} className="mr-3" /> Studio Management
          </Link>
          <Link href="/admin/orders" onClick={() => setUnreadOrders(0)} className="flex items-center justify-between text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
            <span className="flex items-center"><ShoppingBag size={20} className="mr-3" /> Orders</span>
            {unreadOrders > 0 && (
              <span className="bg-[#E30613] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                {unreadOrders}
              </span>
            )}
          </Link>
          <Link href="/admin/discounts" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
            <BadgePercent size={20} className="mr-3" /> Discounts
          </Link>
          <Link href="/admin/support" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
            <Headphones size={20} className="mr-3" /> Support
          </Link>
          <Link href="/admin/reviews" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
            <Star size={20} className="mr-3" /> Reviews
          </Link>
          {isAdmin && (
            <>
              <Link href="/admin/users" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                <Users size={20} className="mr-3" /> Staff Management
              </Link>
              <Link href="/admin/settings" className="flex items-center text-gray-300 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-all">
                <Settings size={20} className="mr-3" /> Settings
              </Link>
            </>
          )}
        </nav>

        {/* User section at bottom of Desktop Sidebar */}
        <div className="mt-auto pt-6 border-t border-[#262626] flex flex-col space-y-4">
          <Link 
            href="/admin/profile" 
            className="flex items-center space-x-3 p-2 rounded-lg hover:bg-white/5 transition-all group cursor-pointer"
            title="View Profile"
          >
            <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[#E30613] group-hover:border-[#E30613]/50 transition-colors">
              <User size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-poppins font-medium text-white truncate group-hover:text-[#E30613] transition-colors">{user.name}</p>
              <p className="text-[10px] font-montserrat uppercase tracking-widest text-zinc-400">{user.role}</p>
            </div>
          </Link>
          <button 
            onClick={handleLogout}
            className="flex items-center justify-center space-x-2 w-full bg-white/5 hover:bg-[#E30613] text-gray-200 hover:text-white py-2.5 rounded-lg text-xs font-montserrat font-bold tracking-widest uppercase transition-colors border border-white/10 cursor-pointer"
          >
            <LogOut size={14} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8">
        <AdminPushSubscriber />
        {newOrderAlert && (
          <div className="mb-6 bg-[#111111] text-white border border-[#E30613] rounded px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Bell size={18} className="text-[#E30613] flex-shrink-0" />
              <div className="text-xs">
                <span className="font-bold uppercase tracking-wider text-[#E30613] mr-2">
                  New Order Initiated
                </span>
                <span className="font-semibold">
                  #{String(newOrderAlert._id).slice(0, 10).toUpperCase()} — ₹{newOrderAlert.totalAmount} ({newOrderAlert.paymentMethod})
                </span>
                {newOrderAlert.utrNumber && (
                  <span className="ml-2 font-mono text-gray-300">UTR: {newOrderAlert.utrNumber}</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/admin/orders"
                onClick={() => { setNewOrderAlert(null); setUnreadOrders(0); }}
                className="bg-[#E30613] text-white px-3 py-1.5 rounded text-[11px] font-bold uppercase tracking-wider hover:bg-[#c20510] transition-colors"
              >
                Verify / Open Order
              </Link>
              <button
                onClick={() => setNewOrderAlert(null)}
                className="text-gray-400 hover:text-white p-1 cursor-pointer"
                aria-label="Dismiss alert"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
