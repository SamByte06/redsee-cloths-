const prisma = require('../config/prisma');
const { sendUserPushNotification } = require('../utils/pushService');

const getBanners = async (req, res) => {
  try {
    const now = new Date();
    const banners = await prisma.banner.findMany({
      where: {
        isActive: true,
        AND: [
          { OR: [{ startDate: null }, { startDate: { lte: now } }] },
          { OR: [{ endDate: null }, { endDate: { gte: now } }] }
        ]
      },
      orderBy: { order: 'asc' }
    });
    res.json(banners);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

const getAllBanners = async (req, res) => {
  try {
    const banners = await prisma.banner.findMany({ orderBy: { order: 'asc' } });
    res.json(banners);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

const createBanner = async (req, res) => {
  try {
    const { imageUrl, linkUrl, title, description, isActive, order, startDate, endDate } = req.body;
    if (!imageUrl) {
      return res.status(400).json({ message: 'Image URL is required' });
    }

    const createdBanner = await prisma.banner.create({
      data: {
        imageUrl,
        linkUrl: linkUrl || '/shop',
        title,
        description,
        isActive: isActive !== undefined ? isActive : true,
        order: order !== undefined ? Number(order) : 0,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
      }
    });
    if (createdBanner.isActive) {
      sendUserPushNotification({
        title: createdBanner.title ? `New Offer: ${createdBanner.title}` : 'New Offer on REDSEE STORE!',
        body: createdBanner.description || 'Check out our latest collection & exclusive deals.',
        url: createdBanner.linkUrl || '/shop',
        tag: `banner-${createdBanner.id}`,
      }).catch((err) => console.error('User banner push error:', err.message));
    }

    res.status(201).json(createdBanner);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

const updateBanner = async (req, res) => {
  try {
    const { imageUrl, linkUrl, title, description, isActive, order, startDate, endDate } = req.body;
    const banner = await prisma.banner.findUnique({ where: { id: req.params.id } });
    if (!banner) {
      return res.status(404).json({ message: 'Banner not found' });
    }

    const updatedBanner = await prisma.banner.update({
      where: { id: req.params.id },
      data: {
        imageUrl: imageUrl || banner.imageUrl,
        linkUrl: linkUrl !== undefined ? linkUrl : banner.linkUrl,
        title: title !== undefined ? title : banner.title,
        description: description !== undefined ? description : banner.description,
        isActive: isActive !== undefined ? isActive : banner.isActive,
        order: order !== undefined ? Number(order) : banner.order,
        startDate: startDate !== undefined ? (startDate ? new Date(startDate) : null) : banner.startDate,
        endDate: endDate !== undefined ? (endDate ? new Date(endDate) : null) : banner.endDate,
      }
    });
    res.json(updatedBanner);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

const deleteBanner = async (req, res) => {
  try {
    const banner = await prisma.banner.findUnique({ where: { id: req.params.id } });
    if (!banner) {
      return res.status(404).json({ message: 'Banner not found' });
    }
    await prisma.banner.delete({ where: { id: req.params.id } });
    res.json({ message: 'Banner removed' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

const getBannerById = async (req, res) => {
  try {
    const banner = await prisma.banner.findUnique({ where: { id: req.params.id } });
    if (banner) {
      res.json(banner);
    } else {
      res.status(404).json({ message: 'Banner not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching banner' });
  }
};

module.exports = {
  getBanners,
  getAllBanners,
  createBanner,
  updateBanner,
  deleteBanner,
  getBannerById,
};
