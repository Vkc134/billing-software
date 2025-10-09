import express from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import User from '../models/userModel.js';

dotenv.config();
const router = express.Router();

const toEmail = (v) => String(v || '').toLowerCase().trim();
const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });

// ---- OTP store (in-memory) ----
const OTP_TTL_MS = 5 * 60 * 1000;   // 5 min
const OTP_COOLDOWN_MS = 60 * 1000;  // 1 min between sends
const otpStore = new Map();         // email -> { otp, expiresAt, lastSentAt }

const maskEmail = (email) => {
  const [u, d] = email.split('@');
  if (!d) return email;
  const m = u.length <= 2 ? u[0] + '*' : u[0] + '*'.repeat(u.length - 2) + u.slice(-1);
  return `${m}@${d}`;
};

const makeTransporter = () =>
  nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }, // App Password (no spaces)
    pool: true,
    maxConnections: 3,
    maxMessages: 100,
    connectionTimeout: 10000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
  });

/* ================= REGISTER ================= */
router.post('/register', async (req, res) => {
  try {
    let { name, email, password } = req.body || {};
    if (!name || !email || !password)
      return res.status(400).json({ message: 'Name, email, password are required' });

    email = toEmail(email);

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: 'User already exists' });

    // Plain password; model pre-save hook hashes it
    const user = await User.create({ name: String(name).trim(), email, password });
    const token = signToken(user._id);

    return res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

/* ================= LOGIN ================= */
router.post('/login', async (req, res) => {
  try {
    let { email, password } = req.body || {};
    if (!email || !password)
      return res.status(400).json({ message: 'Email and password are required' });

    email = toEmail(email);

    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = signToken(user._id);
    return res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ================= SEND OTP ================= */
router.post('/send-otp', async (req, res) => {
  try {
    const email = toEmail(req.body.email);
    if (!email) return res.status(400).json({ message: 'Email required' });

    const rec = otpStore.get(email);
    const now = Date.now();
    if (rec && now - (rec.lastSentAt || 0) < OTP_COOLDOWN_MS) {
      const wait = Math.ceil((OTP_COOLDOWN_MS - (now - rec.lastSentAt)) / 1000);
      return res.status(429).json({ message: `Please wait ${wait}s before requesting another OTP.` });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(email, { otp, expiresAt: now + OTP_TTL_MS, lastSentAt: now });

    // DEV mode: skip email and return OTP
    if (process.env.OTP_DEV_MODE === 'true') {
      if (process.env.NODE_ENV !== 'production') console.log('DEV OTP:', { email, otp });
      return res.json({
        message: `OTP (dev mode) generated for ${maskEmail(email)}`,
        otp,
        expiresInSec: Math.floor(OTP_TTL_MS / 1000),
      });
    }

    // PROD/email mode
    const transporter = makeTransporter();
    const info = await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Your OTP Code',
      text: `Your OTP is: ${otp}. It expires in 5 minutes.`,
      html: `<div style="font-family:system-ui">
               <p>Your OTP is:</p>
               <p style="font-size:24px;font-weight:700;letter-spacing:3px">${otp}</p>
               <p>It expires in <b>5 minutes</b>.</p>
             </div>`,
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log('OTP sent:', { email, messageId: info.messageId });
    }
    return res.json({ message: `OTP sent to ${maskEmail(email)}`, expiresInSec: Math.floor(OTP_TTL_MS / 1000) });
  } catch (err) {
    console.error('send-otp error:', err);
    return res.status(500).json({
      message: 'Failed to send OTP. For development, set OTP_DEV_MODE=true to bypass email.',
      detail: process.env.NODE_ENV !== 'production' ? err.message : undefined,
    });
  }
});

/* ================= VERIFY OTP ================= */
router.post('/verify-otp', (req, res) => {
  const email = toEmail(req.body.email);
  const otp = String(req.body.otp || '').trim();
  if (!email || !otp) return res.status(400).json({ message: 'Email and OTP required' });

  const rec = otpStore.get(email);
  if (!rec) return res.status(400).json({ message: 'Please request a new OTP' });

  const now = Date.now();
  if (now > rec.expiresAt) {
    otpStore.delete(email);
    return res.status(400).json({ message: 'OTP expired. Please request a new one.' });
  }

  if (otp !== rec.otp) return res.status(400).json({ message: 'Invalid OTP' });

  otpStore.delete(email);
  return res.json({ message: 'OTP verified' });
});

/* ============= DEV ONLY: RESET PASSWORD (TEMPORARY) ============= */
router.post('/dev-reset', async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ message: 'Not available in production' });
    }
    const email = toEmail(req.body.email);
    const newPassword = String(req.body.newPassword || '').trim();
    if (!email || !newPassword) return res.status(400).json({ message: 'Email and newPassword required' });

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.password = newPassword; // plain; model pre-save will hash
    await user.save();

    return res.json({ message: `Password reset for ${email}` });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

export default router;
