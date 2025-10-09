import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { Button, Box } from '@mui/material';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Invoices from './pages/Invoices';
import Expenses from './pages/Expenses';
import Customers from './pages/Customers';
import Suppliers from './pages/Suppliers';
import Reports from './pages/Reports';

// 🔒 Route Protection Component
function PrivateRoute({ children }) {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to="/" replace />;
}

// Layout with conditional Navbar
function Layout() {
  const location = useLocation();
  const hideNav = location.pathname === '/'; // hide navbar on login page

  const handleLogout = () => {
    localStorage.removeItem('token');
    window.location.href = '/'; // redirect to login
  };

  return (
    <Box sx={{ p: 2 }}>
      {!hideNav && (
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <Button component={Link} to="/dashboard" variant="contained" color="primary">Dashboard</Button>
          <Button component={Link} to="/products" variant="contained" color="primary">Products</Button>
          <Button component={Link} to="/invoices" variant="contained" color="primary">Invoices</Button>
          <Button component={Link} to="/expenses" variant="contained" color="primary">Expenses</Button>
          <Button component={Link} to="/customers" variant="contained" color="primary">Customers</Button>
          <Button component={Link} to="/suppliers" variant="contained" color="primary">Suppliers</Button>
          <Button component={Link} to="/reports" variant="contained" color="primary">Reports</Button>
          <Button onClick={handleLogout} variant="outlined" color="error">Logout</Button>
        </Box>
      )}

      <Routes>
        {/* Public route */}
        <Route path="/" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Protected routes */}
        <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
        <Route path="/products" element={<PrivateRoute><Products /></PrivateRoute>} />
        <Route path="/invoices" element={<PrivateRoute><Invoices /></PrivateRoute>} />
        <Route path="/expenses" element={<PrivateRoute><Expenses /></PrivateRoute>} />
        <Route path="/customers" element={<PrivateRoute><Customers /></PrivateRoute>} />
        <Route path="/suppliers" element={<PrivateRoute><Suppliers /></PrivateRoute>} />
        <Route path="/reports" element={<PrivateRoute><Reports /></PrivateRoute>} />
      </Routes>
    </Box>
  );
}

export default function App() {
  return (
    <Router>
      <Layout />
    </Router>
  );
}
