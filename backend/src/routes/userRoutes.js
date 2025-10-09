import express from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import User from '../models/userModel.js';

dotenv.config();
const router = express.Router();

// --- helpers ---
const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });

// In-memory OTP store (dev/demo only)
const otpStore = Object.create(null);

// Gmail transporter (EMAIL_PASS must be your app password WITHOUT spaces)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
});

// --- Register ---
router.post('/register', async (req, res) => {
  try {
    let { name, email, password } = req.body || {};
    if (!name || !email || !password)
      return res.status(400).json({ message: 'Name, email, password are required' });

    email = String(email).toLowerCase().trim();

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: 'User already exists' });

    const user = await User.create({ name: String(name).trim(), email, password }); // plain password; pre-save hashes
    const token = signToken(user._id);

    return res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

// --- Login ---
router.post('/login', async (req, res) => {
  try {
    let { email, password } = req.body || {};
    if (!email || !password)
      return res.status(400).json({ message: 'Email and password are required' });

    email = String(email).toLowerCase().trim();

    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = signToken(user._id);
    return res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// --- Send OTP ---
router.post('/send-otp', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    if (!email) return res.status(400).json({ message: 'Email required' });

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore[email] = otp;

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Your OTP Code',
      text: `Your OTP is: ${otp}`,
    });

    return res.json({ message: 'OTP sent to email' });
  } catch (err) {
    console.error('Email error:', err.message);
    return res.status(500).json({ message: 'Failed to send OTP' });
  }
});

// --- Verify OTP ---
router.post('/verify-otp', (req, res) => {
  const email = String(req.body.email || '').toLowerCase().trim();
  const otp = String(req.body.otp || '').trim();
  if (!email || !otp) return res.status(400).json({ message: 'Email and OTP required' });

  if (otpStore[email] && otpStore[email] === otp) {
    delete otpStore[email];
    return res.json({ message: 'OTP verified' });
  }
  return res.status(400).json({ message: 'Invalid OTP' });
});

// --- Change password ---
router.post('/change-password', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const { currentPassword, newPassword } = req.body || {};
    if (!email || !currentPassword || !newPassword) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(currentPassword))) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }

    user.password = String(newPassword); // plain; pre-save hook will hash
    await user.save();
    return res.json({ message: 'Password changed successfully' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

export default router;
