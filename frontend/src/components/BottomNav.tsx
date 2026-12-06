'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, LayoutGrid, ShoppingBag, Sun, Moon, ClipboardList } from 'lucide-react';
import { useSelector } from 'react-redux';
import { RootState } from '@/store/store';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

export default function BottomNav() {
  const pathname = usePathname();
  const cartItems = useSelector((state: RootState) => state.cart.cartItems) || [];
  const cartItemCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = resolvedTheme || 'light';

  if (pathname?.startsWith('/admin') || pathname?.startsWith('/auth') || pathname?.startsWith('/checkout')) {
    return null;
  }

  const navItems = [
    { name: 'Home', path: '/', icon: Home },
    { name: 'Category', path: '/categories', icon: LayoutGrid },
    { name: 'Orders', path: '/profile/orders', icon: ClipboardList },
    {
      name: 'Theme',
      isAction: true,
      onClick: () => setTheme(currentTheme === 'dark' ? 'light' : 'dark'),
      icon: currentTheme === 'dark' ? Sun : Moon,
    },
    { name: 'Cart', path: '/cart', icon: ShoppingBag, badge: cartItemCount },
  ];

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-[#111111] border-t border-[#E5E5E5] dark:border-[#262626] text-[#111111] dark:text-white pb-[env(safe-area-inset-bottom)]">
      <nav className="flex justify-around items-center px-1 py-2" aria-label="Mobile Navigation">
        {navItems.map((item) => {
          const isActive = !item.isAction && item.path && (pathname === item.path || (item.path !== '/' && pathname?.startsWith(item.path)));
          const Icon = item.icon;

          const content = (
            <>
              <div className="relative">
                <Icon
                  size={20}
                  className={`transition-colors ${isActive ? 'text-[#E30613]' : 'text-[#777777]'}`}
                />
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -top-1.5 -right-2 bg-[#E30613] text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                ) : null}
              </div>
              <span className={`text-[10px] mt-1 font-medium ${isActive ? 'text-[#111111] dark:text-white font-semibold' : 'text-[#777777]'}`}>
                {item.name}
              </span>
            </>
          );

          if (item.isAction) {
            if (!mounted) return <div key={item.name} className="flex-1 min-w-0 h-11" />;
            return (
              <button
                key={item.name}
                onClick={item.onClick}
                className="flex flex-col items-center justify-center flex-1 min-w-0 h-11 cursor-pointer"
              >
                {content}
              </button>
            );
          }

          return (
            <Link key={item.name} href={item.path || ''} className="flex flex-col items-center justify-center flex-1 min-w-0 h-11">
              {content}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
