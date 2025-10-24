import express from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import User from '../models/userModel.js';

dotenv.config();
const router = express.Router();

const toEmail = (v) => String(v || '').toLowerCase().trim();
// sign token will include id and role
const signToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });

// ... (OTP store etc - keep unchanged) ...

/* ================= REGISTER ================= */
router.post('/register', async (req, res) => {
  try {
    let { name, email, password, role } = req.body || {};
    if (!name || !email || !password)
      return res.status(400).json({ message: 'Name, email, password are required' });

    email = toEmail(email);

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: 'User already exists' });

    // allow optional role only if you want (be careful allowing role from client in prod)
    const user = await User.create({
      name: String(name).trim(),
      email,
      password,
      role: role && role === 'admin' ? 'admin' : 'user'
    });

    const token = signToken(user._id, user.role);

    return res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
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

    const token = signToken(user._id, user.role);
    return res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// ... keep send-otp, verify-otp, dev-reset as-is ...
export default router;
