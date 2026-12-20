const prisma = require('../config/prisma');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const admin = require('firebase-admin');
const crypto = require('crypto');
const sendEmail = require('../utils/sendEmail');

// Initialize Firebase Admin (Only works if credentials are provided in env)
try {
  if (
    !admin.apps.length &&
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    const privateKey = process.env.FIREBASE_PRIVATE_KEY
      .replace(/^["']|["']$/g, '')
      .replace(/\\n/g, '\n');
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID.trim(),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL.trim(),
        privateKey,
      }),
    });
    console.log('Firebase Admin initialized for project:', process.env.FIREBASE_PROJECT_ID.trim());
  }
} catch (error) {
  console.error('Firebase Admin initialization failed:', error.code || error.message);
}

// Shared helper to verify Firebase ID tokens and log the real failure reason safely
const verifyFirebaseToken = async (idToken, routeName) => {
  if (!idToken || typeof idToken !== 'string') {
    console.error(`[Firebase Auth] Missing or invalid idToken in ${routeName}`);
    const err = new Error('Missing Firebase ID token');
    err.statusCode = 401;
    throw err;
  }
  try {
    return await admin.auth().verifyIdToken(idToken);
  } catch (verifyError) {
    console.error('[Firebase Auth] Token verification failed:', {
      route: routeName,
      code: verifyError.code || 'unknown',
      message: verifyError.message,
      configuredProjectId: process.env.FIREBASE_PROJECT_ID ? process.env.FIREBASE_PROJECT_ID.trim() : 'unset',
    });
    const err = new Error(verifyError.message || 'Token verification failed');
    err.code = verifyError.code;
    err.statusCode = 401;
    throw err;
  }
};

const generateTokenAndSetCookie = (res, userId) => {
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET || 'fallback_secret', {
    expiresIn: '30d',
  });

  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('jwt', token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  return token;
};

const googleLogin = async (req, res) => {
  const { idToken } = req.body;

  try {
    if (admin.apps.length === 0) {
      return res.status(500).json({ message: 'Google sign-in is not configured on the server.' });
    }

    let decodedToken;
    try {
      decodedToken = await verifyFirebaseToken(idToken, 'googleLogin');
    } catch (verifyError) {
      return res.status(401).json({
        message: 'Token verification failed',
        code: verifyError.code || undefined,
        error: verifyError.message,
      });
    }

    const email = String(decodedToken.email || '').trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return res.status(200).json({
        isNewUser: true,
        email,
        name: decodedToken.name || 'Google User',
        avatar: decodedToken.picture || ''
      });
    }

    const token = generateTokenAndSetCookie(res, user.id);
    res.json({
      _id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      permissions: user.permissions,
      avatar: user.avatar,
      hasPassword: user.hasPassword || false,
      token,
    });
  } catch (error) {
    console.error('googleLogin error:', error);
    res.status(500).json({ message: 'Unable to sign in right now.' });
  }
};

