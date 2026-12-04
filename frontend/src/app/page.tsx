"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/store/store";
import { fetchHomeData, setHasLoadedOnce } from "@/store/homeSlice";
import { addToCart } from "@/store/cartSlice";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight, ChevronLeft, ArrowRight, RefreshCw,
  ShoppingBag, Search, MapPin, ShieldCheck, Truck, Headphones, Heart, User, Sun, Moon, Mail, Check
} from "lucide-react";
import { useTheme } from "next-themes";
import ProductCard from "@/components/ProductCard";
import api from "@/lib/axios";
import LoadingScreen from "@/components/LoadingScreen";
import RecentlyViewedShelf from "@/components/RecentlyViewedShelf";
import { optimizeImageUrl } from "@/lib/image";

const STYLE_CATEGORIES = [
  { name: "Oversized", slug: "oversized", img: "/overts.png" },
  { name: "Hoodies", slug: "hoodies", img: "/hoodie.png" },
  { name: "Cargo", slug: "cargo", img: "/cargo.png" },
  { name: "Lower", slug: "lower", img: "/lower.png" },
  { name: "Shirts", slug: "shirts", img: "/shirt.png" },
  { name: "Jackets", slug: "jacket", img: "/jacket.png" },
];

export default function Home() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();

  const {
    banners,
    justDropped,
    trendingNow,
    bestSellers,
    lookbook,
    categories,
    hasLoadedOnce,
    loading
  } = useSelector((state: RootState) => state.home);

  const { cartItems } = useSelector((state: RootState) => state.cart);
  const { user } = useSelector((state: RootState) => state.auth);
  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const wishlistItems = useSelector((state: RootState) => state.wishlist.items) || [];
  const wishlistCount = wishlistItems.length;

  const { resolvedTheme, setTheme } = useTheme();
  const [themeMounted, setThemeMounted] = useState(false);

  useEffect(() => {
    setThemeMounted(true);
  }, []);

  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (hasLoadedOnce) {
      setLoaded(true);
    }
  }, [hasLoadedOnce]);

  const currentTheme = resolvedTheme || 'light';

  const [currentBanner, setCurrentBanner] = useState(0);
  const [loadingTimedOut, setLoadingTimedOut] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [shrunk, setShrunk] = useState(false);
  const [bestSellerPage, setBestSellerPage] = useState(0);

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState<"idle" | "error" | "subscribed">("idle");
  const [newsletterMsg, setNewsletterMsg] = useState("");

  // Shop the look feedback
  const [lookAdded, setLookAdded] = useState(false);

  // Mobile slider ref
  const sliderRef = useRef<HTMLDivElement>(null);

  // Dynamic filter states
  const [activeGenderTab, setActiveGenderTab] = useState<"men" | "women" | "accessories">("men");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [filteredProducts, setFilteredProducts] = useState<any[]>([]);
  const [loadingFiltered, setLoadingFiltered] = useState(false);

  const handleGenderTabChange = useCallback((tab: "men" | "women" | "accessories") => {
    setActiveGenderTab(tab);
    setBestSellerPage(0);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('section', tab);
      window.history.replaceState(null, '', url.pathname + url.search);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const section = params.get('section');
      if (section && ['men', 'women', 'accessories'].includes(section.toLowerCase())) {
        setActiveGenderTab(section.toLowerCase() as any);
      }
    }
  }, []);

  useEffect(() => {
    setCurrentBanner(0);
  }, [activeGenderTab]);

  // Geolocation & Delivery States
  const [deliveryLocation, setDeliveryLocation] = useState("Mumbai 400001");
  const [pincodeInput, setPincodeInput] = useState("");
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [detectingLocation, setDetectingLocation] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedLoc = localStorage.getItem("redsee_delivery_location");
      if (savedLoc) {
        setDeliveryLocation(savedLoc);
      }
    }
  }, []);

  const loadData = useCallback(() => {
    setFetchError(false);
    setLoadingTimedOut(false);
    const sectionParam = activeGenderTab.charAt(0).toUpperCase() + activeGenderTab.slice(1);
    dispatch(fetchHomeData(sectionParam))
      .unwrap()
      .catch(() => setFetchError(true));
  }, [dispatch, activeGenderTab]);

  useEffect(() => {
    loadData();
  }, [loadData, retryCount]);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setShrunk((prev) => (prev ? currentScrollY > 40 : currentScrollY > 140));
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (activeCategory === "all") {
      setFilteredProducts([]);
      return;
    }

    const fetchFilteredProducts = async () => {
      try {
        setLoadingFiltered(true);
        let queryCategory = activeCategory;
        if (categories && categories.length > 0) {
          const matchedDbCat = categories.find((c: any) => c.slug === activeCategory);
          if (matchedDbCat) queryCategory = matchedDbCat.name;
        } else {
          const matchedFallbackCat = STYLE_CATEGORIES.find((c: any) => c.slug === activeCategory);
          if (matchedFallbackCat) queryCategory = matchedFallbackCat.name;
        }

        const params = [
          `category=${encodeURIComponent(queryCategory)}`,
          `section=${encodeURIComponent(activeGenderTab)}`
        ];
        const { data } = await api.get(`/api/products?${params.join("&")}`);
        setFilteredProducts(data);
      } catch (err) {
        console.error("Failed to fetch filtered products:", err);
      } finally {
        setLoadingFiltered(false);
      }
    };

    const debounceFetch = setTimeout(fetchFilteredProducts, 150);
    return () => clearTimeout(debounceFetch);
  }, [activeCategory, activeGenderTab, categories]);

  const handleAutoDetectLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }
    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`
          );
          const data = await response.json();
          if (data && data.address) {
            const pincode = data.address.postcode || "";
            const cityRaw = data.address.city || data.address.town || data.address.state_district || data.address.village || data.address.county || "";
            const city = cityRaw
              .replace(/\s+district/gi, '')
              .replace(/\s+tahsil/gi, '')
              .replace(/\s+tehsil/gi, '')
              .replace(/\s+taluk[a]?/gi, '')
              .trim();

            const finalLoc = pincode
              ? `${city ? city + " " : ""}${pincode}`
              : (city || data.display_name?.split(',')[0] || "Detected Location");
            setDeliveryLocation(finalLoc);
            localStorage.setItem("redsee_delivery_location", finalLoc);
          } else {
            const fallbackLoc = "Mumbai 400001";
            setDeliveryLocation(fallbackLoc);
            localStorage.setItem("redsee_delivery_location", fallbackLoc);
          }
          setShowLocationModal(false);
        } catch (e) {
          console.error("Error reverse geocoding location:", e);
          setShowLocationModal(false);
        } finally {
          setDetectingLocation(false);
        }
      },
      () => {
        setDetectingLocation(false);
        setShowLocationModal(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleManualPincodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pincodeInput.trim().length >= 4) {
      const manualLoc = `Pincode: ${pincodeInput.trim()}`;
      setDeliveryLocation(manualLoc);
      localStorage.setItem("redsee_delivery_location", manualLoc);
      setShowLocationModal(false);
      setPincodeInput("");
    }
  };

  useEffect(() => {
    if (!loading) {
      setLoadingTimedOut(false);
      return;
    }
    const timeout = setTimeout(() => setLoadingTimedOut(true), 8000);
    return () => clearTimeout(timeout);
  }, [loading]);

  const showLoading = loading && !loadingTimedOut && !fetchError;

  const filteredBanners = banners.filter((b: any) => {
    const title = (b.title || "").toLowerCase();
    const desc = (b.description || "").toLowerCase();
    if (activeGenderTab === "men") {
      return !title.includes("women") && !desc.includes("women");
    }
    return !title.includes("men") && !desc.includes("men") || title.includes("women") || desc.includes("women");
  });

  const displayCategoriesFiltered = categories && categories.length > 0
    ? categories.filter((c: any) => !c.parentCategory && c.section?.toLowerCase() === activeGenderTab.toLowerCase())
    : [];

  const displayCategories = displayCategoriesFiltered.length > 0
    ? displayCategoriesFiltered.map((c: any) => ({
        name: c.name,
        slug: c.slug,
        img: c.imageUrl || '/overts.png'
      }))
    : STYLE_CATEGORIES;

  const defaultSlides = [
    {
      title: activeGenderTab === "men" ? "MEN'S URBAN EXCLUSIVES" : activeGenderTab === "women" ? "WOMEN'S CROWN DROPS" : "ACCESSORIES DROPS",
      description: "Stay ahead. Wear Redsee.",
      imageUrl: activeGenderTab === "men"
        ? "https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&q=80&w=1000"
        : activeGenderTab === "women"
          ? "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&q=80&w=1000"
          : "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=1000",
      linkUrl: activeGenderTab === "men" ? "/category/men" : activeGenderTab === "women" ? "/category/women" : "/category/accessories"
    },
    {
      title: "BUY 1 HOODIE GET 1 TEE FREE",
      description: "More Style. More Value.",
      imageUrl: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=1000",
      linkUrl: "/shop"
    }
  ];

  const slides = filteredBanners.length > 0 ? filteredBanners : defaultSlides;
  const desktopBanners = slides.slice(0, 2);

  const sectionHref = activeGenderTab === "men" ? "/category/men" : activeGenderTab === "women" ? "/category/women" : "/category/accessories";

  // Products for New Drops & Best Sellers (4 per row on desktop)
  const newDropsList = (justDropped || []).slice(0, 4);
  const allBestSellers = bestSellers || [];
  const bestSellerPageCount = Math.max(1, Math.ceil(allBestSellers.length / 4));
  const safeBestPage = bestSellerPage % bestSellerPageCount;
  const visibleBestSellers = allBestSellers.slice(safeBestPage * 4, safeBestPage * 4 + 4);

  // Shop The Look products (3 items from trending/bestSellers/justDropped)
  const lookPool = [...(trendingNow || []), ...(bestSellers || []), ...(justDropped || [])];
  const uniqueLookProducts = lookPool.filter(
    (item, idx, arr) => item?._id && arr.findIndex((p) => p?._id === item._id) === idx
  ).slice(0, 3);

  const lookbookHeroImg =
    (lookbook && lookbook[0]?.imageUrl) ||
    "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=900&q=80";

  const studiosImg =
    (lookbook && lookbook[1]?.imageUrl) ||
    "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=900&q=80";

  const handleShopThisLook = () => {
    if (uniqueLookProducts.length === 0) {
      router.push("/shop");
      return;
    }
    uniqueLookProducts.forEach((product: any) => {
      const img = typeof product.images?.[0] === 'string' ? product.images[0] : (product.images?.[0]?.url || '');
      dispatch(addToCart({
        product: product._id,
        title: product.name,
        image: img,
        price: product.pricing?.finalPrice || 0,
        quantity: 1,
        size: product.variants?.[0]?.size || "M",
        color: product.variants?.[0]?.color || "Black",
      }));
    });
    setLookAdded(true);
    setTimeout(() => {
      setLookAdded(false);
      router.push("/cart");
    }, 600);
  };

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setNewsletterStatus("error");
      setNewsletterMsg("Please enter a valid email address.");
      return;
    }
    setNewsletterStatus("subscribed");
    setNewsletterMsg("Subscribed to drop alerts.");
    setNewsletterEmail("");
  };

  const scrollToBanner = (idx: number) => {
    if (!sliderRef.current) return;
    const child = sliderRef.current.children[idx] as HTMLElement | undefined;
    if (child) {
      sliderRef.current.scrollTo({ left: child.offsetLeft, behavior: 'smooth' });
      setCurrentBanner(idx);
    }
  };

  const handleSliderScroll = () => {
    if (!sliderRef.current) return;
    const container = sliderRef.current;
    const center = container.scrollLeft + container.clientWidth / 2;
    let closest = 0;
    let minDiff = Infinity;
    for (let i = 0; i < container.children.length; i++) {
      const child = container.children[i] as HTMLElement;
      const diff = Math.abs(center - (child.offsetLeft + child.clientWidth / 2));
      if (diff < minDiff) {
        minDiff = diff;
        closest = i;
      }
    }
    if (closest !== currentBanner) setCurrentBanner(closest);
  };

  return (
    <div className="bg-white dark:bg-[#111111] text-[#111111] dark:text-white min-h-screen overflow-x-hidden transition-colors">
      {!hasLoadedOnce && (
        <LoadingScreen
          onComplete={() => {
            setLoaded(true);
            dispatch(setHasLoadedOnce());
          }}
        />
      )}

      <div
        style={{
          opacity: loaded ? 1 : 0,
          transition: "opacity 0.2s ease",
          pointerEvents: loaded ? "auto" : "none"
        }}
      >
        {/* ============ 1. STICKY HEADER ============ */}
        <header className={`sticky top-0 z-40 bg-white dark:bg-[#111111] border-b border-[#E5E5E5] dark:border-[#262626] transition-all duration-200 ${shrunk ? "py-2.5" : "py-3.5"}`}>
          <div className="max-w-7xl mx-auto px-4 md:px-6 flex items-center justify-between gap-4">
            {/* Logo */}
            <Link href="/" className="flex-shrink-0">
              {themeMounted ? (
                <img
                  src={currentTheme === 'dark' ? '/logo-dark.png' : '/logo-light.png'}
                  alt="REDSEE STORE"
                  className={`transition-all duration-200 object-contain ${shrunk ? "h-7" : "h-8 md:h-9"}`}
                />
              ) : (
                <div className="h-9 w-28" />
              )}
            </Link>

            {/* Search Bar */}
            <div
              onClick={() => router.push('/search')}
              className="flex-grow max-w-xl bg-[#F5F5F5] dark:bg-[#1A1A1A] border border-[#E5E5E5] dark:border-[#262626] rounded px-4 py-2 flex items-center cursor-pointer hover:border-[#111111] dark:hover:border-white/30 transition-colors"
            >
              <Search size={15} className="text-[#777777] mr-3 flex-shrink-0" />
              <span className="text-xs md:text-sm text-[#777777] truncate select-none">Search products...</span>
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-1.5 md:gap-3 flex-shrink-0">
              {themeMounted && (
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

              <Link
                href={user ? "/profile" : "/auth"}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#111111] dark:text-white hover:text-[#E30613] transition-colors"
                aria-label="Account"
              >
                <User size={18} />
                <span className="hidden sm:inline">{user ? user.name?.split(' ')[0] : 'Login'}</span>
              </Link>
            </div>
          </div>

          {/* ============ 2. MEN / WOMEN / ACCESSORIES NAV ============ */}
          <div className={`transition-all duration-200 overflow-hidden ${shrunk ? "max-h-0 opacity-0 pointer-events-none" : "max-h-14 opacity-100 mt-3 border-t border-[#E5E5E5] dark:border-[#262626]"}`}>
            <div className="flex justify-center items-center gap-2 px-4 pt-2.5">
              {(["men", "women", "accessories"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    handleGenderTabChange(tab);
                    setActiveCategory('all');
                  }}
                  className={`px-5 py-1.5 text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer ${
                    activeGenderTab === tab
                      ? 'bg-[#E30613] text-white'
                      : 'text-[#111111] dark:text-gray-300 hover:bg-[#F5F5F5] dark:hover:bg-[#1A1A1A]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Filtered Category View */}
        {activeCategory !== "all" ? (
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-8 animate-fadeIn">
            <div className="flex justify-between items-end mb-8 border-b border-[#E5E5E5] dark:border-[#262626] pb-4">
              <div>
                <span className="text-[11px] uppercase font-bold tracking-wider text-[#E30613] block mb-1">Filtered Collection</span>
                <h2 className="font-oswald text-3xl font-bold uppercase text-[#111111] dark:text-white">
                  {activeCategory} — {activeGenderTab}
                </h2>
              </div>
              <button
                onClick={() => setActiveCategory("all")}
                className="text-xs font-semibold uppercase tracking-wider text-[#777777] hover:text-[#E30613] underline cursor-pointer"
              >
                Clear Filter
              </button>
            </div>

            {loadingFiltered ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i}>
                    <div className="aspect-[3/4] skeleton rounded mb-3" />
                    <div className="h-4 skeleton w-3/4 mb-2" />
                    <div className="h-4 skeleton w-1/3" />
                  </div>
                ))}
              </div>
            ) : filteredProducts.length > 0 ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product._id}
                    id={product._id}
                    name={product.name}
                    price={product.pricing?.finalPrice || 0}
                    image={typeof product.images?.[0] === 'string' ? product.images[0] : (product.images?.[0]?.url || '')}
                    hoverImage={typeof product.images?.[1] === 'string' ? product.images[1] : (product.images?.[1]?.url || (typeof product.images?.[0] === 'string' ? product.images[0] : (product.images?.[0]?.url || '')))}
                    category={product.category}
                    discount={product.pricing?.discountPercentage || 0}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-16 bg-[#F5F5F5] dark:bg-[#1A1A1A] border border-[#E5E5E5] dark:border-[#262626] rounded">
                <p className="text-[#777777] text-sm mb-4">No products found in this category.</p>
                <button
                  onClick={() => setActiveCategory("all")}
                  className="bg-[#E30613] text-white text-xs px-5 py-2.5 font-bold uppercase tracking-wider rounded cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </div>
        ) : (
          <div>
            {/* ============ 3. HORIZONTAL CATEGORY NAVIGATION ============ */}
            <div className="bg-white dark:bg-[#111111] border-b border-[#E5E5E5] dark:border-[#262626] py-5">
              <div className="max-w-7xl mx-auto flex overflow-x-auto no-scrollbar px-4 md:px-6 gap-5 md:gap-10 md:justify-center">
                {displayCategories.map((cat) => (
                  <button
                    key={cat.slug}
                    onClick={() => {
                      if (cat.slug === "men" || cat.slug === "women" || cat.slug === "accessories") {
                        handleGenderTabChange(cat.slug as any);
                      } else {
                        router.push(`/category/${cat.slug}`);
                      }
                    }}
                    className="flex flex-col items-center gap-2 min-w-[68px] group cursor-pointer"
                  >
                    <div className="w-14 h-14 md:w-16 md:h-16 rounded-full overflow-hidden border border-[#E5E5E5] dark:border-[#262626] group-hover:border-[#E30613] transition-colors bg-[#F5F5F5] dark:bg-[#1A1A1A]">
                      <img src={optimizeImageUrl(cat.img, 160)} alt={cat.name} className="w-full h-full object-cover" />
                    </div>
                    <span className="font-oswald text-xs font-semibold text-[#111111] dark:text-gray-200 group-hover:text-[#E30613] transition-colors whitespace-nowrap uppercase tracking-wide">
                      {cat.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* ============ 4. DELIVERY LOCATION BAR ============ */}
            <div className="bg-[#F5F5F5] dark:bg-[#161616] border-b border-[#E5E5E5] dark:border-[#262626] py-2.5 px-4 md:px-6">
              <div className="max-w-7xl mx-auto flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 truncate text-[#777777] dark:text-gray-400">
                  <MapPin size={14} className="text-[#E30613] flex-shrink-0" />
                  <span className="truncate">
                    Deliver to <strong className="text-[#111111] dark:text-white font-semibold">{deliveryLocation}</strong>
                  </span>
                </div>
                <button
                  onClick={() => setShowLocationModal(true)}
                  className="text-[#E30613] font-bold uppercase tracking-wider text-[11px] hover:underline ml-3 cursor-pointer flex-shrink-0"
                >
                  Change Location
                </button>
              </div>
            </div>

            {/* ============ 5. PROMOTIONAL HERO BANNERS ============ */}
            <section className="max-w-7xl mx-auto px-4 md:px-6 pt-5 pb-8">
              {showLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="h-[240px] md:h-[300px] skeleton rounded" />
                  <div className="hidden md:block h-[300px] skeleton rounded" />
                </div>
              ) : (
                <>
                  {/* Desktop: 2-Up Promotional Grid */}
                  <div className="hidden md:grid md:grid-cols-2 gap-4">
                    {desktopBanners.map((item: any, idx: number) => {
                      const imgSrc = item.imageUrl || item.img || '';
                      const title = item.title || '';
                      const desc = item.description || item.sub || '';
                      const link = item._id ? `/offers/${item._id}` : (item.linkUrl || '/shop');

                      return (
                        <div
                          key={idx}
                          onClick={() => router.push(link)}
                          className="relative h-[300px] lg:h-[320px] rounded overflow-hidden bg-[#111111] border border-[#E5E5E5] dark:border-[#262626] cursor-pointer group"
                        >
                          <img
                            src={optimizeImageUrl(imgSrc, 1200)}
                            alt={title}
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
                          <div className="relative z-10 h-full flex flex-col justify-center p-8 max-w-md">
                            <span className="bg-[#E30613] text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-sm w-max mb-3">
                              Exclusive Drop
                            </span>
                            <h2 className="font-oswald text-3xl lg:text-4xl font-bold text-white uppercase leading-tight mb-2">
                              {title}
                            </h2>
                            <p className="text-gray-200 text-xs lg:text-sm mb-5 line-clamp-2">
                              {desc}
                            </p>
                            <button
                              onClick={(e) => { e.stopPropagation(); router.push(link); }}
                              className="bg-[#E30613] hover:bg-[#c20510] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider rounded-sm w-max flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <span>Shop Now</span>
                              <ArrowRight size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Mobile: Full-Width Horizontal Slider */}
                  <div className="md:hidden">
                    <div
                      ref={sliderRef}
                      onScroll={handleSliderScroll}
                      className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar"
                    >
                      {slides.map((item: any, idx: number) => {
                        const imgSrc = item.imageUrl || item.img || '';
                        const title = item.title || '';
                        const desc = item.description || item.sub || '';
                        const link = item._id ? `/offers/${item._id}` : (item.linkUrl || '/shop');

                        return (
                          <div
                            key={idx}
                            onClick={() => router.push(link)}
                            className="w-full flex-shrink-0 snap-center h-[210px] rounded overflow-hidden relative bg-[#111111]"
                          >
                            <img
                              src={optimizeImageUrl(imgSrc, 900)}
                              alt={title}
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent" />
                            <div className="relative z-10 h-full flex flex-col justify-end p-5">
                              <span className="bg-[#E30613] text-white text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm w-max mb-2">
                                Exclusive Drop
                              </span>
                              <h2 className="font-oswald text-2xl font-bold text-white uppercase leading-none mb-1">
                                {title}
                              </h2>
                              <p className="text-gray-200 text-xs line-clamp-1 mb-3">{desc}</p>
                              <span className="bg-[#E30613] text-white px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-sm w-max inline-flex items-center gap-1.5">
                                Shop Now <ArrowRight size={12} />
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {slides.length > 1 && (
                      <div className="flex justify-center gap-1.5 mt-3">
                        {slides.map((_: any, idx: number) => (
                          <button
                            key={idx}
                            onClick={() => scrollToBanner(idx)}
                            className={`h-1.5 rounded-full transition-all ${
                              idx === currentBanner ? 'w-5 bg-[#E30613]' : 'w-1.5 bg-[#E5E5E5] dark:bg-[#333333]'
                            }`}
                            aria-label={`Slide ${idx + 1}`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>

            {/* ============ 6. NEW DROPS ============ */}
            {(showLoading || newDropsList.length > 0) && (
              <section className="max-w-7xl mx-auto px-4 md:px-6 py-8 border-t border-[#E5E5E5] dark:border-[#262626]">
                <div className="flex items-end justify-between mb-6">
                  <div>
                    <h2 className="font-oswald text-2xl md:text-3xl font-bold uppercase text-[#111111] dark:text-white leading-none">
                      New Drops
                    </h2>
                    <p className="text-xs text-[#777777] mt-1">Just Landed</p>
                  </div>
                  <Link
                    href={sectionHref}
                    className="text-xs font-bold text-[#E30613] uppercase tracking-wider flex items-center gap-1 hover:underline"
                  >
                    <span>View All</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>

                {showLoading ? (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i}>
                        <div className="aspect-[3/4] skeleton rounded mb-3" />
                        <div className="h-4 skeleton w-3/4 mb-2" />
                        <div className="h-4 skeleton w-1/3" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                    {newDropsList.map((product: any) => (
                      <ProductCard
                        key={product._id}
                        id={product._id}
                        name={product.name}
                        price={product.pricing?.finalPrice || 0}
                        image={typeof product.images?.[0] === 'string' ? product.images[0] : (product.images?.[0]?.url || '')}
                        hoverImage={typeof product.images?.[1] === 'string' ? product.images[1] : (product.images?.[1]?.url || (typeof product.images?.[0] === 'string' ? product.images[0] : (product.images?.[0]?.url || '')))}
                        category={product.category}
                        discount={product.pricing?.discountPercentage || 0}
                        badge="NEW"
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ============ 7. BEST SELLERS ============ */}
            {(showLoading || visibleBestSellers.length > 0) && (
              <section className="max-w-7xl mx-auto px-4 md:px-6 py-8 border-t border-[#E5E5E5] dark:border-[#262626]">
                <div className="flex items-end justify-between mb-6">
                  <div>
                    <span className="inline-block bg-[#E30613] text-white text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm mb-1.5">
                      Most Loved
                    </span>
                    <h2 className="font-oswald text-2xl md:text-3xl font-bold uppercase text-[#111111] dark:text-white leading-none">
                      Best Sellers
                    </h2>
                  </div>

                  <div className="flex items-center gap-3">
                    <Link
                      href={sectionHref}
                      className="text-xs font-bold text-[#E30613] uppercase tracking-wider flex items-center gap-1 hover:underline"
                    >
                      <span>View All</span>
                      <ArrowRight size={13} />
                    </Link>
                    {bestSellerPageCount > 1 && (
                      <div className="hidden md:flex items-center gap-1.5">
                        <button
                          onClick={() => setBestSellerPage((p) => (p - 1 + bestSellerPageCount) % bestSellerPageCount)}
                          className="w-7 h-7 rounded-full border border-[#E5E5E5] dark:border-[#262626] flex items-center justify-center text-[#111111] dark:text-white hover:border-[#111111] dark:hover:border-white cursor-pointer"
                          aria-label="Previous best sellers"
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <button
                          onClick={() => setBestSellerPage((p) => (p + 1) % bestSellerPageCount)}
                          className="w-7 h-7 rounded-full border border-[#E5E5E5] dark:border-[#262626] flex items-center justify-center text-[#111111] dark:text-white hover:border-[#111111] dark:hover:border-white cursor-pointer"
                          aria-label="Next best sellers"
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {showLoading ? (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i}>
                        <div className="aspect-[3/4] skeleton rounded mb-3" />
                        <div className="h-4 skeleton w-3/4 mb-2" />
                        <div className="h-4 skeleton w-1/3" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                    {visibleBestSellers.map((product: any) => (
                      <ProductCard
                        key={product._id}
                        id={product._id}
                        name={product.name}
                        price={product.pricing?.finalPrice || 0}
                        image={typeof product.images?.[0] === 'string' ? product.images[0] : (product.images?.[0]?.url || '')}
                        hoverImage={typeof product.images?.[1] === 'string' ? product.images[1] : (product.images?.[1]?.url || (typeof product.images?.[0] === 'string' ? product.images[0] : (product.images?.[0]?.url || '')))}
                        category={product.category}
                        discount={product.pricing?.discountPercentage || 0}
                        badge="BESTSELLER"
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ============ CONTINUE BROWSING ============ */}
            <RecentlyViewedShelf section={activeGenderTab} />

            {/* ============ 8. SHOP THE LOOK ============ */}
            {uniqueLookProducts.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 md:px-6 py-8 border-t border-[#E5E5E5] dark:border-[#262626]">
                <h2 className="font-oswald text-2xl md:text-3xl font-bold uppercase text-[#111111] dark:text-white mb-6">
                  Shop The Look
                </h2>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Editorial Lifestyle Image */}
                  <div className="lg:col-span-6 rounded overflow-hidden bg-[#111111] border border-[#E5E5E5] dark:border-[#262626] min-h-[260px] lg:min-h-[340px]">
                    <img
                      src={optimizeImageUrl(lookbookHeroImg, 1000)}
                      alt="Shop The Look"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* 3 Outfit Pieces + Action */}
                  <div className="lg:col-span-6 flex flex-col justify-between gap-4">
                    <div className="grid grid-cols-3 gap-2.5 md:gap-3">
                      {uniqueLookProducts.map((product: any) => {
                        const img = typeof product.images?.[0] === 'string' ? product.images[0] : (product.images?.[0]?.url || '');
                        return (
                          <Link
                            key={product._id}
                            href={`/product/${product._id}`}
                            className="group bg-white dark:bg-[#161616] border border-[#E5E5E5] dark:border-[#262626] hover:border-[#111111] dark:hover:border-white/40 rounded overflow-hidden flex flex-col transition-colors"
                          >
                            <div className="aspect-[3/4] bg-[#F5F5F5] dark:bg-[#1A1A1A] overflow-hidden">
                              <img
                                src={optimizeImageUrl(img, 500)}
                                alt={product.name}
                                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                              />
                            </div>
                            <div className="p-2.5">
                              <h3 className="text-xs font-semibold text-[#111111] dark:text-white line-clamp-1 mb-1">
                                {product.name}
                              </h3>
                              <span className="text-xs font-bold text-[#E30613]">
                                ₹{Number(product.pricing?.finalPrice || 0).toLocaleString("en-IN")}
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>

                    <button
                      onClick={handleShopThisLook}
                      className="w-full bg-[#E30613] hover:bg-[#c20510] text-white py-3 rounded text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {lookAdded ? (
                        <>
                          <Check size={15} />
                          <span>Added Look To Bag</span>
                        </>
                      ) : (
                        <>
                          <span>Shop This Look</span>
                          <ArrowRight size={14} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* ============ 9 & 10. REDSEE STORE STUDIOS + TRUST BADGES ============ */}
            <section className="max-w-7xl mx-auto px-4 md:px-6 py-8 border-t border-[#E5E5E5] dark:border-[#262626]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                {/* Studios Editorial Banner */}
                <div
                  onClick={() => router.push('/categories')}
                  className="lg:col-span-7 relative h-[190px] md:h-[210px] rounded overflow-hidden bg-[#111111] border border-[#E5E5E5] dark:border-[#262626] cursor-pointer group"
                >
                  <img
                    src={optimizeImageUrl(studiosImg, 1000)}
                    alt="Redsee Store Studios"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-transparent" />
                  <div className="relative z-10 h-full flex flex-col justify-center p-6 md:p-8">
                    <h2 className="font-oswald text-2xl md:text-3xl font-bold text-white uppercase leading-none mb-1.5">
                      Redsee Store Studios
                    </h2>
                    <p className="text-gray-300 text-xs mb-4">Fashion. Culture. You.</p>
                    <span className="border border-white/40 text-white group-hover:bg-[#E30613] group-hover:border-[#E30613] px-4 py-2 text-[10px] font-bold uppercase tracking-wider rounded-sm w-max inline-flex items-center gap-2 transition-colors">
                      Explore Lookbook <ArrowRight size={12} />
                    </span>
                  </div>
                </div>

                {/* Trust Badges */}
                <div className="lg:col-span-5 grid grid-cols-3 gap-4 py-2">
                  {[
                    { title: "100% Secure Payments", icon: ShieldCheck },
                    { title: "Fast Delivery Pan India", icon: Truck },
                    { title: "Dedicated Support", icon: Headphones },
                  ].map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <div key={idx} className="flex flex-col items-center text-center px-2">
                        <Icon size={24} className="text-[#E30613] mb-2.5" />
                        <span className="font-oswald text-xs font-bold uppercase tracking-wide text-[#111111] dark:text-white leading-tight">
                          {item.title}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* ============ 11. NEWSLETTER SUBSCRIPTION ============ */}
            <section className="max-w-7xl mx-auto px-4 md:px-6 pt-2 pb-6">
              <div className="bg-[#F5F5F5] dark:bg-[#161616] border border-[#E5E5E5] dark:border-[#262626] rounded px-5 py-5 md:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded border border-[#E5E5E5] dark:border-[#262626] bg-white dark:bg-[#111111] flex items-center justify-center flex-shrink-0">
                    <Mail size={18} className="text-[#111111] dark:text-white" />
                  </div>
                  <div>
                    <h3 className="font-oswald text-base md:text-lg font-bold uppercase text-[#111111] dark:text-white leading-tight">
                      Join Our Newsletter
                    </h3>
                    <p className="text-xs text-[#777777]">Get exclusive drops, offers and more.</p>
                  </div>
                </div>

                <div className="w-full md:w-auto md:min-w-[400px]">
                  <form onSubmit={handleNewsletterSubmit} className="flex gap-2">
                    <input
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => {
                        setNewsletterEmail(e.target.value);
                        if (newsletterStatus !== "idle") setNewsletterStatus("idle");
                      }}
                      placeholder="Enter your email address"
                      className="flex-1 bg-white dark:bg-[#111111] border border-[#E5E5E5] dark:border-[#262626] rounded px-3.5 py-2.5 text-xs text-[#111111] dark:text-white outline-none focus:border-[#E30613]"
                    />
                    <button
                      type="submit"
                      className="bg-[#E30613] hover:bg-[#c20510] text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Subscribe
                    </button>
                  </form>
                  {newsletterStatus !== "idle" && (
                    <p className={`text-[11px] mt-1.5 ${newsletterStatus === "error" ? "text-[#E30613]" : "text-green-600 dark:text-green-400"}`}>
                      {newsletterMsg}
                    </p>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Error / Retry Banner */}
        {(fetchError || loadingTimedOut) && (
          <div className="max-w-7xl mx-auto px-4 md:px-6 mt-4">
            <div className="bg-[#F5F5F5] dark:bg-[#1A1A1A] border border-[#E5E5E5] dark:border-[#262626] rounded px-4 py-3 flex items-center justify-between">
              <p className="text-[#777777] text-xs">
                {fetchError ? 'Could not load latest products.' : 'Loading is taking longer than usual.'}
              </p>
              <button
                onClick={() => setRetryCount(c => c + 1)}
                className="flex items-center gap-1.5 text-[#E30613] text-xs font-bold uppercase tracking-wider hover:underline cursor-pointer"
              >
                <RefreshCw size={12} /> Retry
              </button>
            </div>
          </div>
        )}

        {/* ============ PINCODE SELECTOR MODAL ============ */}
        {showLocationModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => setShowLocationModal(false)}
            />
            <div className="relative bg-white dark:bg-[#161616] border border-[#E5E5E5] dark:border-[#262626] rounded w-full max-w-sm p-6 shadow-xl z-10">
              <h3 className="font-oswald text-xl font-bold uppercase text-[#111111] dark:text-white mb-1">
                Delivery Location
              </h3>
              <p className="text-[#777777] text-xs mb-5">
                Select where you want your order delivered.
              </p>

              <button
                onClick={handleAutoDetectLocation}
                disabled={detectingLocation}
                className="w-full bg-[#E30613] hover:bg-[#c20510] text-white py-2.5 rounded font-bold tracking-wider text-xs uppercase flex items-center justify-center gap-2 transition-colors disabled:opacity-50 mb-4 cursor-pointer"
              >
                <MapPin size={14} />
                <span>{detectingLocation ? "Locating..." : "Use Current Location"}</span>
              </button>

              <div className="flex items-center my-4">
                <hr className="flex-grow border-[#E5E5E5] dark:border-[#262626]" />
                <span className="px-3 text-[10px] text-[#777777] uppercase tracking-wider font-semibold">Or Enter Pincode</span>
                <hr className="flex-grow border-[#E5E5E5] dark:border-[#262626]" />
              </div>

              <form onSubmit={handleManualPincodeSubmit} className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. 400001"
                  value={pincodeInput}
                  onChange={(e) => setPincodeInput(e.target.value)}
                  className="flex-1 bg-[#F5F5F5] dark:bg-[#111111] border border-[#E5E5E5] dark:border-[#262626] rounded px-3 py-2 text-xs text-[#111111] dark:text-white outline-none focus:border-[#E30613]"
                />
                <button
                  type="submit"
                  className="bg-[#111111] dark:bg-white text-white dark:text-[#111111] hover:bg-[#E30613] hover:text-white px-4 rounded font-bold text-xs uppercase transition-colors cursor-pointer"
                >
                  Apply
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
