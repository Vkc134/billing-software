import React, { useEffect, useMemo, useState, useCallback } from 'react';
import api from '../services/api';
import {
  Alert, Box, Button, Card, CardContent, Chip, Container, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, IconButton, InputAdornment, LinearProgress,
  Paper, Snackbar, Stack, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TextField, Tooltip, Typography, Fade, Zoom
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import RefreshIcon from '@mui/icons-material/Refresh';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';

export default function Suppliers() {
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' });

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

  const loadSuppliers = useCallback(async () => {
    if (!token) {
      setError('Missing token – please sign in again.');
      setList([]);
      return;
    }
    try {
      setLoading(true);
      setError('');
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

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const filtered = useMemo(() => {
    if (!search.trim()) return list;
    const q = search.toLowerCase().trim();
    return list.filter((s) => (s.name || '').toLowerCase().includes(q));
  }, [list, search]);

  return (
    <Fade in timeout={400}>
      <Container maxWidth="lg">
        <Stack direction="row" alignItems="center" spacing={2} mb={3}>
          <Box
            sx={{
              bgcolor: 'primary.main',
              color: 'white',
              p: 1.5,
              borderRadius: 2,
              display: 'flex'
            }}
          >
            <LocalShippingIcon />
          </Box>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h5" fontWeight={700}>
              Suppliers
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Manage suppliers and their product catalog
            </Typography>
          </Box>
          <Tooltip title="Refresh">
            <span>
              <IconButton
                onClick={loadSuppliers}
                disabled={loading}
                sx={{
                  bgcolor: 'background.paper',
                  boxShadow: 1,
                  '&:hover': { bgcolor: 'action.hover' }
                }}
              >
                <RefreshIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        <Card
          elevation={0}
          sx={{
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            overflow: 'hidden'
          }}
        >
          {loading && <LinearProgress />}

          <CardContent sx={{ p: 3 }}>
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={2}
              alignItems={{ xs: 'stretch', md: 'center' }}
              mb={3}
            >
              <Stack direction="row" spacing={2} sx={{ flex: 1 }}>
                <TextField
                  label="Supplier name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  size="small"
                  fullWidth
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2
                    }
                  }}
                />
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={addSupplier}
                  disabled={saving || !name.trim()}
                  sx={{
                    minWidth: 140,
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 600,
                    boxShadow: 2
                  }}
                >
                  {saving ? 'Adding…' : 'Add'}
                </Button>
              </Stack>

              <TextField
                label="Search"
                placeholder="Filter suppliers"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                size="small"
                sx={{
                  width: { xs: '100%', md: 300 },
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2
                  }
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                  endAdornment: search ? (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setSearch('')}>
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                }}
              />
            </Stack>

            {!!error && (
              <Fade in>
                <Alert severity="error" onClose={() => setError('')} sx={{ mb: 3, borderRadius: 2 }}>
                  {error}
                </Alert>
              </Fade>
            )}

            <Box mb={2}>
              <Chip
                label={`${filtered.length} Supplier${filtered.length !== 1 ? 's' : ''}`}
                color="primary"
                variant="outlined"
                size="small"
              />
            </Box>

            <TableContainer
              component={Paper}
              elevation={0}
              sx={{
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider'
              }}
            >
              <Table>
                <TableHead sx={{ bgcolor: 'grey.50' }}>
                  <TableRow>
                    <TableCell>
                      <Typography variant="subtitle2" fontWeight={600}>
                        Name
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="subtitle2" fontWeight={600}>
                        Actions
                      </Typography>
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filtered.map((s, idx) => (
                    <Zoom in timeout={200 + idx * 50} key={s._id}>
                      <TableRow hover>
                        <TableCell>
                          <Typography variant="subtitle1" fontWeight={600}>
                            {s.name}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Stack direction="row" spacing={1} justifyContent="flex-end">
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<Inventory2Icon />}
                              onClick={() => openProducts(s)}
                              sx={{
                                borderRadius: 2,
                                textTransform: 'none',
                                fontWeight: 600
                              }}
                            >
                              Products
                            </Button>
                            <IconButton
                              color="error"
                              onClick={() => removeSupplier(s._id)}
                              size="small"
                            >
                              <DeleteIcon />
                            </IconButton>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    </Zoom>
                  ))}

                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={2} align="center" sx={{ py: 8, color: 'text.secondary' }}>
                        <LocalShippingIcon sx={{ fontSize: 48, opacity: 0.3, mb: 2 }} />
                        <Typography variant="body1">
                          {search ? 'No suppliers match your search' : 'No suppliers yet'}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>

        <Snackbar
          open={snack.open}
          autoHideDuration={3000}
          onClose={closeSnack}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Alert severity={snack.severity} onClose={closeSnack} elevation={6} variant="filled">
            {snack.message}
          </Alert>
        </Snackbar>

        <Dialog open={prodOpen} onClose={closeProducts} fullWidth maxWidth="md">
          <DialogTitle sx={{ pb: 1 }}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Inventory2Icon color="primary" />
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  Products for {activeSupplier?.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Manage product catalog
                </Typography>
              </Box>
            </Stack>
          </DialogTitle>
          <DialogContent dividers>
            {prodLoading && <LinearProgress sx={{ mb: 2 }} />}

            {!!prodError && (
              <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>
                {prodError}
              </Alert>
            )}

            <Paper elevation={0} sx={{ p: 2, mb: 3, bgcolor: 'grey.50', borderRadius: 2 }}>
              <Typography variant="subtitle2" fontWeight={600} mb={2}>
                Add New Product
              </Typography>
              <Stack spacing={2}>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                  <TextField
                    label="Product name"
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    size="small"
                    fullWidth
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                  <TextField
                    label="SKU"
                    value={prodForm.sku}
                    onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                    size="small"
                    sx={{ minWidth: 160, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                </Stack>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                  <TextField
                    label="Price"
                    type="number"
                    value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    size="small"
                    sx={{ minWidth: 140, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    inputProps={{ step: '0.01' }}
                    InputProps={{
                      startAdornment: <InputAdornment position="start">₹</InputAdornment>
                    }}
                  />
                  <TextField
                    label="Unit"
                    placeholder="e.g., pcs, kg"
                    value={prodForm.unit}
                    onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                    size="small"
                    sx={{ minWidth: 120, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                </Stack>
                <TextField
                  label="Notes"
                  value={prodForm.notes}
                  onChange={(e) => setProdForm({ ...prodForm, notes: e.target.value })}
                  size="small"
                  fullWidth
                  multiline
                  rows={2}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={addProduct}
                  disabled={prodSaving || !prodForm.name.trim()}
                  sx={{
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 600,
                    alignSelf: 'flex-start'
                  }}
                >
                  {prodSaving ? 'Adding…' : 'Add Product'}
                </Button>
              </Stack>
            </Paper>

            <TableContainer
              component={Paper}
              elevation={0}
              sx={{
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider'
              }}
            >
              <Table size="small">
                <TableHead sx={{ bgcolor: 'grey.50' }}>
                  <TableRow>
                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Name</Typography></TableCell>
                    <TableCell><Typography variant="subtitle2" fontWeight={600}>SKU</Typography></TableCell>
                    <TableCell align="right"><Typography variant="subtitle2" fontWeight={600}>Price (₹)</Typography></TableCell>
                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Unit</Typography></TableCell>
                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Notes</Typography></TableCell>
                    <TableCell align="right"><Typography variant="subtitle2" fontWeight={600}>Actions</Typography></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {products.map((p) => (
                    <TableRow key={p._id || p.id || p.itemCode || p.name} hover>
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
                        <IconButton
                          color="error"
                          onClick={() => deleteProduct(p._id || p.id)}
                          size="small"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                  {products.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                        <Inventory2Icon sx={{ fontSize: 40, opacity: 0.3, mb: 1 }} />
                        <Typography variant="body2">
                          No products for this supplier yet
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={closeProducts} sx={{ textTransform: 'none', fontWeight: 600 }}>
              Close
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Fade>
  );
}
