const prisma = require('../config/prisma');
const { sendUserPushNotification } = require('../utils/pushService');

const computeProductDerivedFields = (pricing, variants) => {
  const safePricing = { ...(pricing || { originalPrice: 0, discountPercentage: 0, finalPrice: 0 }) };
  if (safePricing.originalPrice !== undefined && Number(safePricing.discountPercentage || 0) >= 0) {
    const discountAmount = (Number(safePricing.originalPrice) * Number(safePricing.discountPercentage || 0)) / 100;
    safePricing.finalPrice = Math.round(Number(safePricing.originalPrice) - discountAmount);
  }

  let totalStock = 0;
  let inventoryStatus = 'In Stock';
  if (Array.isArray(variants) && variants.length > 0) {
    totalStock = variants.reduce((acc, v) => acc + (Number(v.stock) || 0), 0);
    if (totalStock <= 0) inventoryStatus = 'Out of Stock';
    else if (totalStock <= 10) inventoryStatus = 'Low Stock';
    else inventoryStatus = 'In Stock';
  }

  return { pricing: safePricing, totalStock, inventoryStatus };
};

const publicProductSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  category: true,
  section: true,
  navbarCategory: true,
  bannerId: true,
  brand: true,
  clicks: true,
  salesCount: true,
  totalStock: true,
  pricing: true,
  variants: true,
  images: true,
  tags: true,
  inventoryStatus: true,
  featured: true,
  published: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
};

const getProducts = async (req, res) => {
  try {
    const andFilters = [{ published: true }];

    if (req.query.keyword) {
      const kw = String(req.query.keyword);
      andFilters.push({
        OR: [
          { name: { contains: kw, mode: 'insensitive' } },
          { category: { contains: kw, mode: 'insensitive' } },
          { navbarCategory: { contains: kw, mode: 'insensitive' } },
          { tags: { has: kw } },
        ]
      });
    }

    if (req.query.category) {
      const categorySearch = String(req.query.category);
      const mainCategory = await prisma.category.findFirst({
        where: {
          OR: [
            { name: { equals: categorySearch, mode: 'insensitive' } },
            { slug: categorySearch }
          ]
        }
      });

      if (mainCategory) {
        const subCategories = await prisma.category.findMany({
          where: { parentCategory: mainCategory.id }
        });
        const categoryNames = [mainCategory.name, ...subCategories.map((sub) => sub.name)];
        andFilters.push({
          OR: [
            { category: { in: categoryNames } },
            { navbarCategory: { in: categoryNames } },
            { category: { contains: categorySearch, mode: 'insensitive' } },
            { navbarCategory: { contains: categorySearch, mode: 'insensitive' } }
          ]
        });
      } else {
        andFilters.push({
          OR: [
            { category: { contains: categorySearch, mode: 'insensitive' } },
            { navbarCategory: { contains: categorySearch, mode: 'insensitive' } }
          ]
        });
      }
    }

    if (req.query.section) {
      andFilters.push({ section: { equals: String(req.query.section), mode: 'insensitive' } });
    }
    if (req.query.banner) {
      andFilters.push({ bannerId: String(req.query.banner) });
    }

    const products = await prisma.product.findMany({
      where: { AND: andFilters },
      select: publicProductSelect,
      orderBy: { createdAt: 'desc' }
    });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching products', error: error.message });
  }
};

const getAdminProducts = async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching admin products', error: error.message });
  }
};

const getProductById = async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      select: publicProductSelect,
    });
    if (product) {
      const updated = await prisma.product.update({
        where: { id: req.params.id },
        data: { clicks: { increment: 1 } },
        select: publicProductSelect,
      });
      res.json(updated);
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching product', error: error.message });
  }
};

