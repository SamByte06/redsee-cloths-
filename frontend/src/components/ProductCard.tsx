"use client";
import Link from "next/link";
import { Heart, ShoppingBag, Check } from "lucide-react";
import { useState, memo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { addToCart } from "@/store/cartSlice";
import { RootState } from "@/store/store";
import { addRecentlyViewedLocal, addRecentlyViewedBackend } from "@/store/recentlyViewedSlice";
import { toggleWishlistLocal, toggleWishlistBackend } from "@/store/wishlistSlice";
import { optimizeImageUrl } from "@/lib/image";

interface ProductProps {
  id: string;
  name: string;
  price: number;
  image: any;
  hoverImage: any;
  category: string;
  rating?: number;
  discount?: number;
  section?: string;
  badge?: "NEW" | "BESTSELLER";
}

const ProductCard = memo(({ id, name, price, image, hoverImage, category, rating = 5, discount, section, badge }: ProductProps) => {
  const [isHovered, setIsHovered] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const wishlistItems = useSelector((state: RootState) => state.wishlist.items);
  const isWishlisted = wishlistItems.some((item: any) => item._id === id);

  const getImageUrl = (img: any): string => {
    if (!img) return "";
    if (typeof img === "string") return img;
    return img.url || "";
  };

  const imgUrl = optimizeImageUrl(getImageUrl(image), 600);
  const hoverImgUrl = hoverImage ? optimizeImageUrl(getImageUrl(hoverImage), 600) : imgUrl;

  const getProductObj = () => ({
    _id: id,
    name,
    images: [imgUrl, hoverImgUrl],
    pricing: {
      finalPrice: price,
      basePrice: price,
      discountPercentage: discount || 0,
    },
    category,
    rating,
    section,
  });

  const handleCardClick = () => {
    const productObj = getProductObj();
    if (isAuthenticated) {
      dispatch(addRecentlyViewedBackend(id) as any);
    } else {
      dispatch(addRecentlyViewedLocal(productObj));
    }
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    dispatch(addToCart({
      product: id,
      title: name,
      image: imgUrl,
      price,
      quantity: 1,
      size: "M",
      color: "Black",
    }));

    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 1800);
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const productObj = getProductObj();
    dispatch(toggleWishlistLocal(productObj));
    if (isAuthenticated) {
      dispatch(toggleWishlistBackend(id) as any);
    }
  };

  const badgeLabel = discount && discount > 0 ? `-${discount}%` : badge;

  return (
    <div
      className="group relative flex flex-col bg-white dark:bg-[#161616] border border-[#E5E5E5] dark:border-[#262626] hover:border-[#111111] dark:hover:border-white/40 transition-colors duration-200 rounded overflow-hidden"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Badge */}
      {badgeLabel && (
        <div className="absolute top-2.5 left-2.5 z-20 pointer-events-none">
          <span className="bg-[#E30613] text-white text-[10px] font-bold px-2 py-0.5 uppercase tracking-wider rounded-sm">
            {badgeLabel}
          </span>
        </div>
      )}

      {/* Wishlist */}
      <button
        onClick={handleWishlist}
        className="absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full bg-white/90 dark:bg-[#111111]/90 border border-[#E5E5E5] dark:border-[#262626] flex items-center justify-center text-[#111111] dark:text-white hover:border-[#E30613] hover:text-[#E30613] transition-colors cursor-pointer"
        aria-label="Add to wishlist"
      >
        <Heart size={14} className={isWishlisted ? "fill-[#E30613] text-[#E30613]" : ""} />
      </button>

      {/* Product Image */}
      <Link
        href={`/product/${id}`}
        onClick={handleCardClick}
        className="relative aspect-[3/4] w-full overflow-hidden bg-[#F5F5F5] dark:bg-[#1A1A1A] block"
      >
        <img
          src={isHovered ? hoverImgUrl : imgUrl}
          alt={name}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
          loading="lazy"
          decoding="async"
        />
      </Link>

      {/* Details */}
      <div className="p-3.5 flex flex-col flex-grow bg-white dark:bg-[#161616]">
        <span className="text-[10px] text-[#777777] uppercase tracking-wider font-medium truncate mb-1">
          {category}
        </span>

        <Link href={`/product/${id}`} onClick={handleCardClick}>
          <h3 className="text-sm font-sans font-semibold text-[#111111] dark:text-white group-hover:text-[#E30613] transition-colors line-clamp-1 mb-2">
            {name}
          </h3>
        </Link>

        <div className="mt-auto flex items-center justify-between pt-1">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-bold text-[#E30613]">
              ₹{Number(price).toLocaleString("en-IN")}
            </span>
            {discount && discount > 0 ? (
              <span className="text-[11px] text-[#777777] line-through">
                ₹{Math.round(price / (1 - discount / 100)).toLocaleString("en-IN")}
              </span>
            ) : null}
          </div>

          <button
            onClick={handleQuickAdd}
            className={`w-8 h-8 rounded border flex items-center justify-center transition-colors cursor-pointer ${
              addedToCart
                ? "bg-[#111111] border-[#111111] text-white dark:bg-white dark:text-[#111111]"
                : "bg-[#F5F5F5] dark:bg-[#1A1A1A] border-[#E5E5E5] dark:border-[#262626] text-[#111111] dark:text-white hover:bg-[#E30613] hover:border-[#E30613] hover:text-white"
            }`}
            title="Add to cart"
            aria-label="Add to cart"
          >
            {addedToCart ? <Check size={14} /> : <ShoppingBag size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
});

ProductCard.displayName = "ProductCard";

export default ProductCard;
