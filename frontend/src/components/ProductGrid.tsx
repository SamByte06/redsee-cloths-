import ProductCard from "./ProductCard";

interface ProductGridProps {
  title?: string;
  products: any[];
}

const ProductGrid = ({ title, products }: ProductGridProps) => {
  return (
    <section className="py-10 px-4 md:px-6 max-w-7xl mx-auto">
      {title && (
        <div className="flex items-end justify-between mb-10 border-b border-zinc-200 dark:border-white/10 pb-4">
          <h2 className="text-4xl font-bebas tracking-wider text-zinc-900 dark:text-white">
            {title}
          </h2>
          <a href="/shop" className="text-sm font-montserrat uppercase tracking-widest text-zinc-500 dark:text-gray-400 hover:text-[#E30613] transition-colors">
            View All
          </a>
        </div>
      )}
      
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {products.map((product) => (
          <ProductCard 
            key={product._id}
            id={product._id}
            name={product.name}
            price={product.pricing?.finalPrice || product.pricing?.basePrice || product.price || 0}
            image={typeof product.images?.[0] === 'string' ? product.images[0] : (product.images?.[0]?.url || '')}
            hoverImage={typeof product.images?.[1] === 'string' ? product.images[1] : (product.images?.[1]?.url || (typeof product.images?.[0] === 'string' ? product.images[0] : (product.images?.[0]?.url || '')))}
            category={product.category}
            rating={5}
            discount={product.pricing?.discountPercentage || product.pricing?.discount || 0}
          />
        ))}
      </div>
      
      {products.length === 0 && (
        <div className="text-center text-gray-500 font-poppins py-10">
          No products found.
        </div>
      )}
    </section>
  );
};

export default ProductGrid;
