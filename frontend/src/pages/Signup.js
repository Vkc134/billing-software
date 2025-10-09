import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, TextField, Typography, Paper, Alert } from '@mui/material';
import api from '../services/api';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  const handleSendOtp = async () => {
    setError('');
    setSuccess('');
    try {
      await api.post('/users/send-otp', { email });
      setOtpSent(true);
      setSuccess('OTP sent to your email');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send OTP');
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setSuccess('');
    try {
      await api.post('/users/verify-otp', { email, otp });
      setOtpVerified(true);
      setSuccess('OTP verified! You can now sign up.');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid OTP');
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!otpVerified) {
      setError('Please verify OTP before signing up.');
      return;
    }
    try {
      await api.post('/users/register', { name, email, password });
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#e0f7fa', p: 2 }}>
      <Paper sx={{ p: 5, maxWidth: 400, width: '100%', borderRadius: 3, boxShadow: 3 }}>
        <Typography variant="h4" align="center" gutterBottom>Sign Up</Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
        <form onSubmit={handleSignup}>
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} fullWidth required margin="normal" />
          <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth required margin="normal" />
          <TextField label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} fullWidth required margin="normal" />
          {!otpSent && (
            <Button variant="outlined" color="primary" fullWidth sx={{ mt: 2 }} onClick={handleSendOtp} disabled={!email}>
              Send OTP
            </Button>
          )}
          {otpSent && !otpVerified && (
            <>
              <TextField label="Enter OTP" value={otp} onChange={(e) => setOtp(e.target.value)} fullWidth required margin="normal" />
              <Button variant="outlined" color="primary" fullWidth sx={{ mt: 2 }} onClick={handleVerifyOtp} disabled={!otp}>
                Verify OTP
              </Button>
            </>
          )}
          <Button type="submit" variant="contained" color="primary" fullWidth sx={{ mt: 3, py: 1.5 }} disabled={!otpVerified}>
            Sign Up
          </Button>
        </form>
        <Button onClick={() => navigate('/login')} fullWidth sx={{ mt: 2 }}>Already have an account? Login</Button>
      </Paper>
    </Box>
  );
}
