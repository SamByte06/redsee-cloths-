"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Search, ShoppingBag, Heart, User, Menu, X, LogOut, Settings, Sun, Moon, Shirt, Crown, Layers, Gem, Flame } from "lucide-react";
import { useSelector, useDispatch } from "react-redux";
import { RootState } from "@/store/store";
import { logout } from "@/store/authSlice";
import api from "@/lib/axios";
import { useTheme } from "next-themes";
import { useRouter, usePathname } from "next/navigation";

const CATEGORIES = [
  { name: "Men", href: "/category/men", icon: Shirt },
  { name: "Women", href: "/category/women", icon: Crown },
  { name: "Accessories", href: "/category/accessories", icon: Gem },
  { name: "Oversized", href: "/category/oversized", icon: Layers },
  { name: "Hoodies", href: "/category/hoodies", icon: Layers },
  { name: "Cargo", href: "/category/cargo", icon: Layers },
  { name: "Lower", href: "/category/lower", icon: Flame },
  { name: "Shirts", href: "/category/shirts", icon: Shirt },
];

const Navbar = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();

  const dispatch = useDispatch();
  const { cartItems } = useSelector((state: RootState) => state.cart);
  const { user } = useSelector((state: RootState) => state.auth);
  const wishlistItems = useSelector((state: RootState) => state.wishlist.items) || [];
  const wishlistCount = wishlistItems.length;
  const cartCount = cartItems.reduce((acc: number, item: any) => acc + item.quantity, 0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogout = async () => {
    try { await api.post('/api/auth/logout'); } catch (err) { console.error('Logout error:', err); }
    dispatch(logout());
    setDropdownOpen(false);
  };

  const currentTheme = resolvedTheme || 'light';

  if (pathname?.startsWith('/admin')) return null;

  return (
    <>
      <nav
        className={`sticky w-full top-0 z-50 bg-white dark:bg-[#111111] border-b border-[#E5E5E5] dark:border-[#262626] py-3 transition-colors ${pathname === '/' ? 'hidden' : ''}`}
      >
        <div className="max-w-7xl mx-auto px-4 md:px-6 flex items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex-shrink-0">
            {mounted ? (
              <img src={currentTheme === 'dark' ? '/logo-dark.png' : '/logo-light.png'} alt="REDSEE STORE" className="h-8 md:h-9 cursor-pointer object-contain" />
            ) : (
              <div className="h-9 w-28 bg-transparent" />
            )}
          </Link>

          {/* Search Bar */}
          <div
            onClick={() => router.push('/search')}
            className="flex-1 max-w-xl mx-auto bg-[#F5F5F5] dark:bg-[#1A1A1A] border border-[#E5E5E5] dark:border-[#262626] rounded px-4 py-2 flex items-center cursor-pointer hover:border-[#111111] dark:hover:border-white/30 transition-colors"
          >
            <Search size={15} className="text-[#777777] mr-3 flex-shrink-0" />
            <span className="text-xs md:text-sm text-[#777777] truncate">Search products...</span>
          </div>

          {/* Right Icons */}
          <div className="flex items-center gap-2 md:gap-3 flex-shrink-0">
            {mounted && (
              <button
                onClick={() => setTheme(currentTheme === 'dark' ? 'light' : 'dark')}
                className="hidden md:flex p-2 text-[#111111] dark:text-white hover:text-[#E30613] transition-colors cursor-pointer"
                aria-label="Toggle Theme"
              >
                {currentTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            )}

            <Link href="/wishlist" className="hidden md:flex p-2 text-[#111111] dark:text-white hover:text-[#E30613] transition-colors relative" aria-label="Wishlist">
              <Heart size={18} />
              {wishlistCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-[#E30613] text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                  {wishlistCount > 9 ? '9+' : wishlistCount}
                </span>
              )}
            </Link>

            <Link href="/cart" className="hidden md:flex p-2 text-[#111111] dark:text-white hover:text-[#E30613] transition-colors relative" aria-label="Cart">
              <ShoppingBag size={18} />
              {cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-[#E30613] text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                  {cartCount > 9 ? '9+' : cartCount}
                </span>
              )}
            </Link>

            {/* Account */}
            <div className="relative hidden md:block">
              {user ? (
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="text-[#111111] dark:text-white hover:text-[#E30613] transition-colors p-2 flex items-center gap-1.5 cursor-pointer"
                >
                  <User size={18} />
                  <span className="text-xs font-semibold hidden lg:block">{user.name?.split(' ')[0]}</span>
                </button>
              ) : (
                <Link href="/auth" className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider border border-[#E5E5E5] dark:border-[#262626] rounded hover:border-[#111111] dark:hover:border-white transition-colors">
                  <User size={15} />
                  <span>Login</span>
                </Link>
              )}

              {dropdownOpen && user && (
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#161616] border border-[#E5E5E5] dark:border-[#262626] rounded shadow-lg py-1 z-50">
                  <div className="px-4 py-2.5 border-b border-[#E5E5E5] dark:border-[#262626]">
                    <p className="text-sm text-[#111111] dark:text-white font-semibold">{user.name}</p>
                    <p className="text-[10px] text-[#777777] uppercase tracking-wider">{user.role}</p>
                  </div>
                  <Link href="/profile" onClick={() => setDropdownOpen(false)}>
                    <span className="flex items-center px-4 py-2.5 text-xs text-[#111111] dark:text-gray-300 hover:bg-[#F5F5F5] dark:hover:bg-[#1A1A1A] cursor-pointer transition-colors">
                      <User size={14} className="mr-2" /> My Profile
                    </span>
                  </Link>
                  {(user.role === 'admin' || user.role === 'coadmin') && (
                    <Link href="/admin" onClick={() => setDropdownOpen(false)}>
                      <span className="flex items-center px-4 py-2.5 text-xs text-[#111111] dark:text-gray-300 hover:bg-[#F5F5F5] dark:hover:bg-[#1A1A1A] cursor-pointer transition-colors">
                        <Settings size={14} className="mr-2" /> {user.role === 'admin' ? 'Admin Panel' : 'Staff Panel'}
                      </span>
                    </Link>
                  )}
                  <button onClick={handleLogout} className="flex items-center w-full text-left px-4 py-2.5 text-xs text-[#E30613] hover:bg-[#F5F5F5] dark:hover:bg-[#1A1A1A] cursor-pointer transition-colors border-t border-[#E5E5E5] dark:border-[#262626]">
                    <LogOut size={14} className="mr-2" /> Logout
                  </button>
                </div>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="md:hidden text-[#111111] dark:text-white p-2" aria-label="Menu">
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile menu overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] flex">
          <div className="w-[280px] bg-white dark:bg-[#111111] h-full border-r border-[#E5E5E5] dark:border-[#262626] flex flex-col p-6 overflow-y-auto text-[#111111] dark:text-white">
            <div className="flex items-center justify-between mb-8">
              <Link href="/" onClick={() => setMobileMenuOpen(false)}>
                {mounted && <img src={currentTheme === 'dark' ? '/logo-dark.png' : '/logo-light.png'} alt="REDSEE STORE" className="h-8 object-contain" />}
              </Link>
              <button onClick={() => setMobileMenuOpen(false)} className="text-[#777777] hover:text-[#111111] dark:hover:text-white">
                <X size={20} />
              </button>
            </div>

            {user ? (
              <div className="mb-6 pb-4 border-b border-[#E5E5E5] dark:border-[#262626]">
                <p className="font-semibold text-sm">{user.name}</p>
                <p className="text-[10px] text-[#777777] uppercase tracking-wider mt-0.5">{user.role}</p>
              </div>
            ) : (
              <Link href="/auth" onClick={() => setMobileMenuOpen(false)} className="mb-6 pb-4 border-b border-[#E5E5E5] dark:border-[#262626] block">
                <button className="w-full bg-[#E30613] text-white py-2.5 text-xs font-bold uppercase tracking-wider rounded">Login / Register</button>
              </Link>
            )}

            <p className="text-[10px] text-[#777777] uppercase tracking-widest mb-3 font-semibold">Shop by Category</p>
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link key={cat.name} href={cat.href} onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 py-3 border-b border-[#E5E5E5] dark:border-[#262626] text-sm hover:text-[#E30613] transition-colors">
                  <Icon size={15} className="text-[#777777]" />
                  <span>{cat.name}</span>
                </Link>
              );
            })}

            <div className="mt-6 space-y-3">
              <Link href="/wishlist" onClick={() => setMobileMenuOpen(false)} className="block text-sm text-[#777777] hover:text-[#111111] dark:hover:text-white">Wishlist</Link>
              {user && (
                <>
                  <Link href="/profile" onClick={() => setMobileMenuOpen(false)} className="block text-sm text-[#777777] hover:text-[#111111] dark:hover:text-white">My Profile</Link>
                  {(user.role === 'admin' || user.role === 'coadmin') && (
                    <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className="block text-sm text-[#777777] hover:text-[#111111] dark:hover:text-white">
                      {user.role === 'admin' ? 'Admin Panel' : 'Staff Panel'}
                    </Link>
                  )}
                </>
              )}
            </div>

            <div className="mt-auto pt-6 border-t border-[#E5E5E5] dark:border-[#262626] space-y-3">
              {mounted && (
                <button onClick={() => setTheme(currentTheme === 'dark' ? 'light' : 'dark')} className="flex items-center gap-2 text-sm text-[#777777] hover:text-[#111111] dark:hover:text-white">
                  {currentTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                  {currentTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                </button>
              )}
              {user && (
                <button onClick={() => { handleLogout(); setMobileMenuOpen(false); }} className="flex items-center gap-2 text-sm text-[#E30613]">
                  <LogOut size={16} /> Logout
                </button>
              )}
            </div>
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}
    </>
  );
};

export default Navbar;
