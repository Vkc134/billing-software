import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import {
  Button, Box, AppBar, Toolbar, Typography, IconButton, Drawer, List,
  ListItem, ListItemButton, ListItemIcon, ListItemText, useMediaQuery,
  useTheme, Container, Fade, Avatar
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import DashboardIcon from '@mui/icons-material/Dashboard';
import InventoryIcon from '@mui/icons-material/Inventory';
import ReceiptIcon from '@mui/icons-material/Receipt';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import PeopleIcon from '@mui/icons-material/People';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import AssessmentIcon from '@mui/icons-material/Assessment';
import LogoutIcon from '@mui/icons-material/Logout';
import Fab from '@mui/material/Fab';
import Zoom from '@mui/material/Zoom';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Invoices from './pages/Invoices';
import Expenses from './pages/Expenses';
import Customers from './pages/Customers';
import Suppliers from './pages/Suppliers';
import Reports from './pages/Reports';

function PrivateRoute({ children }) {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to="/" replace />;
}

const navItems = [
  { label: 'Dashboard', path: '/dashboard', icon: <DashboardIcon /> },
  { label: 'Products', path: '/products', icon: <InventoryIcon /> },
  { label: 'Invoices', path: '/invoices', icon: <ReceiptIcon /> },
  { label: 'Expenses', path: '/expenses', icon: <AccountBalanceWalletIcon /> },
  { label: 'Customers', path: '/customers', icon: <PeopleIcon /> },
  { label: 'Suppliers', path: '/suppliers', icon: <LocalShippingIcon /> },
  { label: 'Reports', path: '/reports', icon: <AssessmentIcon /> },
];

function Layout() {
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [navVisible, setNavVisible] = React.useState(false);
  const hideNav = location.pathname === '/' || location.pathname === '/signup';

  React.useEffect(() => {
    const handleKeyPress = (e) => {
      if (e.key === 'F12') {
        e.preventDefault();
        setNavVisible(!navVisible);
      }
    };
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [navVisible]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    window.location.href = '/';
  };

  const toggleDrawer = () => setDrawerOpen(!drawerOpen);

  const toggleNav = () => setNavVisible(!navVisible);

  const drawer = (
    <Box sx={{ width: 260, pt: 2 }}>
      <Box sx={{ px: 3, pb: 2 }}>
        <Typography variant="h6" fontWeight={700} sx={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          IMS
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Inventory Management
        </Typography>
      </Box>
      <List>
        {navItems.map((item) => (
          <ListItem key={item.path} disablePadding>
            <ListItemButton
              component={Link}
              to={item.path}
              onClick={isMobile ? toggleDrawer : undefined}
              selected={location.pathname === item.path}
              sx={{
                mx: 1,
                borderRadius: 2,
                mb: 0.5,
                '&.Mui-selected': {
                  bgcolor: 'primary.main',
                  color: 'white',
                  '&:hover': { bgcolor: 'primary.dark' },
                  '& .MuiListItemIcon-root': { color: 'white' }
                }
              }}
            >
              <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          </ListItem>
        ))}
        <ListItem disablePadding sx={{ mt: 2 }}>
          <ListItemButton
            onClick={handleLogout}
            sx={{
              mx: 1,
              borderRadius: 2,
              color: 'error.main',
              '&:hover': { bgcolor: 'error.lighter' }
            }}
          >
            <ListItemIcon sx={{ minWidth: 40, color: 'error.main' }}>
              <LogoutIcon />
            </ListItemIcon>
            <ListItemText primary="Logout" />
          </ListItemButton>
        </ListItem>
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#f5f7fa' }}>
      {!hideNav && navVisible && (
        <>
          <AppBar
            position="fixed"
            sx={{
              zIndex: theme.zIndex.drawer + 1,
              bgcolor: 'white',
              color: 'text.primary',
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)'
            }}
          >
            <Toolbar>
              {isMobile && (
                <IconButton
                  color="inherit"
                  edge="start"
                  onClick={toggleDrawer}
                  sx={{ mr: 2 }}
                >
                  <MenuIcon />
                </IconButton>
              )}
              <Typography variant="h6" fontWeight={700} sx={{ flexGrow: 1 }}>
                Inventory Management System
              </Typography>
              <Avatar sx={{ bgcolor: 'primary.main', width: 36, height: 36 }}>
                {localStorage.getItem('userName')?.charAt(0)?.toUpperCase() || 'U'}
              </Avatar>
            </Toolbar>
          </AppBar>

          {isMobile ? (
            <Drawer
              anchor="left"
              open={drawerOpen}
              onClose={toggleDrawer}
              ModalProps={{ keepMounted: true }}
            >
              {drawer}
            </Drawer>
          ) : (
            <Drawer
              variant="permanent"
              sx={{
                width: 260,
                flexShrink: 0,
                '& .MuiDrawer-paper': {
                  width: 260,
                  boxSizing: 'border-box',
                  borderRight: '1px solid rgba(0,0,0,0.08)',
                  bgcolor: 'white'
                }
              }}
            >
              <Toolbar />
              {drawer}
            </Drawer>
          )}
        </>
      )}

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: hideNav ? 0 : (navVisible ? 3 : 0),
          mt: hideNav ? 0 : (navVisible ? 8 : 0),
          width: hideNav ? '100%' : (navVisible ? { xs: '100%', md: `calc(100% - 260px)` } : '100%')
        }}
      >
        <Fade in timeout={300}>
          <div>
            <Routes>
              <Route path="/" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
              <Route path="/products" element={<PrivateRoute><Products /></PrivateRoute>} />
              <Route path="/invoices" element={<PrivateRoute><Invoices /></PrivateRoute>} />
              <Route path="/expenses" element={<PrivateRoute><Expenses /></PrivateRoute>} />
              <Route path="/customers" element={<PrivateRoute><Customers /></PrivateRoute>} />
              <Route path="/suppliers" element={<PrivateRoute><Suppliers /></PrivateRoute>} />
              <Route path="/reports" element={<PrivateRoute><Reports /></PrivateRoute>} />
            </Routes>
          </div>
        </Fade>
      </Box>

      {!hideNav && (
        <Zoom in={!navVisible} timeout={300}>
          <Fab
            color="primary"
            onClick={toggleNav}
            sx={{
              position: 'fixed',
              bottom: 24,
              left: 24,
              zIndex: theme.zIndex.drawer + 2,
              boxShadow: 4,
              '&:hover': {
                boxShadow: 6
              }
            }}
          >
            <MenuIcon />
          </Fab>
        </Zoom>
      )}

      {!hideNav && navVisible && (
        <Zoom in={navVisible} timeout={300}>
          <Fab
            color="primary"
            onClick={toggleNav}
            sx={{
              position: 'fixed',
              bottom: 24,
              left: 284,
              zIndex: theme.zIndex.drawer + 2,
              boxShadow: 4,
              '&:hover': {
                boxShadow: 6
              }
            }}
          >
            <CloseIcon />
          </Fab>
        </Zoom>
      )}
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
