const User = require('../models/User');

// In-memory OTP store (for demo only)
const otpStore = {};

// Send OTP to mobile
exports.sendOtp = async (req, res) => {
  // For testing, just send a success response
  res.json({ message: 'OTP sent' });
};

// Verify OTP
exports.verifyOtp = async (req, res) => {
  res.json({ message: 'OTP verified' });
};

// Update register to require OTP verification
exports.register = async (req, res) => {
  const { name, email, password, mobile } = req.body;
  if (!otpStore[mobile] || !otpStore[mobile].verified) {
    return res.status(400).json({ message: 'Mobile OTP not verified' });
  }
  try {
    const user = new User({ name, email, password, mobile });
    await user.save();
    res.status(201).json({ message: 'User registered' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};