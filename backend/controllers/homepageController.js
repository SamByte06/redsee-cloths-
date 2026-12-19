const prisma = require('../config/prisma');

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

const getHomepageData = async (req, res) => {
  try {
    const now = new Date();
    const sectionParam = req.query.section || 'Men';

    const productWhere = {
      published: true,
      section: { equals: sectionParam, mode: 'insensitive' }
    };

    const [
      banners,
      justDropped,
      trendingNow,
      bestSellers,
      mensProducts,
      womensProducts,
      accessoriesProducts,
      limitedDrops,
      sectionPublished,
      categories,
      lookbook
    ] = await Promise.all([
      prisma.banner.findMany({
        where: {
          isActive: true,
          AND: [
            { OR: [{ startDate: null }, { startDate: { lte: now } }] },
            { OR: [{ endDate: null }, { endDate: { gte: now } }] }
          ]
        },
        orderBy: { order: 'asc' }
      }),
      prisma.product.findMany({ where: productWhere, select: publicProductSelect, orderBy: { createdAt: 'desc' }, take: 8 }),
      prisma.product.findMany({ where: productWhere, select: publicProductSelect, orderBy: { clicks: 'desc' }, take: 8 }),
      prisma.product.findMany({ where: productWhere, select: publicProductSelect, orderBy: { salesCount: 'desc' }, take: 8 }),
      prisma.product.findMany({ where: { published: true, section: 'Men' }, select: publicProductSelect, orderBy: { createdAt: 'desc' }, take: 8 }),
      prisma.product.findMany({ where: { published: true, section: 'Women' }, select: publicProductSelect, orderBy: { createdAt: 'desc' }, take: 8 }),
      prisma.product.findMany({ where: { published: true, section: 'Accessories' }, select: publicProductSelect, orderBy: { createdAt: 'desc' }, take: 8 }),
      prisma.product.findMany({ where: { ...productWhere, totalStock: { gt: 0 } }, select: publicProductSelect, orderBy: { totalStock: 'asc' }, take: 8 }),
      prisma.product.findMany({ where: productWhere, select: publicProductSelect, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.category.findMany({ where: { isActive: true }, orderBy: { order: 'asc' } }),
      prisma.lookbook.findMany({ where: { isActive: true }, orderBy: { order: 'asc' } })
    ]);

    const offersForYou = sectionPublished
      .filter((p) => (p.pricing?.discountPercentage || 0) > 0)
      .sort((a, b) => (b.pricing?.discountPercentage || 0) - (a.pricing?.discountPercentage || 0))
      .slice(0, 8);

    res.json({
      banners,
      justDropped,
      trendingNow,
      bestSellers,
      mensCollection: mensProducts,
      womensCollection: womensProducts,
      accessoriesCollection: accessoriesProducts,
      limitedDrops,
      offersForYou,
      newArrivals: justDropped,
      categories,
      lookbook
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching homepage data', error: error.message });
  }
};

module.exports = {
  getHomepageData
};
