const prisma = require('../config/prisma');

// Helper to check if a socket trigger is active and notify
const emitRealTimeUpdate = (req, roomId, event, data) => {
  const io = req.app.get('socketio');
  if (io) {
    io.to(roomId).emit(event, data);
  }
};

// Shared helper to toggle a boolean flag on a review and emit Socket.IO update
const toggleReviewFlag = async (req, res, field, errorLabel) => {
  try {
    const review = await prisma.review.findUnique({ where: { id: req.params.id } });
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    const updatedReview = await prisma.review.update({
      where: { id: review.id },
      data: { [field]: !review[field] },
    });

    emitRealTimeUpdate(req, `product_${review.productId}`, 'review_updated', updatedReview);
    emitRealTimeUpdate(req, 'admin_reviews', 'review_updated', updatedReview);

    res.json(updatedReview);
  } catch (error) {
    res.status(500).json({ message: errorLabel, error: error.message });
  }
};

// @desc    Create a new product review
// @route   POST /api/products/:id/reviews
// @access  Private (Verified Purchase Only)
const createReview = async (req, res) => {
  const { rating, reviewTitle, reviewDescription, reviewImages, reviewVideos } = req.body;
  const productId = req.params.id;
  const userId = req.user.id;

  try {
    // 1. Verify that product exists
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // 2. Verify that the user has a delivered order for this product
    const deliveredOrders = await prisma.order.findMany({
      where: {
        userId,
        orderStatus: 'Delivered',
      },
    });
    const order = deliveredOrders.find(
      (o) => Array.isArray(o.products) && o.products.some((p) => String(p.product) === productId)
    );

    if (!order) {
      return res.status(403).json({
        message: 'Only verified buyers who have received this product can submit a review.',
      });
    }

    // 3. Check if user already reviewed this order/product combination
    const existingReview = await prisma.review.findFirst({
      where: { userId, productId, orderId: order.id },
    });
    if (existingReview) {
      return res.status(400).json({ message: 'You have already reviewed this product for this order.' });
    }

    // 4. Create review
    const review = await prisma.review.create({
      data: {
        productId,
        userId,
        orderId: order.id,
        userName: req.user.name,
        userProfileImage: req.user.avatar || '',
        rating: Number(rating),
        reviewTitle,
        reviewDescription,
        reviewImages: reviewImages || [],
        reviewVideos: reviewVideos || [],
        isVerifiedPurchase: true,
      },
    });

    // Notify real-time connections watching this product reviews room
    emitRealTimeUpdate(req, `product_${productId}`, 'new_review', review);
    emitRealTimeUpdate(req, 'admin_reviews', 'review_created', review);

    res.status(201).json(review);
  } catch (error) {
    res.status(500).json({ message: 'Failed to create review', error: error.message });
  }
};

// @desc    Get all reviews for a product
// @route   GET /api/products/:id/reviews
// @access  Public
const getProductReviews = async (req, res) => {
  const productId = req.params.id;

  try {
    // Fetch only unhidden reviews
    const reviews = await prisma.review.findMany({
      where: { productId, isHidden: false },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    });

    // Calculate rating aggregates
    const totalReviews = reviews.length;
    const averageRating = totalReviews > 0
      ? Number((reviews.reduce((acc, r) => acc + r.rating, 0) / totalReviews).toFixed(1))
      : 0;

    // Breakdown rating counts
    const ratingBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((r) => {
      const rate = Math.round(r.rating);
      if (ratingBreakdown[rate] !== undefined) {
        ratingBreakdown[rate]++;
      }
    });

    res.json({
      reviews,
      stats: {
        totalReviews,
        averageRating,
        ratingBreakdown,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch reviews', error: error.message });
  }
};

// @desc    Get logged in user's reviews
// @route   GET /api/users/reviews
// @access  Private
const getUserReviews = async (req, res) => {
  try {
    const reviews = await prisma.review.findMany({
      where: { userId: req.user.id },
      include: {
        product: { select: { id: true, name: true, images: true, pricing: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = reviews.map(({ product, ...rest }) => ({
      ...rest,
      productId: product || rest.productId,
    }));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch your reviews', error: error.message });
  }
};

// @desc    Get all reviews for Admin/Co-admin
// @route   GET /api/admin/reviews
// @access  Private (Staff only)
const getAllReviewsAdmin = async (req, res) => {
  try {
    const { rating, verified, hidden, search, productId } = req.query;

    const where = {};
    if (rating) where.rating = Number(rating);
    if (verified) where.isVerifiedPurchase = verified === 'true';
    if (hidden) where.isHidden = hidden === 'true';
    if (productId) where.productId = productId;

    if (search) {
      where.OR = [
        { userName: { contains: search, mode: 'insensitive' } },
        { reviewTitle: { contains: search, mode: 'insensitive' } },
        { reviewDescription: { contains: search, mode: 'insensitive' } },
      ];
    }

    const reviews = await prisma.review.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, images: true, pricing: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = reviews.map(({ product, ...rest }) => ({
      ...rest,
      productId: product || rest.productId,
    }));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch admin reviews', error: error.message });
  }
};

// @desc    Reply to a review
// @route   PUT /api/admin/reviews/:id/reply
// @access  Private (Staff only)
const replyToReview = async (req, res) => {
  const { message } = req.body;
  const reviewId = req.params.id;

  try {
    const review = await prisma.review.findUnique({ where: { id: reviewId } });
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    const updatedReview = await prisma.review.update({
      where: { id: reviewId },
      data: {
        adminReply: {
          message,
          repliedAt: new Date().toISOString(),
          repliedBy: req.user.id,
        },
      },
    });

    emitRealTimeUpdate(req, `product_${review.productId}`, 'review_updated', updatedReview);
    emitRealTimeUpdate(req, 'admin_reviews', 'review_updated', updatedReview);

    res.json(updatedReview);
  } catch (error) {
    res.status(500).json({ message: 'Failed to reply to review', error: error.message });
  }
};

const toggleHideReview = (req, res) =>
  toggleReviewFlag(req, res, 'isHidden', 'Failed to toggle review visibility');

const toggleFeatureReview = (req, res) =>
  toggleReviewFlag(req, res, 'isFeatured', 'Failed to toggle featured status');

const togglePinReview = (req, res) =>
  toggleReviewFlag(req, res, 'isPinned', 'Failed to toggle pinned status');

const resolveReview = (req, res) =>
  toggleReviewFlag(req, res, 'isResolved', 'Failed to mark review resolved');

// @desc    Delete a review
// @route   DELETE /api/admin/reviews/:id
// @access  Private (Staff only)
const deleteReview = async (req, res) => {
  try {
    const review = await prisma.review.findUnique({ where: { id: req.params.id } });
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    await prisma.review.delete({ where: { id: review.id } });

    emitRealTimeUpdate(req, `product_${review.productId}`, 'review_deleted', req.params.id);
    emitRealTimeUpdate(req, 'admin_reviews', 'review_deleted', req.params.id);

    res.json({ message: 'Review deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete review', error: error.message });
  }
};

module.exports = {
  createReview,
  getProductReviews,
  getUserReviews,
  getAllReviewsAdmin,
  replyToReview,
  toggleHideReview,
  toggleFeatureReview,
  togglePinReview,
  resolveReview,
  deleteReview,
};
