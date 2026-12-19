const prisma = require('../config/prisma');

const getLookbook = async (req, res) => {
  try {
    const items = await prisma.lookbook.findMany({
      where: { isActive: true },
      orderBy: { order: 'asc' }
    });
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching lookbook' });
  }
};

const getAllLookbookItems = async (req, res) => {
  try {
    const items = await prisma.lookbook.findMany({
      orderBy: { order: 'asc' }
    });
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching all lookbook items' });
  }
};

const createLookbookItem = async (req, res) => {
  try {
    const { imageUrl, chapter, title, span, isActive, order } = req.body;
    if (!imageUrl || !chapter || !title) {
      return res.status(400).json({ message: 'imageUrl, chapter and title are required' });
    }

    const createdItem = await prisma.lookbook.create({
      data: {
        imageUrl,
        chapter,
        title,
        span: span || 'col-span-1 row-span-1 md:h-[217px]',
        isActive: isActive !== undefined ? isActive : true,
        order: order !== undefined ? Number(order) : 0,
      }
    });
    res.status(201).json(createdItem);
  } catch (error) {
    res.status(500).json({ message: 'Server Error creating lookbook item', error: error.message });
  }
};

const updateLookbookItem = async (req, res) => {
  try {
    const { imageUrl, chapter, title, span, isActive, order } = req.body;
    const item = await prisma.lookbook.findUnique({ where: { id: req.params.id } });
    if (!item) {
      return res.status(404).json({ message: 'Lookbook item not found' });
    }

    const updatedItem = await prisma.lookbook.update({
      where: { id: req.params.id },
      data: {
        imageUrl: imageUrl !== undefined ? imageUrl : item.imageUrl,
        chapter: chapter !== undefined ? chapter : item.chapter,
        title: title !== undefined ? title : item.title,
        span: span !== undefined ? span : item.span,
        isActive: isActive !== undefined ? isActive : item.isActive,
        order: order !== undefined ? Number(order) : item.order,
      }
    });
    res.json(updatedItem);
  } catch (error) {
    res.status(500).json({ message: 'Server Error updating lookbook item', error: error.message });
  }
};

const deleteLookbookItem = async (req, res) => {
  try {
    const item = await prisma.lookbook.findUnique({ where: { id: req.params.id } });
    if (!item) {
      return res.status(404).json({ message: 'Lookbook item not found' });
    }
    await prisma.lookbook.delete({ where: { id: req.params.id } });
    res.json({ message: 'Lookbook item removed' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error deleting lookbook item', error: error.message });
  }
};

module.exports = {
  getLookbook,
  getAllLookbookItems,
  createLookbookItem,
  updateLookbookItem,
  deleteLookbookItem,
};
