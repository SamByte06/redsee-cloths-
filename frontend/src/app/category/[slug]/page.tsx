"use client";

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/store/store";
import { fetchProducts } from "@/store/productSlice";
import ProductGrid from "@/components/ProductGrid";
import api from "@/lib/axios";

const SECTION_SLUGS: Record<string, string> = {
  men: "Men",
  women: "Women",
  accessories: "Accessories",
};

export default function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const unwrappedParams = React.use(params);
  const slug = unwrappedParams.slug;
  const dispatch = useDispatch<AppDispatch>();
  const { products, loading } = useSelector((state: RootState) => state.products);

  const [resolving, setResolving] = useState(true);
  const [categoryName, setCategoryName] = useState(
    slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, " ")
  );

  useEffect(() => {
    let active = true;

    const resolveCategory = async () => {
      setResolving(true);
      const lowerSlug = slug.toLowerCase();

      // Handle top-level section routes like /category/men, /category/women, /category/accessories
      if (SECTION_SLUGS[lowerSlug]) {
        const sectionName = SECTION_SLUGS[lowerSlug];
        if (active) setCategoryName(sectionName);
        await dispatch(fetchProducts({ section: sectionName }));
        if (active) setResolving(false);
        return;
      }

      try {
        const { data } = await api.get("/api/categories");
        const normalizedSlug = lowerSlug.replace(/-/g, " ");
        const matched = Array.isArray(data)
          ? data.find(
              (c: any) =>
                c.slug?.toLowerCase() === lowerSlug ||
                c.name?.toLowerCase() === normalizedSlug
            )
          : null;

        if (matched) {
          if (active) setCategoryName(matched.name);
          await dispatch(
            fetchProducts({
              category: matched.name,
              section: matched.section || undefined,
            })
          );
        } else {
          const fallbackName = slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, " ");
          let fallbackSection: string | undefined = undefined;
          let queryName = fallbackName;

          if (lowerSlug.endsWith("-men")) {
            fallbackSection = "Men";
            queryName = fallbackName.replace(/\bMen\b/gi, "").trim();
          } else if (lowerSlug.endsWith("-women")) {
            fallbackSection = "Women";
            queryName = fallbackName.replace(/\bWomen\b/gi, "").trim();
          } else if (lowerSlug.endsWith("-accessories")) {
            fallbackSection = "Accessories";
            queryName = fallbackName.replace(/\bAccessories\b/gi, "").trim();
          }

          if (active) setCategoryName(queryName || fallbackName);
          await dispatch(fetchProducts({ category: queryName, section: fallbackSection }));
        }
      } catch (err) {
        console.error("Failed to resolve category name from DB:", err);
        const fallbackName = slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, " ");
        if (active) setCategoryName(fallbackName);
        await dispatch(fetchProducts({ category: fallbackName }));
      } finally {
        if (active) setResolving(false);
      }
    };

    resolveCategory();
    return () => {
      active = false;
    };
  }, [dispatch, slug]);

  const isLoading = resolving || loading;

  return (
    <div className="pt-10 min-h-screen bg-background pb-20 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 md:px-6 mb-10 text-center">
        <h1 className="text-5xl md:text-6xl font-bebas text-zinc-900 dark:text-white tracking-wider mb-4 uppercase">
          {categoryName} COLLECTION
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400 font-poppins max-w-2xl mx-auto">
          Discover the latest trends and styles in our {categoryName} collection.
        </p>
      </div>

      {isLoading ? (
        <div className="flex flex-col justify-center items-center py-20 gap-3">
          <div className="w-8 h-8 border-2 border-[#E30613] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-poppins text-zinc-500 dark:text-zinc-400 uppercase tracking-widest">
            Loading collection...
          </p>
        </div>
      ) : (
        <ProductGrid products={products} />
      )}
    </div>
  );
}
