const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const morgan = require('morgan');
const prisma = require('./config/prisma');

dotenv.config();

const app = express();

// Middleware
const cookieParser = require('cookie-parser');

const defaultAllowedOrigins = [
  'https://www.redseestore.com',
  'https://redseestore.com',
  'http://localhost:3000',
  'http://localhost:3001',
];
const extraOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const allowedOrigins = [...new Set([...defaultAllowedOrigins, ...extraOrigins])];

const corsOriginHandler = (origin, callback) => {
  // Allow non-browser requests (curl, healthchecks, Razorpay webhooks) with no Origin header
  if (!origin) return callback(null, true);
  if (
    allowedOrigins.includes(origin) ||
    /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.amplifyapp\.com$/i.test(origin)
  ) {
    return callback(null, true);
  }
  console.warn('[CORS] Blocked origin:', origin);
  return callback(new Error(`Origin ${origin} not allowed by CORS`));
};

app.use(cors({
  origin: corsOriginHandler,
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());
app.use(morgan('dev'));

// PostgreSQL / Prisma Connection Cache
let dbConnected = false;
let seedPromise = null;
const connectDB = async () => {
    if (!dbConnected) {
        await prisma.$connect();
        dbConnected = true;
        console.log('PostgreSQL Connected (Prisma)');
    }
    if (!seedPromise) {
        const seedAdmin = require('./utils/seedAdmin');
        seedPromise = seedAdmin().catch((err) => console.error('Seed warning:', err.message));
    }
    await seedPromise;
    return prisma;
};

// Middleware to ensure DB connection before handling routes
app.use(async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        console.error('PostgreSQL connection error:', err);
        res.status(500).json({ message: 'Database Connection Failed', error: err.message });
    }
});

// Routes
const productRoutes = require('./routes/productRoutes');
const userRoutes = require('./routes/userRoutes');
const orderRoutes = require('./routes/orderRoutes');
const adminRoutes = require('./routes/adminRoutes');
const authRoutes = require('./routes/authRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const bannerRoutes = require('./routes/bannerRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const homepageRoutes = require('./routes/homepageRoutes');
const eventRoutes = require('./routes/eventRoutes');
const lookbookRoutes = require('./routes/lookbookRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const paymentRoutes = require('./routes/paymentRoutes');

app.use('/api/products', productRoutes);
app.use('/api/users', userRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/banners', bannerRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/homepage', homepageRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/studio', lookbookRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/payment', paymentRoutes);

app.get('/', (req, res) => {
    res.send('Redsee API is running (PostgreSQL)');
});

// Error Handling Middleware
app.use((err, req, res, next) => {
    const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    res.status(statusCode).json({
        message: err.message,
        stack: process.env.NODE_ENV === 'production' ? null : err.stack,
    });
});

const PORT = process.env.PORT || 5000;

// Socket.IO Wrap for local / non-serverless server execution
const http = require('http');
const { Server } = require('socket.io');

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: corsOriginHandler,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  },
});

app.set('socketio', io);

io.on('connection', (socket) => {
  console.log('Socket user connected:', socket.id);

  socket.on('join_room', (roomId) => {
    socket.join(roomId);
  });

  socket.on('leave_room', (roomId) => {
    socket.leave(roomId);
  });

  socket.on('disconnect', () => {
    console.log('Socket user disconnected:', socket.id);
  });
});

// Serverless Functions (Vercel / AWS Lambda) export the app; Render & local dev listen on PORT
if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = app;
