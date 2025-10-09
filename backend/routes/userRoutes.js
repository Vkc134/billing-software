const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');

// OTP endpoints
router.post('/send-otp', userController.sendOtp);
router.post('/verify-otp', userController.verifyOtp);

// ...other user routes...

module.exports = router;