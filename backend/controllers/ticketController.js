const prisma = require('../config/prisma');
const sendEmail = require('../utils/sendEmail');

const emitRealTimeUpdate = (req, roomId, event, data) => {
  const io = req.app.get('socketio');
  if (io) {
    io.to(roomId).emit(event, data);
  }
};

const ticketInclude = {
  user: { select: { id: true, name: true, email: true, avatar: true } },
  admin: { select: { id: true, name: true, email: true, avatar: true } },
};

const formatTicket = (ticket) => {
  if (!ticket) return null;
  const { user, admin, ...rest } = ticket;
  return {
    ...rest,
    userId: user || rest.userId,
    assignedAdmin: admin || rest.assignedAdmin,
  };
};

// @desc    Create a new support ticket
// @route   POST /api/tickets
// @access  Private (Customer)
const createTicket = async (req, res) => {
  const { subject, category, description, orderId, attachments, priority } = req.body;
  const userId = req.user.id;

  try {
    const ticket = await prisma.ticket.create({
      data: {
        userId,
        orderId: orderId || null,
        subject,
        category,
        description,
        attachments: attachments || [],
        priority: priority || 'Low',
        status: 'Open',
      },
    });

    // Notify Admins
    emitRealTimeUpdate(req, 'admin_tickets', 'ticket_created', ticket);

    // Send confirmation email
    await sendEmail({
      email: req.user.email,
      subject: `[Redsee Support] Ticket Created: #${ticket.id.toString().substring(0, 8)}`,
      message: `Hi ${req.user.name},\n\nYour support ticket has been created successfully.\n\nTicket ID: ${ticket.id}\nSubject: ${subject}\nCategory: ${category}\nDescription: ${description}\n\nOur team is reviewing your query and will respond shortly.\n\nBest regards,\nRedsee Support Team`,
    });

    res.status(201).json(ticket);
  } catch (error) {
    res.status(500).json({ message: 'Failed to create ticket', error: error.message });
  }
};

// @desc    Get tickets for logged-in customer
// @route   GET /api/tickets
// @access  Private (Customer)
const getCustomerTickets = async (req, res) => {
  try {
    const tickets = await prisma.ticket.findMany({
      where: { userId: req.user.id },
      orderBy: { updatedAt: 'desc' },
    });
    res.json(tickets);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch tickets', error: error.message });
  }
};

// @desc    Get ticket by ID
// @route   GET /api/tickets/:id
// @access  Private (Customer & Staff)
const getTicketById = async (req, res) => {
  try {
    const ticket = await prisma.ticket.findUnique({
      where: { id: req.params.id },
      include: ticketInclude,
    });

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const formatted = formatTicket(ticket);
    const ownerId = formatted.userId?.id || formatted.userId;
    const isOwner = ownerId.toString() === req.user.id.toString();
    const isStaff = ['admin', 'coadmin'].includes(req.user.role);

    if (!isOwner && !isStaff) {
      return res.status(403).json({ message: 'Not authorized to view this ticket' });
    }

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch ticket details', error: error.message });
  }
};

// @desc    Add a message to a ticket
// @route   POST /api/tickets/:id/messages
// @access  Private (Customer & Staff)
const addMessageToTicket = async (req, res) => {
  const { messageText, attachments } = req.body;
  const ticketId = req.params.id;

  try {
    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const isOwner = ticket.userId.toString() === req.user.id.toString();
    const isStaff = ['admin', 'coadmin'].includes(req.user.role);

    if (!isOwner && !isStaff) {
      return res.status(403).json({ message: 'Not authorized to send messages in this ticket' });
    }

    const senderRole = isStaff ? (req.user.role === 'admin' ? 'admin' : 'coadmin') : 'user';

    const newMessage = {
      senderId: req.user.id,
      senderName: req.user.name,
      senderRole,
      messageText,
      attachments: attachments || [],
      createdAt: new Date().toISOString(),
    };

    const existingMessages = Array.isArray(ticket.messages) ? ticket.messages : [];
    const data = {
      messages: [...existingMessages, newMessage],
      status: isStaff ? 'Pending' : 'Open',
    };
    if (isStaff) {
      data.assignedAdmin = req.user.id;
    }

    const updated = await prisma.ticket.update({
      where: { id: ticketId },
      data,
      include: ticketInclude,
    });

    const updatedTicket = formatTicket(updated);

    // Notify active ticket chat room
    emitRealTimeUpdate(req, `ticket_${ticketId}`, 'new_message', { ticket: updatedTicket, message: newMessage });
    emitRealTimeUpdate(req, 'admin_tickets', 'ticket_updated', updatedTicket);

    // Send notifications
    if (isStaff && updatedTicket.userId?.email) {
      await sendEmail({
        email: updatedTicket.userId.email,
        subject: `[Redsee Support] Update on Ticket #${ticketId.substring(0, 8)}`,
        message: `Hi ${updatedTicket.userId.name},\n\nAn agent has replied to your support ticket:\n\n"${messageText}"\n\nYou can log in and respond directly from your Support Dashboard.\n\nBest regards,\nRedsee Support Team`,
      });
    } else if (!isStaff) {
      emitRealTimeUpdate(req, 'admin_notifications', 'customer_message', {
        ticketId,
        subject: ticket.subject,
        messageText,
        senderName: req.user.name,
      });
    }

    res.json(updatedTicket);
  } catch (error) {
    res.status(500).json({ message: 'Failed to send message', error: error.message });
  }
};