const createProduct = async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      section,
      navbarCategory,
      bannerId,
      brand,
      pricing,
      supplierUrl,
      supplierCost,
      variants,
      images,
      tags,
      featured,
      published,
    } = req.body;

    let slug = name.toLowerCase().replace(/[\s_]/g, '-').replace(/[^\w-]+/g, '');
    const existingSlug = await prisma.product.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }
    const derived = computeProductDerivedFields(pricing, variants);

    const createdProduct = await prisma.product.create({
      data: {
        name,
        slug,
        description,
        category,
        section: section || 'Men',
        navbarCategory: navbarCategory || '',
        bannerId: bannerId || null,
        brand: brand || 'Redsee Store',
        pricing: derived.pricing,
        totalStock: derived.totalStock,
        inventoryStatus: derived.inventoryStatus,
        supplierUrl: supplierUrl || '',
        supplierCost: Number(supplierCost) || 0,
        variants: variants || [],
        images: images || [],
        tags: tags || [],
        featured: Boolean(featured),
        published: published !== undefined ? Boolean(published) : true,
        createdBy: req.user.id,
      }
    });

    if (createdProduct.published) {
      const price = createdProduct.pricing?.finalPrice ?? createdProduct.pricing?.originalPrice ?? '';
      sendUserPushNotification({
        title: `New Drop: ${createdProduct.name}`,
        body: price ? `Now live at ₹${Number(price).toLocaleString('en-IN')}. Tap to shop!` : 'New arrival just dropped on REDSEE STORE!',
        url: `/product/${createdProduct.id}`,
        tag: `product-${createdProduct.id}`,
      }).catch((err) => console.error('User product push error:', err.message));
    }

    res.status(201).json(createdProduct);
  } catch (error) {
    res.status(500).json({ message: 'Server Error creating product', error: error.message });
  }
};

const updateProduct = async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      section,
      navbarCategory,
      bannerId,
      brand,
      pricing,
      supplierUrl,
      supplierCost,
      variants,
      images,
      tags,
      featured,
      published,
    } = req.body;

    const product = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const nextPricing = pricing || product.pricing;
    const nextVariants = variants !== undefined ? variants : product.variants;
    const derived = computeProductDerivedFields(nextPricing, nextVariants);

    const updatedProduct = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        name: name || product.name,
        slug: name ? name.toLowerCase().replace(/[\s_]/g, '-').replace(/[^\w-]+/g, '') : product.slug,
        description: description || product.description,
        category: category || product.category,
        section: section || product.section,
        navbarCategory: navbarCategory !== undefined ? navbarCategory : product.navbarCategory,
        bannerId: bannerId !== undefined ? (bannerId || null) : product.bannerId,
        brand: brand || product.brand,
        pricing: derived.pricing,
        totalStock: derived.totalStock,
        inventoryStatus: derived.inventoryStatus,
        supplierUrl: supplierUrl !== undefined ? supplierUrl : product.supplierUrl,
        supplierCost: supplierCost !== undefined ? Number(supplierCost) || 0 : product.supplierCost,
        variants: nextVariants,
        images: images !== undefined ? images : product.images,
        tags: tags !== undefined ? tags : product.tags,
        featured: featured !== undefined ? Boolean(featured) : product.featured,
        published: published !== undefined ? Boolean(published) : product.published,
      }
    });

    res.json(updatedProduct);
  } catch (error) {
    res.status(500).json({ message: 'Server Error updating product', error: error.message });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const product = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (Array.isArray(product.images) && product.images.length > 0) {
      const cloudinary = require('../config/cloudinary');
      for (const img of product.images) {
        if (img && typeof img === 'object' && img.public_id) {
          try {
            await cloudinary.uploader.destroy(img.public_id);
          } catch (cloudErr) {
            console.error(`Failed to delete image ${img.public_id} from Cloudinary:`, cloudErr);
          }
        }
      }
    }

    await prisma.product.delete({ where: { id: product.id } });
    res.json({ message: 'Product removed' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error deleting product', error: error.message });
  }
};

const getProductsBatch = async (req, res) => {
  const { ids } = req.body;
  if (!ids || !Array.isArray(ids)) {
    return res.status(400).json({ message: 'Product IDs array is required' });
  }
  try {
    const products = await prisma.product.findMany({
      where: { id: { in: ids }, published: true },
      select: publicProductSelect,
    });
    const idMap = new Map(products.map((p) => [p.id, p]));
    const sortedProducts = ids.map((id) => idMap.get(String(id))).filter(Boolean);
    res.json(sortedProducts);
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching batch products', error: error.message });
  }
};

const deleteSeedProducts = async (req, res) => {
  try {
    const result = await prisma.product.deleteMany({
      where: { createdBy: null }
    });
    res.json({ message: `Successfully deleted ${result.count} seed products.` });
  } catch (error) {
    res.status(500).json({ message: 'Server Error deleting seed products', error: error.message });
  }
};

module.exports = {
  getProducts,
  getAdminProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductsBatch,
  deleteSeedProducts,
  computeProductDerivedFields,
};
