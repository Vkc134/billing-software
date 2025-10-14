// src/pages/Invoices.js
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  TextField,
  Autocomplete,
  InputAdornment,
  IconButton,
  Button,
  Paper,
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Checkbox,
  FormControlLabel,
  Tooltip,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Snackbar,
  Alert,
  Stack,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import PrintIcon from "@mui/icons-material/Print";
import DownloadIcon from "@mui/icons-material/Download";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import * as XLSX from "xlsx";
import api from "../services/api";

const RECENT_COUNT = 6;

export default function Invoices() {
  // Data stores
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);

  // Invoice draft
  const [items, setItems] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [billDiscount, setBillDiscount] = useState(0);

  // UI & input
  const [searchValue, setSearchValue] = useState("");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [txnType, setTxnType] = useState("sale");
  const [printAfterCreate, setPrintAfterCreate] = useState(false);
  const [loading, setLoading] = useState(false);

  // Preview/snackbar
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState(null);
  const [snack, setSnack] = useState({ open: false, severity: "info", message: "" });

  // refs and guards
  const inputRef = useRef(null);
  const autoAddGuard = useRef({ id: null, time: 0 });
  const mountedRef = useRef(true);

  // Load data (robust parsing)
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const [pRes, iRes] = await Promise.allSettled([api.get("/products", { headers }), api.get("/invoices", { headers })]);

      let loadedProducts = [];
      if (pRes.status === "fulfilled") {
        const raw = pRes.value?.data;
        loadedProducts = Array.isArray(raw) ? raw : Array.isArray(raw?.products) ? raw.products : Array.isArray(raw?.data) ? raw.data : [];
      }

      let loadedInvoices = [];
      if (iRes.status === "fulfilled") {
        const raw = iRes.value?.data;
        loadedInvoices = Array.isArray(raw) ? raw : Array.isArray(raw?.invoices) ? raw.invoices : Array.isArray(raw?.data) ? raw.data : [];
      }

      if (mountedRef.current) {
        setProducts(loadedProducts);
        setInvoices(loadedInvoices);
      }
    } catch (err) {
      console.error("loadData error:", err);
      setSnack({ open: true, severity: "error", message: "Failed to load products/invoices." });
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    loadData();
    return () => {
      mountedRef.current = false;
    };
  }, [loadData]);

  // currency helper
  const money = (v) => `₹${Number(v || 0).toFixed(2)}`;

  // compute totals for each line
  const computeLine = (line) => {
    const qty = Number(line.quantity || 0);
    const price = Number(line.price || 0);
    const disc = Math.max(0, Number(line.discount || 0));
    const gst = Number(line.gst || 0);
    const base = qty * price;
    const discounted = base - (base * disc) / 100;
    const gstAmount = (discounted * gst) / 100;
    return { discounted, gstAmount, total: discounted + gstAmount };
  };

  // totals
  const subtotal = useMemo(() => items.reduce((s, it) => s + computeLine(it).discounted, 0), [items]);
  const gstTotal = useMemo(() => items.reduce((s, it) => s + computeLine(it).gstAmount, 0), [items]);
  const grandTotal = useMemo(() => Math.max(subtotal + gstTotal - (subtotal * (billDiscount || 0)) / 100, 0), [subtotal, gstTotal, billDiscount]);

  // Add product to items (sale/return)
  const addProductToItems = useCallback(
    (prod) => {
      if (!prod) return;
      setItems((prev) => {
        const existing = prev.find((p) => p.product === prod._id);

        if (txnType === "return") {
          // return: negative qty
          if (existing) {
            return prev.map((p) => (p.product === prod._id ? { ...p, quantity: Math.min((p.quantity || 0) - 1, -1) } : p));
          }
          return [
            ...prev,
            {
              product: prod._id,
              itemCode: prod.itemCode,
              name: prod.name,
              quantity: -1,
              price: prod.salePrice ?? prod.price ?? 0,
              gst: (prod.taxRate || 0) * 100,
              discount: 0,
              maxQty: prod.openingStockQuantity ?? 0,
            },
          ];
        }

        // sale
        if (existing) {
          if ((existing.quantity || 0) >= (existing.maxQty || 0)) {
            setSnack({ open: true, severity: "warning", message: "Cannot add beyond available stock." });
            return prev;
          }
          return prev.map((p) => (p.product === prod._id ? { ...p, quantity: (p.quantity || 0) + 1 } : p));
        }

        if ((prod.openingStockQuantity ?? 0) <= 0) {
          setSnack({ open: true, severity: "error", message: "Product out of stock." });
          return prev;
        }

        return [
          ...prev,
          {
            product: prod._id,
            itemCode: prod.itemCode,
            name: prod.name,
            quantity: 1,
            price: prod.salePrice ?? prod.price ?? 0,
            gst: (prod.taxRate || 0) * 100,
            discount: 0,
            maxQty: prod.openingStockQuantity ?? 0,
          },
        ];
      });

      setSelectedProduct(null);
      setSearchValue("");
      setTimeout(() => inputRef.current?.focus(), 50);
    },
    [txnType]
  );

  // Auto-select exact match by code or id (scanner)
  useEffect(() => {
    if (!searchValue) {
      setSelectedProduct(null);
      return;
    }
    const t = searchValue.trim();
    if (!t) {
      setSelectedProduct(null);
      return;
    }
    const byCode = products.find((p) => p.itemCode && p.itemCode.toString().toLowerCase() === t.toLowerCase());
    if (byCode) {
      setSelectedProduct(byCode);
      return;
    }
    const byId = products.find((p) => p._id && p._id === t);
    if (byId) {
      setSelectedProduct(byId);
      return;
    }
    setSelectedProduct(null);
  }, [searchValue, products]);

  // Auto-add when exact selection occurs (guard short interval)
  useEffect(() => {
    if (!selectedProduct) return;
    const now = Date.now();
    if (autoAddGuard.current.id === selectedProduct._id && now - autoAddGuard.current.time < 1200) return;
    autoAddGuard.current = { id: selectedProduct._id, time: now };
    addProductToItems(selectedProduct);
  }, [selectedProduct, addProductToItems]);

  // Enter key behavior: add selected or search by name substring
  const handleEnterKey = useCallback(
    (e) => {
      if (e.key !== "Enter") return;
      if (selectedProduct) {
        const now = Date.now();
        if (!(autoAddGuard.current.id === selectedProduct._id && now - autoAddGuard.current.time < 1200)) {
          addProductToItems(selectedProduct);
        }
        return;
      }
      const q = (searchValue || "").trim().toLowerCase();
      if (!q) return;
      const byName = products.find((p) => (p.name || "").toLowerCase().includes(q));
      if (byName) addProductToItems(byName);
      else setSnack({ open: true, severity: "info", message: "Product not found." });
    },
    [selectedProduct, searchValue, products, addProductToItems]
  );

  // Alt+B focuses scan/search
  useEffect(() => {
    const onKey = (ev) => {
      if (ev.altKey && ev.key.toLowerCase() === "b") {
        inputRef.current?.focus();
        ev.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // modify/remove lines
  const removeLine = useCallback((id) => setItems((p) => p.filter((it) => it.product !== id)), []);
  const setQty = useCallback((id, q) => setItems((p) => p.map((it) => (it.product === id ? { ...it, quantity: Number(q) } : it))), []);
  const setDisc = useCallback((id, d) => setItems((p) => p.map((it) => (it.product === id ? { ...it, discount: Number(d) } : it))), []);

  // Create invoice
  const createInvoice = useCallback(
    async ({ print = false } = {}) => {
      if (!items.length) {
        setSnack({ open: true, severity: "warning", message: "Add at least one item." });
        return;
      }
      if (!customerName.trim() || !customerPhone.trim()) {
        setSnack({ open: true, severity: "warning", message: "Customer name & phone required." });
        return;
      }

      const payload = {
        customerName,
        customerPhone,
        items: items.map((it) => ({ product: it.product, quantity: Number(it.quantity), price: Number(it.price), gst: Number(it.gst), discount: Number(it.discount) })),
        totalAmount: grandTotal,
        billDiscount,
        transactionType: txnType,
      };

      try {
        setLoading(true);
        const token = localStorage.getItem("token");
        const res = await api.post("/invoices", payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
        const created = res.data;
        setItems([]);
        setCustomerName("");
        setCustomerPhone("");
        setBillDiscount(0);
        await loadData();
        setPreviewInvoice(created);
        setPreviewOpen(true);
        setSnack({ open: true, severity: "success", message: "Invoice created" });

        if (print && created?._id) {
          try {
            const pdf = await api.get(`/invoices/${created._id}/pdf`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, responseType: "blob" });
            const blob = new Blob([pdf.data], { type: "application/pdf" });
            const url = window.URL.createObjectURL(blob);
            const w = window.open(url);
            if (w) w.onload = () => w.print();
          } catch (err) {
            console.error("print error", err);
            setSnack({ open: true, severity: "error", message: "Created but printing failed" });
          }
        }
      } catch (err) {
        console.error("createInvoice error:", err);
        setSnack({ open: true, severity: "error", message: err?.response?.data?.message || "Failed to create invoice" });
      } finally {
        setLoading(false);
      }
    },
    [items, customerName, customerPhone, billDiscount, grandTotal, txnType, loadData]
  );

  // Export invoices
  const exportInvoices = useCallback(() => {
    if (!invoices?.length) {
      setSnack({ open: true, severity: "info", message: "No invoices to export." });
      return;
    }
    const rows = invoices.map((inv) => ({
      billNumber: inv.billNumber || inv._id,
      customer: inv.customerName,
      phone: inv.customerPhone || "",
      type: inv.transactionType || "sale",
      total: inv.totalAmount,
      date: new Date(inv.createdAt).toLocaleString(),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "invoices");
    XLSX.writeFile(wb, `invoices_${new Date().toISOString().slice(0, 10)}.xlsx`);
    setSnack({ open: true, severity: "success", message: "Export ready" });
  }, [invoices]);

  // Print invoice
  const openPrint = useCallback(async (id) => {
    try {
      const token = localStorage.getItem("token");
      const r = await api.get(`/invoices/${id}/pdf`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, responseType: "blob" });
      const blob = new Blob([r.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const w = window.open(url);
      if (w) w.onload = () => w.print();
    } catch (err) {
      console.error("openPrint error:", err);
      setSnack({ open: true, severity: "error", message: "Unable to open invoice PDF." });
    }
  }, []);

  const recent = useMemo(() => (invoices || []).slice().reverse().slice(0, RECENT_COUNT), [invoices]);

  // Receipt preview component (single declaration)
  function ReceiptPreview({ invoice }) {
    if (!invoice) return <Typography color="text.secondary">No preview available</Typography>;
    const rows = invoice.items && invoice.items.length ? invoice.items : items;
    return (
      <Box>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
          <Typography variant="h6">Receipt</Typography>
          <Typography variant="caption">{new Date(invoice.createdAt || Date.now()).toLocaleString()}</Typography>
        </Stack>

        <Typography variant="subtitle2">
          To: {invoice.customerName || customerName} {invoice.customerPhone || customerPhone ? `• ${invoice.customerPhone || customerPhone}` : ""}
        </Typography>

        <Table size="small" sx={{ mt: 1 }}>
          <TableHead>
            <TableRow>
              <TableCell>Item</TableCell>
              <TableCell align="right">Qty</TableCell>
              <TableCell align="right">Total</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, idx) => {
              const { total } = computeLine(r);
              return (
                <TableRow key={idx}>
                  <TableCell>{r.name || `Item ${idx + 1}`}</TableCell>
                  <TableCell align="right">{r.quantity}</TableCell>
                  <TableCell align="right">{money(total)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        <Divider sx={{ my: 1 }} />
        <Stack spacing={0.5}>
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="body2">Subtotal</Typography>
            <Typography variant="body2">{money(invoice.subtotal ?? subtotal)}</Typography>
          </Stack>
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="body2">GST</Typography>
            <Typography variant="body2">{money(invoice.gstTotal ?? gstTotal)}</Typography>
          </Stack>
          <Stack direction="row" justifyContent="space-between" sx={{ fontWeight: 700 }}>
            <Typography variant="body1">Grand Total</Typography>
            <Typography variant="body1">{money(invoice.totalAmount ?? grandTotal)}</Typography>
          </Stack>
        </Stack>
      </Box>
    );
  }

  // Layout: left 9 / right 3 to give scanning more horizontal room
  return (
    <Box sx={{ p: 2.5, bgcolor: "#f0f2f5", minHeight: "100vh" }}>
      <Grid container spacing={2}>
        {/* Left column (Billing) - wider */}
        <Grid item xs={12} md={9}>
          <Card sx={{ borderRadius: 2, boxShadow: 3 }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 2 }}>
                <Box>
                  <Typography variant="h5" fontWeight={700}>
                    Billing
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Products loaded: {Array.isArray(products) ? products.length : 0}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right" }}>
                  <Typography variant="subtitle2">Draft Items</Typography>
                  <Typography variant="h6" fontWeight={600}>
                    {items.length}
                  </Typography>
                </Box>
              </Stack>

              {/* Input row - scan box widened (minWidth applied) */}
              <Grid container spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <Grid item xs={12} sm={4} md={2}>
                  <TextField label="Customer name" size="small" value={customerName} onChange={(e) => setCustomerName(e.target.value)} fullWidth />
                </Grid>
                <Grid item xs={12} sm={4} md={2}>
                  <TextField label="Customer phone" size="small" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} fullWidth />
                </Grid>

                {/* BIG Scan/Search input with fixed minimum width */}
                <Grid item xs={12} sm={12} md={7}>
                  <Box sx={{ minWidth: 520 }}> {/* <-- fixed min width in px */}
                    <Autocomplete
                      freeSolo
                      options={products || []}
                      getOptionLabel={(opt) => (typeof opt === "string" ? opt : opt.itemCode ? `${opt.itemCode} — ${opt.name}` : opt.name || "")}
                      isOptionEqualToValue={(option, value) => {
                        if (!option || !value) return false;
                        if (typeof value === "string") return option.itemCode === value || option._id === value;
                        return option._id === value._id;
                      }}
                      value={selectedProduct}
                      inputValue={searchValue}
                      onInputChange={(e, nv, reason) => {
                        setSearchValue(nv ?? "");
                        if (reason === "input" && selectedProduct) setSelectedProduct(null);
                      }}
                      onChange={(e, val) => {
                        if (typeof val === "string") {
                          setSelectedProduct(null);
                          setSearchValue(val);
                        } else {
                          setSelectedProduct(val);
                          setSearchValue(val ? `${val.itemCode} — ${val.name}` : "");
                        }
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          inputRef={inputRef}
                          onKeyDown={handleEnterKey}
                          size="small"
                          placeholder="Scan barcode or type product name (wide)"
                          InputProps={{
                            ...params.InputProps,
                            endAdornment: (
                              <>
                                <InputAdornment position="end">
                                  <Tooltip title="Add selected (Enter)">
                                    <IconButton size="small" onClick={() => selectedProduct && addProductToItems(selectedProduct)}>
                                      <AddIcon />
                                    </IconButton>
                                  </Tooltip>
                                </InputAdornment>
                                {params.InputProps.endAdornment}
                              </>
                            ),
                            sx: {
                              fontFamily: "ui-monospace, 'Roboto Mono', monospace",
                              whiteSpace: "nowrap",
                              overflowX: "auto",
                              fontSize: "0.95rem",
                            },
                          }}
                        />
                      )}
                      ListboxProps={{ style: { maxHeight: 260 } }}
                      renderOption={(props, option) => (
                        <li {...props} key={option._id || option.itemCode}>
                          <Stack direction="row" justifyContent="space-between" sx={{ width: "100%" }}>
                            <Typography noWrap variant="body2">
                              {option.itemCode ? `${option.itemCode} — ${option.name}` : option.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {option.openingStockQuantity ?? "—"}
                            </Typography>
                          </Stack>
                        </li>
                      )}
                      fullWidth
                      clearOnBlur
                      size="small"
                    />
                  </Box>
                </Grid>

                <Grid item xs={12} sm={4} md={1}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Txn</InputLabel>
                    <Select value={txnType} label="Txn" onChange={(e) => setTxnType(e.target.value)}>
                      <MenuItem value="sale">Sale</MenuItem>
                      <MenuItem value="return">Return</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>

              {/* Items table */}
              <TableContainer component={Paper} variant="outlined" sx={{ mb: 1, maxHeight: 320 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ width: 90 }}>Code</TableCell>
                      <TableCell>Product</TableCell>
                      <TableCell sx={{ width: 90 }}>Qty</TableCell>
                      <TableCell sx={{ width: 90 }}>Price</TableCell>
                      <TableCell sx={{ width: 90 }}>Disc%</TableCell>
                      <TableCell sx={{ width: 80 }}>GST%</TableCell>
                      <TableCell align="right" sx={{ width: 120 }}>
                        Line Total
                      </TableCell>
                      <TableCell align="center" sx={{ width: 64 }}>
                        Remove
                      </TableCell>
                    </TableRow>
                  </TableHead>

                  <TableBody>
                    {items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} align="center" sx={{ py: 6 }}>
                          <Typography color="text.secondary">No items — scan or search to add</Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      items.map((it) => {
                        const { total } = computeLine(it);
                        return (
                          <TableRow key={it.product} hover>
                            <TableCell>{it.itemCode}</TableCell>
                            <TableCell>{it.name}</TableCell>
                            <TableCell>
                              <TextField size="small" type="number" value={it.quantity} onChange={(e) => setQty(it.product, e.target.value)} inputProps={{ min: txnType === "return" ? -99 : 1, max: it.maxQty || 99999 }} />
                            </TableCell>
                            <TableCell>₹{Number(it.price).toFixed(2)}</TableCell>
                            <TableCell>
                              <TextField size="small" type="number" value={it.discount} onChange={(e) => setDisc(it.product, e.target.value)} inputProps={{ min: 0, max: 100 }} />
                            </TableCell>
                            <TableCell>{it.gst ?? 0}%</TableCell>
                            <TableCell align="right">
                              <Typography fontWeight={700}>{money(total)}</Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Tooltip title="Remove">
                                <IconButton color="error" onClick={() => removeLine(it.product)} size="small">
                                  <DeleteIcon />
                                </IconButton>
                              </Tooltip>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}

                    {items.length > 0 && (
                      <>
                        <TableRow>
                          <TableCell colSpan={5} align="right">
                            Subtotal
                          </TableCell>
                          <TableCell colSpan={2} align="right">
                            {money(subtotal)}
                          </TableCell>
                          <TableCell />
                        </TableRow>
                        <TableRow>
                          <TableCell colSpan={5} align="right">
                            Total GST
                          </TableCell>
                          <TableCell colSpan={2} align="right">
                            {money(gstTotal)}
                          </TableCell>
                          <TableCell />
                        </TableRow>
                        <TableRow>
                          <TableCell colSpan={5} align="right">
                            Bill Discount %
                          </TableCell>
                          <TableCell colSpan={2} align="right">
                            <TextField size="small" type="number" value={billDiscount} onChange={(e) => setBillDiscount(Number(e.target.value || 0))} inputProps={{ min: 0, max: 100 }} />
                          </TableCell>
                          <TableCell />
                        </TableRow>
                        <TableRow>
                          <TableCell colSpan={5} align="right">
                            <Typography fontWeight={700}>Grand Total</Typography>
                          </TableCell>
                          <TableCell colSpan={2} align="right">
                            <Typography fontWeight={800}>{money(grandTotal)}</Typography>
                          </TableCell>
                          <TableCell />
                        </TableRow>
                      </>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              {/* Actions */}
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1 }}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <FormControlLabel control={<Checkbox checked={printAfterCreate} onChange={(e) => setPrintAfterCreate(e.target.checked)} size="small" />} label="Print after create" />
                  <Button startIcon={<DownloadIcon />} variant="outlined" onClick={exportInvoices}>
                    Export
                  </Button>
                </Stack>

                <Stack direction="row" spacing={2}>
                  <Button
                    startIcon={<ReceiptLongIcon />}
                    variant="outlined"
                    onClick={() => {
                      setPreviewInvoice({ items, customerName, customerPhone, subtotal, gstTotal, totalAmount: grandTotal });
                      setPreviewOpen(true);
                    }}
                  >
                    Preview
                  </Button>

                  <Button startIcon={<AddIcon />} variant="contained" color="primary" onClick={() => createInvoice({ print: printAfterCreate })} disabled={!items.length || loading}>
                    {loading ? <CircularProgress size={18} color="inherit" /> : "Create"}
                  </Button>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Right column (Recent) - narrower */}
        <Grid item xs={12} md={3}>
          <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, height: "100%" }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="h6" fontWeight={700}>
                Recent
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {recent.length}
              </Typography>
            </Stack>

            <Divider sx={{ mb: 1 }} />

            <Box sx={{ maxHeight: 440, overflowY: "auto" }}>
              {recent.length ? (
                recent.map((inv) => (
                  <Paper
                    key={inv._id}
                    variant="outlined"
                    sx={{
                      p: 1,
                      mb: 1,
                      borderRadius: 1,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      cursor: "pointer",
                      "&:hover": { bgcolor: "action.hover" },
                    }}
                    onClick={() => {
                      setPreviewInvoice(inv);
                      setPreviewOpen(true);
                    }}
                  >
                    <Box>
                      <Typography variant="body2">#{inv.billNumber || (inv._id || "").slice(-6)}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(inv.createdAt).toLocaleString()}
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="body2">{money(inv.totalAmount)}</Typography>
                      <Tooltip title="Print">
                        <IconButton
                          size="small"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPrint(inv._id);
                          }}
                        >
                          <PrintIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Paper>
                ))
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No recent invoices
                </Typography>
              )}
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Preview dialog */}
      <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Receipt Preview</DialogTitle>
        <DialogContent dividers>
          <ReceiptPreview invoice={previewInvoice} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewOpen(false)}>Close</Button>
          <Button
            variant="contained"
            startIcon={<PrintIcon />}
            onClick={async () => {
              if (!previewInvoice?._id) return window.print();
              try {
                const token = localStorage.getItem("token");
                const r = await api.get(`/invoices/${previewInvoice._id}/pdf`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, responseType: "blob" });
                const blob = new Blob([r.data], { type: "application/pdf" });
                const url = window.URL.createObjectURL(blob);
                const w = window.open(url);
                if (w) w.onload = () => w.print();
              } catch (err) {
                console.error("print preview error", err);
                setSnack({ open: true, severity: "error", message: "Could not open print preview." });
              }
            }}
          >
            Print
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar open={snack.open} autoHideDuration={3000} onClose={() => setSnack((s) => ({ ...s, open: false }))}>
        <Alert onClose={() => setSnack((s) => ({ ...s, open: false }))} severity={snack.severity} sx={{ width: "100%" }}>
          {snack.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