// @desc    Close a ticket
// @route   PUT /api/tickets/:id/close
// @access  Private (Customer & Staff)
const closeTicket = async (req, res) => {
  try {
    const ticket = await prisma.ticket.findUnique({ where: { id: req.params.id } });
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const isOwner = ticket.userId.toString() === req.user.id.toString();
    const isStaff = ['admin', 'coadmin'].includes(req.user.role);

    if (!isOwner && !isStaff) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const updated = await prisma.ticket.update({
      where: { id: ticket.id },
      data: { status: 'Closed' },
      include: ticketInclude,
    });

    const updatedTicket = formatTicket(updated);

    emitRealTimeUpdate(req, `ticket_${ticket.id}`, 'ticket_closed', updatedTicket);
    emitRealTimeUpdate(req, 'admin_tickets', 'ticket_updated', updatedTicket);

    res.json(updatedTicket);
  } catch (error) {
    res.status(500).json({ message: 'Failed to close ticket', error: error.message });
  }
};

// @desc    Rate support experience
// @route   PUT /api/tickets/:id/rate
// @access  Private (Customer)
const rateSupportExperience = async (req, res) => {
  const { rating, feedback } = req.body;
  try {
    const ticket = await prisma.ticket.findUnique({ where: { id: req.params.id } });
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    if (ticket.userId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const ratingMessage = {
      senderId: req.user.id,
      senderName: req.user.name,
      senderRole: 'user',
      messageText: `[Customer rated support: ${rating}/5. Feedback: "${feedback || 'None'}"]`,
      createdAt: new Date().toISOString(),
    };

    const existingMessages = Array.isArray(ticket.messages) ? ticket.messages : [];
    const updated = await prisma.ticket.update({
      where: { id: ticket.id },
      data: { messages: [...existingMessages, ratingMessage] },
      include: ticketInclude,
    });

    const updatedTicket = formatTicket(updated);

    emitRealTimeUpdate(req, `ticket_${ticket.id}`, 'ticket_updated', updatedTicket);
    emitRealTimeUpdate(req, 'admin_tickets', 'ticket_updated', updatedTicket);

    res.json(updatedTicket);
  } catch (error) {
    res.status(500).json({ message: 'Failed to submit rating', error: error.message });
  }
};

// @desc    Get all tickets (Admin/Co-admin)
// @route   GET /api/admin/tickets
// @access  Private (Staff only)
const getAllTicketsAdmin = async (req, res) => {
  const { status, priority, search } = req.query;

  try {
    const where = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;

    if (search) {
      where.OR = [
        { subject: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { orderId: { contains: search, mode: 'insensitive' } },
      ];
    }

    const tickets = await prisma.ticket.findMany({
      where,
      include: ticketInclude,
      orderBy: { updatedAt: 'desc' },
    });

    res.json(tickets.map(formatTicket));
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch tickets', error: error.message });
  }
};

// @desc    Update ticket status, priority, or assignee
// @route   PUT /api/admin/tickets/:id
// @access  Private (Staff only)
const updateTicketAdmin = async (req, res) => {
  const { status, priority, assignedAdmin } = req.body;

  try {
    const ticket = await prisma.ticket.findUnique({ where: { id: req.params.id } });
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const data = {};
    if (status) data.status = status;
    if (priority) data.priority = priority;
    if (assignedAdmin) data.assignedAdmin = assignedAdmin;

    const updated = await prisma.ticket.update({
      where: { id: ticket.id },
      data,
      include: ticketInclude,
    });

    const updatedTicket = formatTicket(updated);

    emitRealTimeUpdate(req, `ticket_${ticket.id}`, 'ticket_updated', updatedTicket);
    emitRealTimeUpdate(req, 'admin_tickets', 'ticket_updated', updatedTicket);

    res.json(updatedTicket);
  } catch (error) {
    res.status(500).json({ message: 'Failed to update ticket', error: error.message });
  }
};

// @desc    Add an internal note
// @route   POST /api/admin/tickets/:id/notes
// @access  Private (Staff only)
const addInternalNote = async (req, res) => {
  const { note } = req.body;

  try {
    const ticket = await prisma.ticket.findUnique({ where: { id: req.params.id } });
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const existingNotes = Array.isArray(ticket.internalNotes) ? ticket.internalNotes : [];
    const updated = await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        internalNotes: [
          ...existingNotes,
          {
            note,
            adminName: req.user.name,
            createdAt: new Date().toISOString(),
          },
        ],
      },
      include: ticketInclude,
    });

    const updatedTicket = formatTicket(updated);

    // Notify admins of updated ticket notes
    emitRealTimeUpdate(req, 'admin_tickets', 'ticket_updated', updatedTicket);

    res.json(updatedTicket);
  } catch (error) {
    res.status(500).json({ message: 'Failed to add internal note', error: error.message });
  }
};

module.exports = {
  createTicket,
  getCustomerTickets,
  getTicketById,
  addMessageToTicket,
  closeTicket,
  rateSupportExperience,
  getAllTicketsAdmin,
  updateTicketAdmin,
  addInternalNote,
};
