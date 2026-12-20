const prisma = require('../config/prisma');
const { sendUserPushNotification } = require('../utils/pushService');

const getEvents = async (req, res) => {
  try {
    const events = await prisma.event.findMany({
      where: { isActive: true },
      orderBy: { date: 'asc' }
    });
    res.json(events);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

const getAdminEvents = async (req, res) => {
  try {
    const events = await prisma.event.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json(events);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

const createEvent = async (req, res) => {
  try {
    const { title, description, imageUrl, date, link, isActive } = req.body;
    const createdEvent = await prisma.event.create({
      data: {
        title,
        description,
        imageUrl: imageUrl || '',
        date: new Date(date),
        link: link || '',
        isActive: isActive !== undefined ? isActive : true,
      }
    });
    if (createdEvent.isActive) {
      sendUserPushNotification({
        title: `New Event: ${createdEvent.title}`,
        body: createdEvent.description || 'Tap to check out the latest drop event on REDSEE STORE.',
        url: createdEvent.link || '/shop',
        tag: `event-${createdEvent.id}`,
      }).catch((err) => console.error('User event push error:', err.message));
    }

    res.status(201).json(createdEvent);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

const updateEvent = async (req, res) => {
  try {
    const { title, description, imageUrl, date, link, isActive } = req.body;
    const event = await prisma.event.findUnique({ where: { id: req.params.id } });
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    const updatedEvent = await prisma.event.update({
      where: { id: req.params.id },
      data: {
        title: title || event.title,
        description: description || event.description,
        imageUrl: imageUrl !== undefined ? imageUrl : event.imageUrl,
        date: date ? new Date(date) : event.date,
        link: link !== undefined ? link : event.link,
        isActive: isActive !== undefined ? isActive : event.isActive,
      }
    });
    res.json(updatedEvent);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

const deleteEvent = async (req, res) => {
  try {
    const event = await prisma.event.findUnique({ where: { id: req.params.id } });
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    await prisma.event.delete({ where: { id: req.params.id } });
    res.json({ message: 'Event removed' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

module.exports = {
  getEvents,
  getAdminEvents,
  createEvent,
  updateEvent,
  deleteEvent,
};
