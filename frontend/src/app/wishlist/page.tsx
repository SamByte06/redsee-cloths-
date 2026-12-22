"use client";
import ProductGrid from "@/components/ProductGrid";
import { useSelector } from "react-redux";
import { RootState } from "@/store/store";
import { Heart } from "lucide-react";
import Link from "next/link";

export default function WishlistPage() {
  const wishlistItems = useSelector((state: RootState) => state.wishlist.items);

  return (
    <div className="pt-10 pb-24 min-h-screen bg-background transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 md:px-6">
        <div className="mb-8 border-b border-zinc-200 dark:border-white/10 pb-5">
          <h1 className="text-4xl md:text-5xl font-bebas text-zinc-900 dark:text-white tracking-wider mb-1 uppercase">
            MY WISHLIST
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 font-poppins text-sm">
            Your saved items to purchase later.
          </p>
        </div>

        {wishlistItems && wishlistItems.length > 0 ? (
          <ProductGrid products={wishlistItems} />
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.02] rounded-3xl p-8 max-w-2xl mx-auto">
            <div className="w-20 h-20 bg-zinc-200/70 dark:bg-white/5 rounded-full flex items-center justify-center mb-4">
              <Heart size={32} className="text-zinc-500 dark:text-zinc-400" />
            </div>
            <h3 className="text-zinc-900 dark:text-white font-montserrat font-bold text-lg mb-2">
              Your wishlist is empty
            </h3>
            <p className="text-zinc-500 dark:text-zinc-400 font-poppins text-sm max-w-sm">
              Save your favorite items here to easily find them later.
            </p>
            <Link
              href="/shop"
              className="mt-6 border border-[#E30613] text-[#E30613] hover:bg-[#E30613] hover:text-white px-8 py-3 rounded-lg font-montserrat font-bold text-sm tracking-widest uppercase transition-colors"
            >
              Discover Fashion
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
