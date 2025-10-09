// src/pages/Suppliers.jsx
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import api from '../services/api';
import {
  Alert, Box, Button, Card, CardContent, Chip, Container, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, IconButton, InputAdornment, LinearProgress,
  Paper, Snackbar, Stack, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import RefreshIcon from '@mui/icons-material/Refresh';

export default function Suppliers() {
  // ===== Suppliers state =====
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' });

  // ===== Products dialog state =====
  const [prodOpen, setProdOpen] = useState(false);
  const [activeSupplier, setActiveSupplier] = useState(null);
  const [products, setProducts] = useState([]);
  const [prodLoading, setProdLoading] = useState(false);
  const [prodError, setProdError] = useState('');
  const [prodSaving, setProdSaving] = useState(false);
  const [prodForm, setProdForm] = useState({ name: '', sku: '', price: '', unit: '', notes: '' });

  const token = useMemo(() => localStorage.getItem('token'), []);
  const notify = (message, severity = 'success') => setSnack({ open: true, message, severity });
  const closeSnack = () => setSnack((s) => ({ ...s, open: false }));

  // ===== Load Suppliers =====
  const loadSuppliers = useCallback(async () => {
    if (!token) {
      setError('Missing token – please sign in again.');
      setList([]);
      return;
    }
    try {
      setLoading(true);
      setError('');
      // baseURL already has /api -> call '/suppliers'
      const res = await api.get('/suppliers');
      const data = Array.isArray(res.data) ? res.data : (res.data?.items || []);
      setList(data);
    } catch (err) {
      console.error('GET /suppliers failed:', err?.response || err);
      const msg =
        err?.response?.data?.message ||
        (err?.response ? `${err.response.status} ${err.response.statusText}` : err.message) ||
        'Failed to load suppliers';
      setError(msg);
      setList([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  // ===== Add Supplier =====
  const addSupplier = async () => {
    if (!name.trim()) return setError('Supplier name is required');
    if (!token) return setError('Missing token – please sign in again.');
    try {
      setSaving(true);
      setError('');
      await api.post('/suppliers', { name: name.trim() });
      setName('');
      await loadSuppliers();
      notify('Supplier added');
    } catch (err) {
      console.error('POST /suppliers failed:', err?.response || err);
      const msg =
        err?.response?.data?.message ||
        (err?.response ? `${err.response.status} ${err.response.statusText}` : err.message) ||
        'Failed to add supplier';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ===== Delete Supplier =====
  const removeSupplier = async (id) => {
    if (!window.confirm('Delete this supplier?')) return;
    try {
      await api.delete(`/suppliers/${id}`);
      await loadSuppliers();
      notify('Supplier deleted');
    } catch (err) {
      console.error('DELETE /suppliers/:id failed:', err?.response || err);
      const msg = err?.response?.data?.message || 'Failed to delete supplier';
      setError(msg);
      notify(msg, 'error');
    }
  };

  // ===== Manage Products (per supplier) =====
  const openProducts = async (supplier) => {
    setActiveSupplier(supplier);
    setProdOpen(true);
    setProdError('');
    setProducts([]);
    setProdForm({ name: '', sku: '', price: '', unit: '', notes: '' });

    try {
      setProdLoading(true);
const res = await api.get(`/suppliers/${supplier._id}/products`);
      const data = Array.isArray(res.data) ? res.data : (res.data?.items || []);
      setProducts(data);
    } catch (err) {
      console.warn('GET /suppliers/:id/products failed:', err?.response || err);
      setProdError(
        err?.response?.data?.message ||
          'No product endpoint found for this supplier. You can still add products if backend supports POST.'
      );
    } finally {
      setProdLoading(false);
    }
  };

  const closeProducts = () => {
    setProdOpen(false);
    setActiveSupplier(null);
    setProducts([]);
    setProdError('');
  };

  const addProduct = async () => {
    if (!activeSupplier) return;
    if (!prodForm.name.trim()) return setProdError('Product name is required');

    try {
      setProdSaving(true);
      setProdError('');
      // UI fields map to your backend controller:
      // name -> name, sku -> itemCode, price -> salePrice, unit -> baseUnit, notes -> notes
      const payload = {
        name: prodForm.name.trim(),
        sku: prodForm.sku.trim(),
        price: Number(prodForm.price) || 0,
        unit: prodForm.unit.trim(),
        notes: prodForm.notes.trim(),
      };
      const res = await api.post(`/suppliers/${activeSupplier._id}/products`, payload);
      const newItem = res.data || payload;
      setProducts((arr) => [newItem, ...arr]);
      setProdForm({ name: '', sku: '', price: '', unit: '', notes: '' });
      notify('Product added');
    } catch (err) {
      console.error('POST /suppliers/:id/products failed:', err?.response || err);
      const msg = err?.response?.data?.message || 'Failed to add product';
      setProdError(msg);
      notify(msg, 'error');
    } finally {
      setProdSaving(false);
    }
  };

  const deleteProduct = async (prodId) => {
    if (!activeSupplier) return;
    if (!window.confirm('Remove this product from supplier?')) return;
    try {
      await api.delete(`/suppliers/${activeSupplier._id}/products/${prodId}`);
      setProducts((arr) => arr.filter((p) => (p._id || p.id) !== prodId));
      notify('Product removed');
    } catch (err) {
      console.error('DELETE /suppliers/:id/products/:prodId failed:', err?.response || err);
      const msg = err?.response?.data?.message || 'Failed to remove product';
      setProdError(msg);
      notify(msg, 'error');
    }
  };

  // ===== Effects =====
  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  // ===== Derived =====
  const filtered = useMemo(() => {
    if (!search.trim()) return list;
    const q = search.toLowerCase().trim();
    return list.filter((s) => (s.name || '').toLowerCase().includes(q));
  }, [list, search]);

  // ===== Render =====
  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Suppliers</Typography>
          <Typography variant="body2" color="text.secondary">
            Add suppliers and manage their product catalog.
          </Typography>
        </Box>
        <Tooltip title="Refresh">
          <span>
            <IconButton onClick={loadSuppliers} disabled={loading} aria-label="refresh">
              <RefreshIcon />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>

      {/* Card */}
      <Card elevation={2} sx={{ borderRadius: 3, overflow: 'hidden' }}>
        {loading && <LinearProgress />}

        <CardContent>
          {/* Top controls */}
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', md: 'center' }} mb={2}>
            {/* Add supplier */}
            <Stack direction="row" spacing={1.5} sx={{ flex: 1 }}>
              <TextField
                label="Supplier name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                size="small"
                fullWidth
              />
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={addSupplier}
                disabled={saving || !name.trim()}
                sx={{ minWidth: 140 }}
              >
                {saving ? 'Adding…' : 'Add'}
              </Button>
            </Stack>

            {/* Search */}
            <TextField
              label="Search"
              placeholder="Type to filter"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              size="small"
              sx={{ width: { xs: '100%', md: 320 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
                endAdornment: search ? (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setSearch('')} aria-label="clear search">
                      <ClearIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              }}
            />
          </Stack>

          <Divider sx={{ mb: 2 }} />

          {!!error && (
            <Box mb={2}>
              <Alert severity="error" onClose={() => setError('')} sx={{ borderRadius: 2 }}>
                {error}
              </Alert>
            </Box>
          )}

          <Stack direction="row" spacing={1} flexWrap="wrap" mb={2}>
            <Chip label={`Suppliers: ${filtered.length}`} variant="outlined" />
          </Stack>

          <TableContainer component={Paper} elevation={0} sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
            <Table>
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((s) => (
                  <TableRow key={s._id}>
                    <TableCell>
                      <Typography variant="subtitle1" fontWeight={600}>{s.name}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Tooltip title="Manage products">
                          <Button size="small" variant="outlined" startIcon={<Inventory2Icon />} onClick={() => openProducts(s)}>
                            Products
                          </Button>
                        </Tooltip>
                        <Tooltip title="Delete supplier">
                          <span>
                            <IconButton color="error" onClick={() => removeSupplier(s._id)}>
                              <DeleteIcon />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}

                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={2} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                      No suppliers found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      <Snackbar open={snack.open} autoHideDuration={2500} onClose={closeSnack}>
        <Alert severity={snack.severity} onClose={closeSnack} sx={{ width: '100%' }}>
          {snack.message}
        </Alert>
      </Snackbar>

      {/* Products dialog */}
      <Dialog open={prodOpen} onClose={closeProducts} fullWidth maxWidth="md">
        <DialogTitle>
          {activeSupplier ? `Products for ${activeSupplier.name}` : 'Products'}
        </DialogTitle>
        <DialogContent dividers>
          {prodLoading && <LinearProgress sx={{ mb: 2 }} />}

          {!!prodError && <Alert severity="warning" sx={{ mb: 2 }}>{prodError}</Alert>}

          {/* Add product form */}
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} mb={2}>
            <TextField label="Product name" value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} size="small" fullWidth />
            <TextField label="SKU" value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} size="small" sx={{ minWidth: 160 }} />
            <TextField label="Price" type="number" value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })} size="small" sx={{ minWidth: 140 }} inputProps={{ step: '0.01' }} />
            <TextField label="Unit" placeholder="e.g., pcs, kg" value={prodForm.unit} onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })} size="small" sx={{ minWidth: 120 }} />
          </Stack>
          <TextField label="Notes" value={prodForm.notes} onChange={(e) => setProdForm({ ...prodForm, notes: e.target.value })} size="small" fullWidth multiline minRows={2} sx={{ mb: 2 }} />

          <Box mb={2}>
            <Button variant="contained" startIcon={<AddIcon />} onClick={addProduct} disabled={prodSaving || !prodForm.name.trim()}>
              {prodSaving ? 'Adding…' : 'Add Product'}
            </Button>
          </Box>

          {/* Products table */}
          <TableContainer component={Paper} elevation={0} sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>SKU</TableCell>
                  <TableCell align="right">Price (₹)</TableCell>
                  <TableCell>Unit</TableCell>
                  <TableCell>Notes</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {products.map((p) => (
                  <TableRow key={p._id || p.id || p.itemCode || p.name}>
                    <TableCell>{p.name}</TableCell>
                    <TableCell>{p.itemCode || p.sku || '—'}</TableCell>
                    <TableCell align="right">
                      {typeof p.salePrice === 'number'
                        ? p.salePrice.toLocaleString(undefined, { maximumFractionDigits: 2 })
                        : (p.price ?? p.salePrice ?? '—')}
                    </TableCell>
                    <TableCell>{p.baseUnit || p.unit || '—'}</TableCell>
                    <TableCell sx={{ maxWidth: 320 }} title={p.notes || ''}>
                      <Typography variant="body2" noWrap>{p.notes || '—'}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Remove">
                        <IconButton color="error" onClick={() => deleteProduct(p._id || p.id)} size="small">
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
                {products.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                      No products for this supplier yet
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeProducts}>Close</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
