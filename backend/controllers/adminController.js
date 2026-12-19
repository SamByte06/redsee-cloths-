const prisma = require('../config/prisma');
const bcrypt = require('bcryptjs');

const getDashboardStats = async (req, res) => {
  try {
    const [totalOrders, totalProducts, totalUsers, completedOrders] = await Promise.all([
      prisma.order.count(),
      prisma.product.count(),
      prisma.user.count(),
      prisma.order.findMany({
        where: { paymentStatus: 'Completed' },
        select: { totalAmount: true }
      })
    ]);

    const totalRevenue = completedOrders.reduce((acc, item) => acc + (item.totalAmount || 0), 0);

    res.json({
      totalOrders,
      totalProducts,
      totalUsers,
      totalRevenue
    });
  } catch (error) {
    console.error('getDashboardStats error:', error);
    res.status(500).json({ message: 'Failed to load dashboard stats' });
  }
};

const getCoAdmins = async (req, res) => {
  try {
    const coadmins = await prisma.user.findMany({
      where: { role: { in: ['coadmin', 'admin'] } },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        permissions: true,
        avatar: true,
        createdAt: true,
      }
    });
    res.json(coadmins);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const createCoAdmin = async (req, res) => {
  try {
    const { name, email, password, permissions } = req.body;
    const normalizedEmail = String(email).trim().toLowerCase();

    const userExists = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (userExists) return res.status(400).json({ message: 'User already exists' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const coadmin = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        password: hashedPassword,
        role: 'coadmin',
        permissions: permissions || [],
        hasPassword: true,
        isVerified: true
      }
    });

    res.status(201).json({
      _id: coadmin.id,
      id: coadmin.id,
      name: coadmin.name,
      email: coadmin.email,
      role: coadmin.role,
      permissions: coadmin.permissions
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateCoAdmin = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) return res.status(404).json({ message: 'Co-Admin not found' });
    if (user.role === 'admin' && req.user.id !== user.id) {
      return res.status(403).json({ message: 'Cannot modify primary admin' });
    }

    const data = {
      permissions: req.body.permissions || user.permissions,
    };
    if (req.body.password) {
      const salt = await bcrypt.genSalt(10);
      data.password = await bcrypt.hash(req.body.password, salt);
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.params.id },
      data
    });

    res.json({
      _id: updatedUser.id,
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
      permissions: updatedUser.permissions
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteCoAdmin = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) return res.status(404).json({ message: 'Co-Admin not found' });
    if (user.role === 'admin') return res.status(403).json({ message: 'Cannot delete primary admin' });

    await prisma.user.delete({ where: { id: user.id } });
    res.json({ message: 'Co-Admin removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getDashboardStats, getCoAdmins, createCoAdmin, updateCoAdmin, deleteCoAdmin };
