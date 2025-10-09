// src/pages/Login.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, TextField, Typography, Paper, Alert } from '@mui/material';
import axios from 'axios';          // <-- use local axios here
import api from '../services/api';  // <-- keep for other places after login if you need

// A tiny axios client with NO interceptors (so no Authorization header is ever added)
const authApi = axios.create({
  baseURL: 'http://localhost:5002/api',
  // no interceptors here on purpose
});

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // optional: clear any stale token before a fresh login
    localStorage.removeItem('token');
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = 'auto'; };
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        email: String(email).toLowerCase().trim(),
        password: String(password)
      };

      // Important: use authApi (no Authorization header)
      const res = await authApi.post('/users/login', payload);

      // Expect { token, user }
      const token = res?.data?.token;
      if (!token) throw new Error('Missing token in response');

      localStorage.setItem('token', token);
      navigate('/invoices'); // redirect
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        (err?.response ? `${err.response.status} ${err.response.statusText}` : err.message) ||
        'Invalid credentials';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Optional helper to fill demo creds quickly
  const useDemo = () => {
    setEmail('admin@demo.com');
    setPassword('password123');
    setError('');
  };

  return (
    <Box sx={{
      minHeight: '100vh',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#e0f7fa',
      p: 2
    }}>
      <Paper sx={{ p: 5, maxWidth: 420, width: '100%', borderRadius: 3, boxShadow: 3 }}>
        <Typography variant="h4" align="center" gutterBottom>
          Welcome Back
        </Typography>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <form onSubmit={handleLogin}>
          <TextField
            label="Email"
            type="email"
            value={email}
            autoComplete="username"
            onChange={(e) => setEmail(e.target.value)}
            fullWidth
            required
            margin="normal"
          />
          <TextField
            label="Password"
            type="password"
            value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
            fullWidth
            required
            margin="normal"
          />

          <Button
            type="submit"
            variant="contained"
            color="primary"
            fullWidth
            disabled={loading}
            sx={{ mt: 3, py: 1.5 }}
          >
            {loading ? 'Signing in…' : 'Login'}
          </Button>
        </form>

        <Button onClick={useDemo} fullWidth sx={{ mt: 1.5 }}>
          Use demo credentials
        </Button>

        <Button onClick={() => navigate('/signup')} fullWidth sx={{ mt: 1 }}>
          Don&apos;t have an account? Sign Up
        </Button>
      </Paper>
    </Box>
  );
}
