import React, { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

// MUI
import {
  Alert, Box, Button, Card, CardContent, Chip, Container, Divider, IconButton,
  InputAdornment, LinearProgress, Stack, TextField, Tooltip, Typography,
  Dialog, DialogTitle, DialogContent, DialogActions, List, ListItem, ListItemText,
  ListItemSecondaryAction, CircularProgress
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import RefreshIcon from '@mui/icons-material/Refresh';
import AssessmentIcon from '@mui/icons-material/Assessment';
import TodayIcon from '@mui/icons-material/Today';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';

// ---------- helpers ----------
const LS_KEY = '__INVOICES_ENDPOINT';

async function pickInvoicesEndpoint(token) {
  const candidates = ['/api/invoices', '/invoices', '/api/bills', '/bills', '/api/sales', '/sales'];
  const cached = localStorage.getItem(LS_KEY);
  if (cached) return cached;
  for (const path of candidates) {
    try {
      await api.get(path, { headers: { Authorization: `Bearer ${token}` } });
      localStorage.setItem(LS_KEY, path);
      return path;
    } catch {}
  }
  return '/api/invoices';
}

function startOfDay(d) { const x = new Date(d); x.setHours(0,0,0,0); return x; }
function endOfDay(d) { const x = new Date(d); x.setHours(23,59,59,999); return x; }

function extractCustomer(inv) {
  const obj = inv.customer && typeof inv.customer === 'object' ? inv.customer : null;
  const id =
    (obj && (obj._id || obj.id)) ||
    inv.customerId ||
    (typeof inv.customer === 'string' ? inv.customer : undefined) ||
    inv.clientId || inv.partyId || undefined;

  const name =
    (obj && (obj.name || obj.customerName || obj.clientName || obj.partyName)) ||
    inv.customerName || inv.clientName || inv.partyName ||
    inv.customer || inv.client || inv.party ||
    'Unknown';

  return { id: id || name, name: String(name).trim() || 'Unknown' };
}

function extractAmount(inv) {
  return (
    Number(inv.total) ||
    Number(inv.grandTotal) ||
    Number(inv.amount) ||
    Number(inv.netTotal) ||
    Number(inv.payable) ||
    Number(inv.totalAmount) ||
    0
  );
}

function extractDate(inv) {
  return new Date(
    inv.date || inv.createdAt || inv.invoiceDate || inv.issuedAt || inv.billDate || Date.now()
  );
}

// Build a likely PDF endpoint from the base invoices endpoint and invoice id
function buildPdfEndpoint(invoicesEndpoint, id) {
  const base = (invoicesEndpoint || '').replace(/\/$/, '');
  return `${base}/${id}/pdf`; // e.g., /api/invoices/:id/pdf
}

export default function Customers() {
  // data
  const [invoices, setInvoices] = useState([]);
  const [endpoint, setEndpoint] = useState(localStorage.getItem(LS_KEY) || '');

  // ui state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState(() => startOfDay(new Date()));
  const [to, setTo] = useState(() => endOfDay(new Date()));

  // customer dialog
  const [custDialogOpen, setCustDialogOpen] = useState(false);
  const [activeCustomer, setActiveCustomer] = useState(null); // { id, name }
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');

  const token = useMemo(() => localStorage.getItem('token'), []);

  const loadInvoices = useCallback(async () => {
    if (!token) {
      setError('Missing token – please sign in again.');
      setInvoices([]);
      return;
    }
    try {
      setLoading(true);
      setError('');

      const ep = endpoint || (await pickInvoicesEndpoint(token));
      if (!endpoint) setEndpoint(ep);

      const res = await api.get(ep, { headers: { Authorization: `Bearer ${token}` } });

      const body = res.data;
      const data = Array.isArray(body)
        ? body
        : body?.items || body?.data || body?.invoices || [];
      setInvoices(data);
    } catch (e) {
      console.error('Load invoices failed:', e?.response || e);
      const msg =
        e?.response?.data?.message ||
        (e?.response ? `${e.response.status} ${e.response.statusText}` : e.message) ||
        'Failed to load invoices';
      setError(msg);
      if (endpoint) {
        localStorage.removeItem(LS_KEY);
        setEndpoint('');
      }
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  }, [token, endpoint]);

  useEffect(() => {
    loadInvoices();
    // cleanup blob on unmount
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [loadInvoices]);

  // Filter invoices by date range
  const rangedInvoices = useMemo(() => {
    const fromTs = +startOfDay(from);
    const toTs = +endOfDay(to);
    return invoices.filter((inv) => {
      const ts = +extractDate(inv);
      return ts >= fromTs && ts <= toTs;
    });
  }, [invoices, from, to]);

  // Aggregate by customer
  const customerAgg = useMemo(() => {
    const map = new Map();
    for (const inv of rangedInvoices) {
      const cust = extractCustomer(inv);
      const amt = extractAmount(inv);
      const dt = extractDate(inv);

      if (!map.has(cust.id)) {
        map.set(cust.id, {
          customerId: cust.id,
          name: cust.name || 'Unknown',
          invoicesCount: 0,
          totalAmount: 0,
          lastBillDate: null,
          todayCount: 0,
        });
      }
      const obj = map.get(cust.id);
      obj.invoicesCount += 1;
      obj.totalAmount += isFinite(amt) ? amt : 0;
      if (!obj.lastBillDate || dt > obj.lastBillDate) obj.lastBillDate = dt;

      const todayStart = startOfDay(new Date());
      const todayEnd = endOfDay(new Date());
      const ts = +dt;
      if (ts >= +todayStart && ts <= +todayEnd) obj.todayCount += 1;
    }

    let arr = Array.from(map.values());
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      arr = arr.filter((c) => c.name.toLowerCase().includes(q));
    }
    arr.sort((a, b) => (+b.lastBillDate || 0) - (+a.lastBillDate || 0));
    return arr;
  }, [rangedInvoices, search]);

  const quickToday = () => {
    const d = new Date();
    setFrom(startOfDay(d));
    setTo(endOfDay(d));
  };

  const quickLast7 = () => {
    const d = new Date();
    const from7 = new Date(d);
    from7.setDate(d.getDate() - 6);
    setFrom(startOfDay(from7));
    setTo(endOfDay(d));
  };

  const clearFilters = () => {
    setSearch('');
    const d = new Date();
    setFrom(startOfDay(d));
    setTo(endOfDay(d));
  };

  // --- Customer dialog handlers ---
  const openCustomerDialog = (c) => {
    setActiveCustomer(c);
    setCustDialogOpen(true);
  };
  const closeCustomerDialog = () => {
    setCustDialogOpen(false);
    setActiveCustomer(null);
  };

  // Invoices of active customer within range
  const activeCustomerInvoices = useMemo(() => {
    if (!activeCustomer) return [];
    return rangedInvoices.filter((inv) => {
      const cust = extractCustomer(inv);
      return String(cust.id) === String(activeCustomer.customerId);
    });
  }, [activeCustomer, rangedInvoices]);

  // --- PDF preview handlers ---
  const openPdf = async (inv) => {
    setPdfError('');
    setPdfLoading(true);
    try {
      // 1) If invoice already has a public pdfUrl, prefer that
      const publicUrl =
        inv.pdfUrl || inv.pdf_url || (inv.files && inv.files.pdf) || (inv.links && inv.links.pdf);
      if (publicUrl) {
        setPdfUrl(publicUrl);
        setPdfPreviewOpen(true);
        return;
      }

      // 2) Otherwise fetch as blob from API protected route
      const id = inv._id || inv.id;
      if (!id) throw new Error('Invoice id not found for PDF');

      const ep = endpoint || (await pickInvoicesEndpoint(token));
      const pdfPath = buildPdfEndpoint(ep, id);
      const response = await api.get(pdfPath, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
      });

      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      // clean previous blob url
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      setPdfUrl(url);
      setPdfPreviewOpen(true);
    } catch (e) {
      console.error('PDF preview failed:', e);
      setPdfError(
        e?.response?.data?.message ||
          e?.message ||
          'Unable to load PDF. Ensure /:id/pdf endpoint returns application/pdf.'
      );
    } finally {
      setPdfLoading(false);
    }
  };

  const downloadPdf = async (inv) => {
    try {
      const id = inv._id || inv.id;
      const publicUrl =
        inv.pdfUrl || inv.pdf_url || (inv.files && inv.files.pdf) || (inv.links && inv.links.pdf);

      if (publicUrl) {
        // trigger browser download
        const a = document.createElement('a');
        a.href = publicUrl;
        a.download = `invoice-${id || 'bill'}.pdf`;
        a.click();
        return;
      }
      const ep = endpoint || (await pickInvoicesEndpoint(token));
      const pdfPath = buildPdfEndpoint(ep, id);
      const response = await api.get(pdfPath, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoice-${id}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      console.error('PDF download failed:', e);
      setError('Failed to download PDF');
    }
  };

  const closePdf = () => {
    setPdfPreviewOpen(false);
    if (pdfUrl && !pdfUrl.startsWith('http')) {
      URL.revokeObjectURL(pdfUrl);
    }
    setPdfUrl('');
    setPdfError('');
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
        <Box>
          <Typography variant="h5" fontWeight={700}>
            Customers (from billing)
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Derived from invoices between the selected dates.
          </Typography>
          {endpoint && (
            <Typography variant="caption" color="text.secondary">
              Data source: <code>{endpoint}</code>
            </Typography>
          )}
        </Box>

        <Stack direction="row" spacing={1}>
          <Tooltip title="Today">
            <Button size="small" variant="outlined" startIcon={<TodayIcon />} onClick={quickToday}>
              Today
            </Button>
          </Tooltip>
          <Tooltip title="Last 7 days">
            <Button size="small" variant="outlined" onClick={quickLast7}>
              Last 7
            </Button>
          </Tooltip>
          <Tooltip title="Refresh">
            <span>
              <IconButton onClick={loadInvoices} disabled={loading} aria-label="refresh">
                <RefreshIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
      </Stack>

      <Card elevation={2} sx={{ borderRadius: 3, overflow: 'hidden' }}>
        {loading && <LinearProgress />}

        <CardContent>
          {/* Filters */}
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.5}
            alignItems={{ xs: 'stretch', md: 'center' }}
            mb={2}
          >
            <TextField
              label="Search customers"
              placeholder="Type a name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              size="small"
              fullWidth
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

            <TextField
              label="From"
              type="date"
              size="small"
              value={new Date(from).toISOString().slice(0, 10)}
              onChange={(e) => setFrom(startOfDay(new Date(e.target.value)))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="To"
              type="date"
              size="small"
              value={new Date(to).toISOString().slice(0, 10)}
              onChange={(e) => setTo(endOfDay(new Date(e.target.value)))}
              InputLabelProps={{ shrink: true }}
            />

            <Button variant="text" onClick={clearFilters}>
              Reset
            </Button>
          </Stack>

          <Divider sx={{ mb: 2 }} />

          {!!error && (
            <Box mb={2}>
              <Alert severity="error" onClose={() => setError('')} sx={{ borderRadius: 2 }}>
                {error}
              </Alert>
            </Box>
          )}

          {/* Summary chips */}
          <Stack direction="row" spacing={1} flexWrap="wrap" mb={2}>
            <Chip icon={<AssessmentIcon />} label={`Customers: ${customerAgg.length}`} variant="outlined" />
            <Chip label={`Invoices in range: ${rangedInvoices.length}`} variant="outlined" />
            <Chip
              label={`Today’s invoices: ${
                rangedInvoices.filter(
                  (inv) => +extractDate(inv) >= +startOfDay(new Date()) &&
                           +extractDate(inv) <= +endOfDay(new Date())
                ).length
              }`}
              variant="outlined"
            />
          </Stack>

          {/* Header row */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '2fr 1fr 1fr 1fr',
              gap: 1,
              px: 1,
              py: 1,
              fontWeight: 600,
              bgcolor: 'action.hover',
              borderRadius: 1,
            }}
          >
            <Box>Customer</Box>
            <Box textAlign="right">Invoices</Box>
            <Box textAlign="right">Today</Box>
            <Box textAlign="right">Total Amount</Box>
          </Box>

          {/* Rows */}
          {customerAgg.length === 0 ? (
            <Box sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
              <Typography variant="subtitle1" gutterBottom>
                No billing activity in this range
              </Typography>
              <Typography variant="body2">Adjust the date range or clear filters.</Typography>
            </Box>
          ) : (
            customerAgg.map((c) => (
              <Box
                key={c.customerId}
                onClick={() => openCustomerDialog(c)}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '2fr 1fr 1fr 1fr',
                  gap: 1,
                  px: 1,
                  py: 1.25,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  alignItems: 'center',
                  cursor: 'pointer',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Box>
                  <Typography variant="subtitle1" fontWeight={600}>
                    {c.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Last bill: {c.lastBillDate ? new Date(c.lastBillDate).toLocaleString() : '—'}
                  </Typography>
                </Box>
                <Box textAlign="right"><Typography>{c.invoicesCount}</Typography></Box>
                <Box textAlign="right"><Typography>{c.todayCount}</Typography></Box>
                <Box textAlign="right">
                  <Typography>
                    {c.totalAmount.toLocaleString(undefined, {
                      style: 'currency', currency: 'INR', maximumFractionDigits: 2,
                    })}
                  </Typography>
                </Box>
              </Box>
            ))
          )}
        </CardContent>
      </Card>

      {/* Customer invoices dialog */}
      <Dialog open={custDialogOpen} onClose={closeCustomerDialog} fullWidth maxWidth="md">
        <DialogTitle>
          {activeCustomer ? `Invoices for ${activeCustomer.name}` : 'Invoices'}
        </DialogTitle>
        <DialogContent dividers>
          {activeCustomerInvoices.length === 0 ? (
            <Typography color="text.secondary">No invoices for this customer in the selected range.</Typography>
          ) : (
            <List dense disablePadding>
              {activeCustomerInvoices.map((inv) => {
                const dt = extractDate(inv);
                const amount = extractAmount(inv);
                const subtitle = [
                  dt ? `Date: ${dt.toLocaleString()}` : null,
                  amount ? `Amount: ₹${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : null,
                  inv.number || inv.invoiceNo ? `No: ${inv.number || inv.invoiceNo}` : null,
                ].filter(Boolean).join(' • ');

                return (
                  <ListItem key={inv._id || inv.id} divider>
                    <ListItemText
                      primary={inv.title || inv.reference || `Invoice ${inv._id || inv.id}`}
                      secondary={subtitle}
                    />
                    <ListItemSecondaryAction>
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<PictureAsPdfIcon />}
                          onClick={() => openPdf(inv)}
                        >
                          View PDF
                        </Button>
                        <Button size="small" onClick={() => downloadPdf(inv)}>
                          Download
                        </Button>
                      </Stack>
                    </ListItemSecondaryAction>
                  </ListItem>
                );
              })}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeCustomerDialog}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* PDF preview dialog */}
      <Dialog open={pdfPreviewOpen} onClose={closePdf} fullWidth maxWidth="lg">
        <DialogTitle>Invoice PDF</DialogTitle>
        <DialogContent dividers sx={{ minHeight: 600, p: 0 }}>
          {pdfLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 600 }}>
              <CircularProgress />
            </Box>
          ) : pdfError ? (
            <Box sx={{ p: 2 }}>
              <Alert severity="error">{pdfError}</Alert>
            </Box>
          ) : pdfUrl ? (
            // An iframe can display both blob: URLs and public HTTPS URLs
            <iframe
              title="Invoice PDF"
              src={pdfUrl}
              style={{ width: '100%', height: '100%', border: 0 }}
            />
          ) : (
            <Box sx={{ p: 2 }}>
              <Typography color="text.secondary">No PDF loaded.</Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closePdf}>Close</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
