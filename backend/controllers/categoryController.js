const prisma = require('../config/prisma');

const getCategories = async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: { order: 'asc' }
    });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching categories', error: error.message });
  }
};

const getAdminCategories = async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { order: 'asc' }
    });
    const byId = new Map(categories.map((c) => [c.id, c]));
    const populated = categories.map((c) => {
      if (c.parentCategory && byId.has(c.parentCategory)) {
        const p = byId.get(c.parentCategory);
        return { ...c, parentCategory: { _id: p.id, id: p.id, name: p.name, slug: p.slug } };
      }
      return c;
    });
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching admin categories' });
  }
};

const createCategory = async (req, res) => {
  try {
    const { name, slug: providedSlug, imageUrl, isActive, order, section, parentCategory } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Name is required' });
    }

    let resolvedSection = section || null;
    if (!resolvedSection && parentCategory) {
      const parent = await prisma.category.findUnique({ where: { id: parentCategory } });
      if (parent?.section) resolvedSection = parent.section;
    }

    const rawBase = (providedSlug || name).toLowerCase().replace(/[\s_]/g, '-').replace(/[^\w-]+/g, '');
    let slug = rawBase;
    if (!providedSlug && resolvedSection && (!parentCategory || parentCategory === '')) {
      slug = `${rawBase}-${resolvedSection.toLowerCase()}`;
    }

    const categoryExists = await prisma.category.findUnique({ where: { slug } });
    if (categoryExists) {
      return res.status(400).json({ message: 'Category already exists' });
    }

    const createdCategory = await prisma.category.create({
      data: {
        name,
        slug,
        section: resolvedSection,
        parentCategory: parentCategory || null,
        imageUrl: imageUrl || '',
        isActive: isActive !== undefined ? isActive : true,
        order: order !== undefined ? Number(order) : 0,
      }
    });
    res.status(201).json(createdCategory);
  } catch (error) {
    res.status(500).json({ message: 'Server Error creating category', error: error.message });
  }
};

const updateCategory = async (req, res) => {
  try {
    const { name, imageUrl, isActive, order, section, parentCategory } = req.body;
    const category = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    let nextName = category.name;
    let nextSlug = category.slug;
    if (name || section || parentCategory !== undefined) {
      const targetName = name || category.name;
      const targetSection = section || category.section;
      const targetParent = parentCategory !== undefined ? parentCategory : category.parentCategory;
      const baseSlug = targetName.toLowerCase().replace(/[\s_]/g, '-').replace(/[^\w-]+/g, '');
      nextSlug = (targetSection && (!targetParent || targetParent === ''))
        ? `${baseSlug}-${targetSection.toLowerCase()}`
        : baseSlug;
      nextName = targetName;
    }

    const updatedCategory = await prisma.category.update({
      where: { id: req.params.id },
      data: {
        name: nextName,
        slug: nextSlug,
        section: section !== undefined ? section : category.section,
        parentCategory: parentCategory !== undefined ? (parentCategory || null) : category.parentCategory,
        imageUrl: imageUrl !== undefined ? imageUrl : category.imageUrl,
        isActive: isActive !== undefined ? isActive : category.isActive,
        order: order !== undefined ? Number(order) : category.order,
      }
    });
    res.json(updatedCategory);
  } catch (error) {
    res.status(500).json({ message: 'Server Error updating category' });
  }
};

const deleteCategory = async (req, res) => {
  try {
    const category = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }
    await prisma.category.delete({ where: { id: req.params.id } });
    res.json({ message: 'Category removed' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error deleting category' });
  }
};

module.exports = {
  getCategories,
  getAdminCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