const phoneLogin = async (req, res) => {
  const { idToken } = req.body;

  try {
    if (admin.apps.length === 0) {
      return res.status(500).json({ message: 'Phone sign-in is not configured on the server.' });
    }

    let decodedToken;
    try {
      decodedToken = await verifyFirebaseToken(idToken, 'phoneLogin');
    } catch (verifyError) {
      return res.status(401).json({
        message: 'Token verification failed',
        code: verifyError.code || undefined,
        error: verifyError.message,
      });
    }

    const phone = decodedToken.phone_number;
    let user = await prisma.user.findUnique({ where: { phone } });

    if (!user) {
      user = await prisma.user.create({
        data: {
          name: 'Mobile User',
          phone,
          authProvider: 'phone',
          isVerified: true,
        }
      });
    }

    const token = generateTokenAndSetCookie(res, user.id);
    res.json({
      _id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      permissions: user.permissions,
      token,
    });
  } catch (error) {
    console.error('phoneLogin error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const googleSignup = async (req, res) => {
  const { idToken, email, name, avatar, phone, gender } = req.body;

  try {
    if (admin.apps.length === 0) {
      return res.status(500).json({ message: 'Google sign-in is not configured on the server.' });
    }

    let decodedToken;
    try {
      decodedToken = await verifyFirebaseToken(idToken, 'googleSignup');
    } catch (verifyError) {
      return res.status(401).json({
        message: 'Token verification failed',
        code: verifyError.code || undefined,
        error: verifyError.message,
      });
    }

    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (String(decodedToken.email || '').trim().toLowerCase() !== normalizedEmail) {
      return res.status(401).json({ message: 'Invalid token email payload' });
    }

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(400).json({ message: 'User already exists' });
    }

    let role = 'user';
    if (normalizedEmail === 'sudhanshu@redsee.com') role = 'admin';
    else if (normalizedEmail === 'staff@redsee.com') role = 'coadmin';

    const user = await prisma.user.create({
      data: {
        firebaseUid: decodedToken.uid,
        name,
        email: normalizedEmail,
        phone: phone || null,
        gender: gender || null,
        authProvider: 'google',
        avatar: avatar || null,
        role,
        isVerified: true,
        hasPassword: false,
      }
    });

    const token = generateTokenAndSetCookie(res, user.id);
    res.status(201).json({
      _id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      gender: user.gender,
      role: user.role,
      permissions: user.permissions,
      avatar: user.avatar,
      hasPassword: false,
      token,
    });
  } catch (error) {
    console.error('googleSignup error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const sendPasswordOtp = async (req, res) => {
  const { password } = req.body;
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');
    const otpExpire = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        tempPassword: hashedPassword,
        emailOtp: hashedOtp,
        otpExpire,
      }
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n\n=== PASSWORD SETUP OTP FOR ${user.email} IS: ${otp} ===\n\n`);
    }

    await sendEmail({
      email: user.email,
      subject: 'Redsee - Password Setup Verification Code',
      message: `Your verification code to set a password for your Redsee account is: ${otp}\nThis code will expire in 10 minutes.`,
    });

    res.status(200).json({ message: 'Verification OTP sent to your email' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const verifyPasswordSetup = async (req, res) => {
  const { otp } = req.body;
  try {
    const cleanOtp = String(otp || '').trim();
    const hashedOtp = crypto.createHash('sha256').update(cleanOtp).digest('hex');

    const user = await prisma.user.findFirst({
      where: {
        id: req.user.id,
        emailOtp: hashedOtp,
        otpExpire: { gt: new Date() },
      }
    });

    if (!user) return res.status(400).json({ message: 'Invalid or expired OTP' });

    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: user.tempPassword,
        hasPassword: true,
        tempPassword: null,
        emailOtp: null,
        otpExpire: null,
      }
    });

    res.status(200).json({ message: 'Password updated successfully', hasPassword: true });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const sendEmailOtp = async (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }

  try {
    const normalizedEmail = String(email).trim().toLowerCase();
    let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (user && user.isVerified) {
      return res.status(400).json({ message: 'User already exists and is verified' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');
    const otpExpire = new Date(Date.now() + 10 * 60 * 1000);

    let role = 'user';
    if (normalizedEmail === 'sudhanshu@redsee.com') role = 'admin';
    else if (normalizedEmail === 'staff@redsee.com') role = 'coadmin';

    if (user) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          name: String(name).trim(),
          password: hashedPassword,
          emailOtp: hashedOtp,
          otpExpire,
          role,
        }
      });
    } else {
      user = await prisma.user.create({
        data: {
          name: String(name).trim(),
          email: normalizedEmail,
          password: hashedPassword,
          authProvider: 'email',
          isVerified: false,
          emailOtp: hashedOtp,
          otpExpire,
          role,
          hasPassword: true
        }
      });
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n\n=== OTP FOR ${normalizedEmail} IS: ${otp} ===\n\n`);
    }

    await sendEmail({
      email: user.email,
      subject: 'Redsee - Email Verification Code',
      message: `Your Redsee verification code is: ${otp}\nThis code will expire in 10 minutes.`,
    });

    res.status(200).json({ message: 'OTP sent to email' });
  } catch (error) {
    console.error('sendEmailOtp error:', error);
    res.status(500).json({ message: error.message || 'Unable to send OTP right now' });
  }
};

const verifyEmailOtp = async (req, res) => {
  const { email, otp } = req.body || {};

  if (!email || !otp) {
    return res.status(400).json({ message: 'Email and OTP are required' });
  }

  try {
    const normalizedEmail = String(email).trim().toLowerCase();
    const cleanOtp = String(otp).trim();
    const hashedOtp = crypto.createHash('sha256').update(cleanOtp).digest('hex');

    const user = await prisma.user.findFirst({
      where: {
        email: normalizedEmail,
        emailOtp: hashedOtp,
        otpExpire: { gt: new Date() },
      }
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        isVerified: true,
        emailOtp: null,
        otpExpire: null,
      }
    });

    const token = generateTokenAndSetCookie(res, user.id);
    res.status(200).json({
      _id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      permissions: user.permissions,
      hasPassword: user.hasPassword || false,
      token,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const login = async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: 'Please enter both email and password' });
  }

  try {
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (user && !user.isVerified && user.authProvider === 'email') {
      return res.status(401).json({ message: 'Please verify your email first before logging in' });
    }

    if (user && user.password && (await bcrypt.compare(password, user.password))) {
      const token = generateTokenAndSetCookie(res, user.id);
      res.json({
        _id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: user.permissions,
        avatar: user.avatar,
        hasPassword: user.hasPassword || false,
        token,
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (err) {
    console.error('Login Error:', err);
    res.status(500).json({ message: 'Unable to sign in right now. Please try again.' });
  }
};

const logout = (req, res) => {
  res.cookie('jwt', '', {
    httpOnly: true,
    expires: new Date(0),
  });
  res.status(200).json({ message: 'Logged out successfully' });
};

module.exports = {
  googleLogin,
  googleSignup,
  phoneLogin,
  sendEmailOtp,
  verifyEmailOtp,
  login,
  logout,
  sendPasswordOtp,
  verifyPasswordSetup
};
