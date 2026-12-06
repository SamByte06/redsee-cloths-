"use client";
import Link from "next/link";
import { Globe, Mail, Phone, ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const Footer = () => {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  if (pathname?.startsWith('/admin')) return null;

  return (
    <footer className="bg-[#111111] text-white border-t border-[#262626] pt-12 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8 mt-12">
      <div className="max-w-7xl mx-auto px-4 md:px-6">
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 mb-10 items-start">
          {/* Brand */}
          <div className="md:col-span-4 lg:col-span-3">
            <Link href="/" className="inline-block mb-3">
              {mounted ? (
                <img
                  src="/logo-dark.png"
                  alt="REDSEE STORE"
                  className="h-10 w-auto object-contain"
                />
              ) : (
                <div className="w-28 h-10 bg-transparent" />
              )}
            </Link>
            <p className="text-[#999999] text-xs leading-relaxed mb-4 max-w-[260px]">
              Contemporary streetwear built with clean silhouettes and everyday durability.
            </p>
            <div className="flex items-center gap-2.5 text-[#999999]">
              <a
                href="mailto:sudhanshupatel517@gmail.com"
                aria-label="Email support"
                className="w-8 h-8 rounded border border-[#262626] flex items-center justify-center hover:text-white hover:border-[#E30613] transition-colors"
              >
                <Mail size={14} />
              </a>
              <a
                href="tel:+918889715939"
                aria-label="Call support"
                className="w-8 h-8 rounded border border-[#262626] flex items-center justify-center hover:text-white hover:border-[#E30613] transition-colors"
              >
                <Phone size={14} />
              </a>
              <Link
                href="/shop"
                aria-label="Browse store"
                className="w-8 h-8 rounded border border-[#262626] flex items-center justify-center hover:text-white hover:border-[#E30613] transition-colors"
              >
                <Globe size={14} />
              </Link>
            </div>
          </div>

          {/* 3 Link Columns aligned in one level */}
          <div className="md:col-span-8 lg:col-span-9 grid grid-cols-3 gap-6 sm:gap-10">
            {/* Quick Links */}
            <div>
              <h3 className="font-oswald text-sm font-bold uppercase tracking-wider mb-4 text-white">Quick Links</h3>
              <ul className="space-y-2.5">
                {[
                  { label: "Home", href: "/" },
                  { label: "Shop", href: "/shop" },
                  { label: "About Us", href: "/about" },
                  { label: "Contact", href: "/contact" },
                ].map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-[#999999] hover:text-white transition-colors text-xs">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Categories */}
            <div>
              <h3 className="font-oswald text-sm font-bold uppercase tracking-wider mb-4 text-white">Categories</h3>
              <ul className="space-y-2.5">
                {[
                  { label: "Men", href: "/category/men" },
                  { label: "Women", href: "/category/women" },
                  { label: "Accessories", href: "/category/accessories" },
                  { label: "Hoodies", href: "/category/hoodies" },
                ].map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-[#999999] hover:text-white transition-colors text-xs">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Support */}
            <div>
              <h3 className="font-oswald text-sm font-bold uppercase tracking-wider mb-4 text-white">Support</h3>
              <ul className="space-y-2.5">
                {[
                  { label: "FAQs", href: "/faq" },
                  { label: "Shipping Info", href: "/shipping" },
                  { label: "Returns & Refunds", href: "/returns" },
                  { label: "Size Guide", href: "/size-guide" },
                ].map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-[#999999] hover:text-white transition-colors text-xs">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom bar — single aligned level */}
        <div className="border-t border-[#262626] pt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-[#777777] text-[11px]">
            © 2026 REDSEE STORE. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <Link
              href="/privacy"
              className="text-[#999999] hover:text-white text-[11px] transition-colors whitespace-nowrap"
            >
              Privacy Policy
            </Link>
            <span className="text-[#333333] text-[10px]">·</span>
            <Link
              href="/terms"
              className="text-[#999999] hover:text-white text-[11px] transition-colors whitespace-nowrap"
            >
              Terms of Service
            </Link>
            <button
              onClick={scrollToTop}
              aria-label="Scroll to top"
              className="w-7 h-7 rounded border border-[#262626] flex items-center justify-center text-[#999999] hover:text-white hover:border-[#E30613] transition-colors ml-1 cursor-pointer"
            >
              <ArrowUp size={12} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
