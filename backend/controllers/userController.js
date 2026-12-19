const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '30d' });
};

const registerUser = async (req, res) => {
  const { name, email, password } = req.body;
  const userExists = await prisma.user.findUnique({ where: { email } });

  if (userExists) {
    res.status(400);
    throw new Error('User already exists');
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
    },
  });

  if (user) {
    res.status(201).json({
      _id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user.id),
    });
  } else {
    res.status(400);
    throw new Error('Invalid user data');
  }
};

const loginUser = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { email } });

    if (user && user.password && (await bcrypt.compare(password, user.password))) {
      res.json({
        _id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        token: generateToken(user.id),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (err) {
    res.status(500).json({ message: 'Database connection failed. Please try again later.' });
  }
};

const getUserProfile = async (req, res) => {
  if (req.user && ['1', '2', '3'].includes(req.user.id?.toString())) {
    return res.json(req.user);
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (user) {
      const { password, ...safeUser } = user;
      res.json(safeUser);
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (err) {
    res.status(500).json({ message: 'Database Error' });
  }
};

const updateUserProfile = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const data = {
      name: req.body.name || user.name,
      email: req.body.email || user.email,
      phone: req.body.phone || user.phone,
      gender: req.body.gender || user.gender,
      avatar: req.body.avatar || user.avatar,
    };

    if (req.body.address) {
      const addresses = Array.isArray(user.addresses) ? [...user.addresses] : [];
      if (addresses.length > 0) {
        addresses[0] = { ...addresses[0], ...req.body.address };
      } else {
        addresses.push({ _id: crypto.randomUUID(), ...req.body.address });
      }
      data.addresses = addresses;
    }

    if (req.body.password) {
      const salt = await bcrypt.genSalt(10);
      data.password = await bcrypt.hash(req.body.password, salt);
      data.hasPassword = true;
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data,
    });

    res.json({
      _id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      phone: updatedUser.phone,
      gender: updatedUser.gender,
      avatar: updatedUser.avatar,
      role: updatedUser.role,
      hasPassword: updatedUser.hasPassword || false,
      addresses: updatedUser.addresses,
      token: generateToken(updatedUser.id),
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Add product to recently viewed list
// @route   POST /api/users/recently-viewed
// @access  Private
const addRecentlyViewed = async (req, res) => {
  const { productId } = req.body;
  if (!productId) {
    return res.status(400).json({ message: 'Product ID is required' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    let recentlyViewed = Array.isArray(user.recentlyViewed) ? [...user.recentlyViewed] : [];
    recentlyViewed = recentlyViewed.filter(
      (item) => item.productId && item.productId.toString() !== productId.toString()
    );
    recentlyViewed.unshift({ productId: String(productId), viewedAt: new Date().toISOString() });
    if (recentlyViewed.length > 20) {
      recentlyViewed = recentlyViewed.slice(0, 20);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { recentlyViewed },
    });

    res.status(200).json({ message: 'Product added to recently viewed list' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Get user's recently viewed products list
// @route   GET /api/users/recently-viewed
// @access  Private
const getRecentlyViewed = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const items = Array.isArray(user.recentlyViewed) ? user.recentlyViewed : [];
    const productIds = items.map((i) => i.productId).filter(Boolean);
    if (productIds.length === 0) {
      return res.status(200).json([]);
    }

    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
    });
    const prodMap = new Map(products.map((p) => [p.id, p]));
    const ordered = productIds.map((id) => prodMap.get(id)).filter(Boolean);

    res.status(200).json(ordered);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Merge guest recently viewed items (from localStorage) with user's profile
// @route   POST /api/users/recently-viewed/merge
// @access  Private
const mergeRecentlyViewed = async (req, res) => {
  const { history } = req.body;
  if (!history || !Array.isArray(history)) {
    return res.status(400).json({ message: 'History array is required' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const combined = Array.isArray(user.recentlyViewed) ? [...user.recentlyViewed] : [];

    history.forEach((localItem) => {
      if (!localItem.productId) return;
      const index = combined.findIndex(
        (dbItem) => dbItem.productId && dbItem.productId.toString() === localItem.productId.toString()
      );
      if (index > -1) {
        const dbTime = new Date(combined[index].viewedAt).getTime();
        const localTime = new Date(localItem.viewedAt).getTime();
        if (localTime > dbTime) {
          combined[index] = {
            ...combined[index],
            viewedAt: new Date(localItem.viewedAt).toISOString(),
          };
        }
      } else {
        combined.push({
          productId: String(localItem.productId),
          viewedAt: new Date(localItem.viewedAt || Date.now()).toISOString(),
        });
      }
    });

    combined.sort((a, b) => new Date(b.viewedAt).getTime() - new Date(a.viewedAt).getTime());

    await prisma.user.update({
      where: { id: user.id },
      data: { recentlyViewed: combined.slice(0, 20) },
    });

    res.status(200).json({ message: 'Recently viewed list merged successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Toggle product in wishlist
// @route   POST /api/users/wishlist
// @access  Private
const toggleWishlist = async (req, res) => {
  const { productId } = req.body;
  if (!productId) {
    return res.status(400).json({ message: 'Product ID is required' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const wishlist = Array.isArray(user.wishlist) ? [...user.wishlist] : [];
    const targetId = String(productId);
    const index = wishlist.indexOf(targetId);
    let isAdded = false;

    if (index > -1) {
      wishlist.splice(index, 1);
    } else {
      wishlist.push(targetId);
      isAdded = true;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { wishlist },
    });

    res.status(200).json({
      message: isAdded ? 'Added to wishlist' : 'Removed from wishlist',
      wishlist,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Get user's wishlist
// @route   GET /api/users/wishlist
// @access  Private
const getWishlist = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const ids = Array.isArray(user.wishlist) ? user.wishlist : [];
    if (ids.length === 0) {
      return res.status(200).json([]);
    }

    const products = await prisma.product.findMany({
      where: { id: { in: ids } },
    });
    res.status(200).json(products);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Merge guest wishlist items with user's profile wishlist
// @route   POST /api/users/wishlist/merge
// @access  Private
const mergeWishlist = async (req, res) => {
  const { wishlistIds } = req.body;
  if (!wishlistIds || !Array.isArray(wishlistIds)) {
    return res.status(400).json({ message: 'wishlistIds array is required' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const existing = Array.isArray(user.wishlist) ? user.wishlist : [];
    const combinedSet = new Set([
      ...existing.map((id) => id.toString()),
      ...wishlistIds.map((id) => id.toString()),
    ]);

    const mergedWishlist = Array.from(combinedSet);
    await prisma.user.update({
      where: { id: user.id },
      data: { wishlist: mergedWishlist },
    });

    res.status(200).json({ message: 'Wishlist merged successfully', wishlist: mergedWishlist });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Get user addresses
// @route   GET /api/users/addresses
// @access  Private
const getAddresses = async (req, res) => {
  try {
    res.json(req.user.addresses || []);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Add address
// @route   POST /api/users/addresses
// @access  Private
const addAddress = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const { name, street, city, state, zipCode, country, phone, isDefault } = req.body;

    if (!street || !city || !state || !zipCode || !phone) {
      return res.status(400).json({ message: 'All address fields are required' });
    }

    let addresses = Array.isArray(user.addresses) ? [...user.addresses] : [];
    const newAddress = {
      _id: crypto.randomUUID(),
      name: name || user.name,
      street,
      city,
      state,
      zipCode,
      country: country || 'India',
      phone,
      isDefault: isDefault || false,
    };

    if (newAddress.isDefault) {
      addresses = addresses.map((addr) => ({ ...addr, isDefault: false }));
    } else if (addresses.length === 0) {
      newAddress.isDefault = true;
    }

    addresses.push(newAddress);
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { addresses },
    });
    res.status(201).json(updatedUser.addresses);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Update address
// @route   PUT /api/users/addresses/:addressId
// @access  Private
const updateAddress = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const { name, street, city, state, zipCode, country, phone, isDefault } = req.body;
    let addresses = Array.isArray(user.addresses) ? [...user.addresses] : [];

    const idx = addresses.findIndex(
      (addr) =>
        addr._id?.toString() === req.params.addressId ||
        addr.id?.toString() === req.params.addressId
    );

    if (idx === -1) {
      return res.status(404).json({ message: 'Address not found' });
    }

    const current = addresses[idx];
    const updatedAddr = {
      ...current,
      name: name !== undefined ? name : current.name,
      street: street !== undefined ? street : current.street,
      city: city !== undefined ? city : current.city,
      state: state !== undefined ? state : current.state,
      zipCode: zipCode !== undefined ? zipCode : current.zipCode,
      country: country !== undefined ? country : current.country,
      phone: phone !== undefined ? phone : current.phone,
      isDefault: isDefault !== undefined ? isDefault : current.isDefault,
    };

    if (isDefault === true) {
      addresses = addresses.map((addr, i) => ({
        ...addr,
        isDefault: i === idx,
      }));
    }
    addresses[idx] = updatedAddr;

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { addresses },
    });
    res.json(updatedUser.addresses);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Delete address
// @route   DELETE /api/users/addresses/:addressId
// @access  Private
const deleteAddress = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    let addresses = Array.isArray(user.addresses) ? [...user.addresses] : [];
    const idx = addresses.findIndex(
      (addr) =>
        addr._id?.toString() === req.params.addressId ||
        addr.id?.toString() === req.params.addressId
    );

    if (idx === -1) {
      return res.status(404).json({ message: 'Address not found' });
    }

    const wasDefault = Boolean(addresses[idx].isDefault);
    addresses.splice(idx, 1);

    if (wasDefault && addresses.length > 0) {
      addresses[0] = { ...addresses[0], isDefault: true };
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { addresses },
    });
    res.json(updatedUser.addresses);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
  addRecentlyViewed,
  getRecentlyViewed,
  mergeRecentlyViewed,
  toggleWishlist,
  getWishlist,
  mergeWishlist,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
};
