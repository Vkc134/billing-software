// src/pages/Invoices.js
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box, Grid, Card, CardContent, CardHeader, Typography, TextField, Autocomplete, InputAdornment,
  IconButton, Button, Paper, TableContainer, Table, TableHead, TableRow, TableCell,
  TableBody, Select, MenuItem, FormControl, InputLabel, Checkbox, FormControlLabel,
  Tooltip, Divider, Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress,
  Snackbar, Alert, Stack, Chip, Container, Fade
} from "@mui/material";

import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import DeleteSweepIcon from "@mui/icons-material/DeleteSweep";
import PrintIcon from "@mui/icons-material/Print";
import DownloadIcon from "@mui/icons-material/Download";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import ReceiptIcon from "@mui/icons-material/Receipt";
import SearchIcon from "@mui/icons-material/Search";
import EditIcon from "@mui/icons-material/Edit";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";

import * as XLSX from "xlsx";
import api from "../services/api";

const RECENT_COUNT = 6;

/*
  Draft manager (localStorage) - converted from your TS util to plain JS.
  Keys:
    - billing_drafts
    - active_draft_id
*/
const STORAGE_KEY = 'billing_drafts';
const ACTIVE_DRAFT_KEY = 'active_draft_id';

const draftManager = {
  getAllDrafts() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error loading drafts:', error);
      return [];
    }
  },

  getDraft(id) {
    const drafts = this.getAllDrafts();
    return drafts.find(d => d.id === id) || null;
  },

  saveDraft(draft) {
    try {
      const drafts = this.getAllDrafts();
      const index = drafts.findIndex(d => d.id === draft.id);

      draft.updatedAt = Date.now();

      if (index >= 0) drafts[index] = draft;
      else drafts.push(draft);

      localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
    } catch (error) {
      console.error('Error saving draft:', error);
      throw new Error('Failed to save draft');
    }
  },

  deleteDraft(id) {
    try {
      const drafts = this.getAllDrafts().filter(d => d.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
      if (this.getActiveDraftId() === id) {
        this.setActiveDraftId(null);
      }
    } catch (error) {
      console.error('Error deleting draft:', error);
      throw new Error('Failed to delete draft');
    }
  },

  createNewDraft(name) {
    const timestamp = Date.now();
    const draft = {
      id: `draft_${timestamp}_${Math.random().toString(36).substr(2, 9)}`,
      name: name || `Draft ${new Date(timestamp).toLocaleTimeString()}`,
      customerName: '',
      customerPhone: '',
      items: [],
      billDiscount: 0,
      txnType: 'sale',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.saveDraft(draft);
    return draft;
  },

  getActiveDraftId() {
    return localStorage.getItem(ACTIVE_DRAFT_KEY);
  },

  setActiveDraftId(id) {
    if (id) localStorage.setItem(ACTIVE_DRAFT_KEY, id);
    else localStorage.removeItem(ACTIVE_DRAFT_KEY);
  },

  clearAllDrafts() {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(ACTIVE_DRAFT_KEY);
  }
};

export default function Invoices() {
  // --- Data stores ---
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);

  // --- Billing draft (single "active" draft mapped into main state) ---
  const [items, setItems] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [billDiscount, setBillDiscount] = useState(0);
  const [txnType, setTxnType] = useState("sale");
  const [printAfterCreate, setPrintAfterCreate] = useState(false);
  const [loading, setLoading] = useState(false);

  // Drafts list + UI
  const [drafts, setDrafts] = useState([]);
  const [activeDraftId, setActiveDraftId] = useState(draftManager.getActiveDraftId());
  const [draftsDialogOpen, setDraftsDialogOpen] = useState(false);
  const [newDraftName, setNewDraftName] = useState('');
  const [renamingDraftId, setRenamingDraftId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  // --- UI & selection ---
  const [searchInvoices, setSearchInvoices] = useState("");
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [searchValue, setSearchValue] = useState("");

  // --- Dialogs / preview / snack / UI toggles ---
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState(null);
  const [invoiceDialogOpen, setInvoiceDialogOpen] = useState(false); // full invoices dialog
  const [invoiceEditDialogOpen, setInvoiceEditDialogOpen] = useState(false); // create/edit single invoice
  const [editMode, setEditMode] = useState(false);
  const [currentInvoice, setCurrentInvoice] = useState(null);
  const [formData, setFormData] = useState({
    invoiceNumber: "", customerName: "", customerEmail: "", amount: "", status: "pending", dueDate: "", items: ""
  });
  const [snack, setSnack] = useState({ open: false, severity: "info", message: "" });
  const [billingFullscreen, setBillingFullscreen] = useState(false);

  // refs
  const inputRef = useRef(null);
  const autoAddGuard = useRef({ id: null, time: 0 });
  const mountedRef = useRef(true);

  // --- Load products & invoices robustly ---
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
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
    loadDraftsToState();
    return () => { mountedRef.current = false; };
  }, [loadData]);

  // --- Draft helper functions ---
  function loadDraftsToState() {
    const ds = draftManager.getAllDrafts();
    setDrafts(ds);
    const active = draftManager.getActiveDraftId();
    setActiveDraftId(active);
    if (active) {
      const d = draftManager.getDraft(active);
      if (d) applyDraftToUI(d);
    }
  }

  function applyDraftToUI(draft) {
    setItems(Array.isArray(draft.items) ? draft.items : []);
    setCustomerName(draft.customerName || "");
    setCustomerPhone(draft.customerPhone || "");
    setBillDiscount(Number(draft.billDiscount || 0));
    setTxnType(draft.txnType || "sale");
    setActiveDraftId(draft.id);
    draftManager.setActiveDraftId(draft.id);
  }

  function createNewDraftAndActivate(name) {
    const d = draftManager.createNewDraft(name);
    setDrafts(prev => [d, ...prev]);
    applyDraftToUI(d);
    setSnack({ open: true, severity: "success", message: "New draft created" });
  }

  function saveActiveDraftToStorage() {
    if (!activeDraftId) {
      // create a new one if none active
      const d = draftManager.createNewDraft();
      setActiveDraftId(d.id);
      draftManager.setActiveDraftId(d.id);
      setDrafts(prev => [d, ...prev]);
    }
    const id = draftManager.getActiveDraftId();
    if (!id) return;
    const draft = {
      id,
      name: (draftManager.getDraft(id)?.name) || `Draft ${new Date().toLocaleTimeString()}`,
      customerName,
      customerPhone,
      items,
      billDiscount,
      txnType,
      createdAt: draftManager.getDraft(id)?.createdAt || Date.now(),
      updatedAt: Date.now(),
    };
    draftManager.saveDraft(draft);
    setDrafts(draftManager.getAllDrafts());
  }

  function deleteDraftById(id) {
    if (!window.confirm('Delete this draft?')) return;
    draftManager.deleteDraft(id);
    setDrafts(draftManager.getAllDrafts());
    // If deleted active, clear UI
    if (activeDraftId === id) {
      draftManager.setActiveDraftId(null);
      setActiveDraftId(null);
      setItems([]);
      setCustomerName('');
      setCustomerPhone('');
      setBillDiscount(0);
      setTxnType('sale');
    }
    setSnack({ open: true, severity: "success", message: "Draft deleted" });
  }

  function renameDraft(id, newName) {
    const d = draftManager.getDraft(id);
    if (!d) return;
    d.name = newName || d.name;
    d.updatedAt = Date.now();
    draftManager.saveDraft(d);
    setDrafts(draftManager.getAllDrafts());
    setRenamingDraftId(null);
    setRenameValue('');
    setSnack({ open: true, severity: "success", message: "Draft renamed" });
  }

  function clearAllDrafts() {
    if (!window.confirm('Remove all drafts?')) return;
    draftManager.clearAllDrafts();
    setDrafts([]);
    draftManager.setActiveDraftId(null);
    setActiveDraftId(null);
    setSnack({ open: true, severity: "success", message: "All drafts cleared" });
  }

  // auto-save active draft when billing fields change (debounced-ish using effect)
  useEffect(() => {
    // Save only if there's an active draft or there is meaningful content
    // To avoid excessive writes, we'll use a short timeout
    const t = setTimeout(() => {
      // If there is any content (items or customer), ensure we save/create
      const hasContent = (items && items.length > 0) || customerName || customerPhone || billDiscount || txnType !== 'sale';
      if (hasContent) saveActiveDraftToStorage();
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, customerName, customerPhone, billDiscount, txnType, activeDraftId]);

  // --- Invoice search/filtering (for dialog counts) ---
  useEffect(() => {
    if (!searchInvoices.trim()) setFilteredInvoices(invoices);
    else {
      const q = searchInvoices.toLowerCase();
      setFilteredInvoices(invoices.filter(inv =>
        (inv.invoiceNumber || "").toLowerCase().includes(q) ||
        (inv.customerName || "").toLowerCase().includes(q) ||
        (inv.customerEmail || "").toLowerCase().includes(q)
      ));
    }
  }, [searchInvoices, invoices]);

  // --- helpers ---
  const money = (v) => `₹${Number(v || 0).toFixed(2)}`;

  const computeLine = (line) => {
    const qty = Number(line.quantity || 0);
    const price = Number(line.price || 0);
    const disc = Math.max(0, Number(line.discount || 0));
    const gst = Number(line.gst || 0);
    const base = qty * price;
    const discounted = base - (base * disc) / 100;
    const gstAmount = (discounted * gst) / 100;
    // Round values to 2 decimals to avoid floating point drift
    const discountedR = Math.round((discounted + Number.EPSILON) * 100) / 100;
    const gstAmountR = Math.round((gstAmount + Number.EPSILON) * 100) / 100;
    const totalR = Math.round((discountedR + gstAmountR + Number.EPSILON) * 100) / 100;
    return { discounted: discountedR, gstAmount: gstAmountR, total: totalR };
  };

  const subtotal = useMemo(() => items.reduce((s, it) => s + computeLine(it).discounted, 0), [items]);
  const gstTotal = useMemo(() => items.reduce((s, it) => s + computeLine(it).gstAmount, 0), [items]);
  // For returns we want totals to reflect negative quantities; allow grand total to be negative
  const grandTotal = useMemo(() => {
    const discountAmount = (subtotal * (billDiscount || 0)) / 100;
    const raw = subtotal + gstTotal - discountAmount;
    return Math.round((raw + Number.EPSILON) * 100) / 100;
  }, [subtotal, gstTotal, billDiscount]);

  // --- Add product to items (sale/return + stock checks) ---
  const addProductToItems = useCallback((prod) => {
    if (!prod) return;
    setItems((prev) => {
      const existing = prev.find((p) => p.product === prod._id);

      if (txnType === "return") {
        // return: negative qty
        if (existing) {
          // ensure we decrement towards more negative (e.g. -1, -2, ...)
          const newQty = Number(existing.quantity || 0) - 1;
          return prev.map((p) => (p.product === prod._id ? { ...p, quantity: Math.min(newQty, -1) } : p));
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
  }, [txnType]);

  // --- Auto-select product by exact itemCode or id (scanner) ---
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

  // --- Auto-add when exact selection occurs (guard short interval) ---
  useEffect(() => {
    if (!selectedProduct) return;
    const now = Date.now();
    if (autoAddGuard.current.id === selectedProduct._id && now - autoAddGuard.current.time < 1200) return;
    autoAddGuard.current = { id: selectedProduct._id, time: now };
    addProductToItems(selectedProduct);
  }, [selectedProduct, addProductToItems]);

  // --- Enter behavior (Add selected or search by name) ---
  const handleEnterKey = useCallback((e) => {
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
  }, [selectedProduct, searchValue, products, addProductToItems]);

  // Alt+B focuses scan/search box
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

  // --- Mutators for items lines (safe) ---
  const removeLine = useCallback((id) => setItems((p) => p.filter((it) => it.product !== id)), []);
  const setQty = useCallback((id, q) => setItems((p) => p.map((it) => (it.product === id ? { ...it, quantity: Number(q || 0) } : it))), []);
  const setDisc = useCallback((id, d) => setItems((p) => p.map((it) => (it.product === id ? { ...it, discount: Number(d || 0) } : it))), []);

  // --- Clear all items (with confirmation) ---
  const clearAllItems = useCallback(() => {
    if (!items || items.length === 0) {
      setSnack({ open: true, severity: "info", message: "No items to clear." });
      return;
    }
    if (!window.confirm('Remove all items from the current draft?')) return;
    setItems([]);
    setSnack({ open: true, severity: "success", message: "All items cleared." });
  }, [items]);

  // --- F1/F2/F3 and Shift+F3 shortcuts for billing area ---
  useEffect(() => {
    const onKeys = (e) => {
      // F1 => focus scan
      if (e.key === "F1") {
        e.preventDefault();
        inputRef.current?.focus();
        return;
      }
      // F2 => add selected product to billing
      if (e.key === "F2") {
        e.preventDefault();
        if (selectedProduct) {
          const now = Date.now();
          if (!(autoAddGuard.current.id === selectedProduct._id && now - autoAddGuard.current.time < 1200)) {
            addProductToItems(selectedProduct);
          }
        } else {
          inputRef.current?.focus();
        }
        return;
      }
      // F3 => remove last item from billing
      if (e.key === "F3" && !e.shiftKey) {
        e.preventDefault();
        if (items.length === 0) {
          setSnack({ open: true, severity: "info", message: "No items to remove." });
        } else {
          const last = items[items.length - 1];
          setItems((p) => p.slice(0, -1));
          setSnack({ open: true, severity: "success", message: `Removed ${last.name || 'last item'}.` });
        }
        return;
      }
      // Shift+F3 => clear all
      if (e.key === "F3" && e.shiftKey) {
        e.preventDefault();
        clearAllItems();
        return;
      }
    };
    window.addEventListener("keydown", onKeys);
    return () => window.removeEventListener("keydown", onKeys);
  }, [selectedProduct, addProductToItems, items, clearAllItems]);

  // --- Invoice actions: create, export, print, edit, delete ---
  const createInvoice = useCallback(async ({ print = false } = {}) => {
    if (!items.length) { setSnack({ open: true, severity: "warning", message: "Add at least one item." }); return; }
    if (!customerName.trim() || !customerPhone.trim()) { setSnack({ open: true, severity: "warning", message: "Customer name & phone required." }); return; }

    const payload = {
      customerName, customerPhone,
      items: items.map((it) => ({ product: it.product, quantity: Number(it.quantity), price: Number(it.price), gst: Number(it.gst), discount: Number(it.discount) })),
      totalAmount: grandTotal, billDiscount, transactionType: txnType
    };

    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const res = await api.post("/invoices", payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const created = res.data;
      // reset UI (but keep drafts in storage)
      setItems([]); setCustomerName(""); setCustomerPhone(""); setBillDiscount(0);
      await loadData();
      setPreviewInvoice(created); setPreviewOpen(true);
      setSnack({ open: true, severity: "success", message: "Invoice created" });

      // Optional: delete active draft after creating invoice to avoid stale drafts.
      // If you prefer to keep drafts, comment out the following block.
      if (activeDraftId) {
        draftManager.deleteDraft(activeDraftId);
        draftManager.setActiveDraftId(null);
        setActiveDraftId(null);
        setDrafts(draftManager.getAllDrafts());
      }

      if (print && created?._id) {
        try {
          const pdf = await api.get(`/invoices/${created._id}/pdf`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, responseType: "blob" });
          const blob = new Blob([pdf.data], { type: "application/pdf" });
          const url = window.URL.createObjectURL(blob);
          const w = window.open(url);
          if (w) w.onload = () => { try { w.print(); } finally { window.URL.revokeObjectURL(url); } };
          if (!w) setTimeout(() => window.URL.revokeObjectURL(url), 5000);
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
  }, [items, customerName, customerPhone, billDiscount, grandTotal, txnType, loadData, activeDraftId]);

  const exportInvoices = useCallback(() => {
    if (!invoices?.length) { setSnack({ open: true, severity: "info", message: "No invoices to export." }); return; }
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

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this invoice?')) return;
    try {
      await api.delete(`/invoices/${id}`);
      await loadData();
      setSnack({ open: true, severity: "success", message: "Invoice deleted successfully" });
    } catch (err) {
      console.error('Failed to delete invoice:', err);
      setSnack({ open: true, severity: "error", message: "Failed to delete invoice" });
    }
  };

  // --- Invoice edit/create dialog (simple form) ---
  const handleOpenCreateDialog = () => {
    setEditMode(false);
    setCurrentInvoice(null);
    setFormData({ invoiceNumber: "", customerName: "", customerEmail: "", amount: "", status: "pending", dueDate: "", items: "" });
    setInvoiceEditDialogOpen(true);
  };

  const handleOpenEditDialog = (invoice) => {
    setEditMode(true);
    setCurrentInvoice(invoice);
    setFormData({
      invoiceNumber: invoice.invoiceNumber || "",
      customerName: invoice.customerName || "",
      customerEmail: invoice.customerEmail || "",
      amount: invoice.totalAmount || invoice.amount || "",
      status: invoice.status || "pending",
      dueDate: invoice.dueDate ? invoice.dueDate.split("T")[0] : "",
      items: invoice.items ? JSON.stringify(invoice.items, null, 2) : ""
    });
    setInvoiceEditDialogOpen(true);
  };

  const handleSaveInvoiceFromDialog = async () => {
    try {
      if (editMode && currentInvoice) {
        await api.put(`/invoices/${currentInvoice._id}`, formData);
        setSnack({ open: true, severity: "success", message: "Invoice updated successfully" });
      } else {
        let parsedItems = [];
        if (formData.items) {
          try {
            parsedItems = JSON.parse(formData.items);
          } catch (err) {
            setSnack({ open: true, severity: "error", message: "Invalid JSON for items field." });
            return;
          }
        }
        await api.post('/invoices', {
          invoiceNumber: formData.invoiceNumber,
          customerName: formData.customerName,
          customerEmail: formData.customerEmail,
          totalAmount: Number(formData.amount || 0),
          status: formData.status,
          dueDate: formData.dueDate,
          items: parsedItems
        });
        setSnack({ open: true, severity: "success", message: "Invoice created successfully" });
      }
      setInvoiceEditDialogOpen(false);
      await loadData();
    } catch (err) {
      console.error('Failed to save invoice:', err);
      setSnack({ open: true, severity: "error", message: "Failed to save invoice" });
    }
  };

  // --- All invoices table (dialog) ---
  useEffect(() => {
    if (!invoiceDialogOpen) return;
    // refresh invoices when dialog opens
    loadData();
  }, [invoiceDialogOpen, loadData]);

  // --- Receipt preview component ---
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

  // --- Render ---
  return (
    <Fade in timeout={400}>
      <Box sx={{ minHeight: "100vh", bgcolor: "#f5f7fa", p: 3 }}>
        <Container maxWidth="xl">
          <Stack direction="row" alignItems="center" spacing={2} mb={1}>
            <Box sx={{ bgcolor: 'primary.main', color: 'white', p: 1.5, borderRadius: 2, display: 'flex' }}>
              <ReceiptIcon />
            </Box>
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="h5" fontWeight={700}>Invoices & Billing</Typography>
              <Typography variant="body2" color="text.secondary">
                Billing-first layout (F1: Focus scan | F2: Add selected | F3: Remove last | Shift+F3: Clear all | Alt+B: Focus scan)
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} alignItems="center">
             </Stack>
          </Stack>

          <Grid container spacing={2}>
            {/* Billing occupies main area (full width when requested) */}
            <Grid item xs={12} md={billingFullscreen ? 12 : 12}>
              <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                <CardHeader
                  title={<Typography variant="h6" fontWeight={700}>Billing</Typography>}
                  action={
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Tooltip title={billingFullscreen ? "Exit fullscreen billing" : "Fullscreen billing"}>
                        <IconButton onClick={() => setBillingFullscreen((s) => !s)} size="small">
                          {billingFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
                        </IconButton>
                      </Tooltip>
                       <Button variant="outlined" onClick={() => { setDraftsDialogOpen(true); loadDraftsToState(); }}>Drafts</Button>
             
                      <Button startIcon={<DownloadIcon />} variant="outlined" onClick={exportInvoices}>Export</Button>

                      {/* Clear All button (new) */}
                      <Button
                        startIcon={<DeleteSweepIcon />}
                        variant="outlined"
                        color="error"
                        onClick={clearAllItems}
                        disabled={!items || items.length === 0}
                        sx={{ textTransform: 'none' }}
                      >
                        Clear All
                      </Button>

                     <Button size="small" onClick={() => setInvoiceDialogOpen(true)}>Open Invoices</Button>
                    </Stack>
                  }
                  subheader={<Typography variant="body2" color="text.secondary">Products loaded: {Array.isArray(products) ? products.length : 0}</Typography>}
                  sx={{ pb: 0 }}
                />
                <CardContent sx={{ pt: 1 }}>
                  {/* Draft Items moved up and tightened spacing */}
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                      <Typography variant="subtitle1" fontWeight={700}>Draft Items</Typography>
                      <Chip label={items.length} color="primary" size="small" />
                    </Box>
                    <Box>
                      {/* kept small controls / export above table */}
                      <FormControlLabel control={<Checkbox checked={printAfterCreate} onChange={(e) => setPrintAfterCreate(e.target.checked)} size="small" />} label="Print after create" />
                    </Box>
                  </Stack>

                  <Grid container spacing={1} alignItems="center" sx={{ mb: 1 }}>
                    <Grid item xs={12} sm={6} md={3}>
                      <TextField label="Customer name" size="small" value={customerName} onChange={(e) => setCustomerName(e.target.value)} fullWidth />
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                      <TextField label="Customer phone" size="small" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} fullWidth />
                    </Grid>

                    <Grid item xs={12} sm={12} md={billingFullscreen ? 6 : 5}>
                      <Box sx={{ minWidth: 1 }}>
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
                                startAdornment: (<InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>),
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
                                  fontSize: "0.98rem", // slightly larger input text
                                },
                              }}
                            />
                          )}
                          ListboxProps={{ style: { maxHeight: 260 } }}
                          renderOption={(props, option) => (
                            <li {...props} key={option._id || option.itemCode}>
                              <Stack direction="row" justifyContent="space-between" sx={{ width: "100%" }}>
                                <Typography noWrap variant="body2">{option.itemCode ? `${option.itemCode} — ${option.name}` : option.name}</Typography>
                                <Typography variant="caption" color="text.secondary">{option.openingStockQuantity ?? "—"}</Typography>
                              </Stack>
                            </li>
                          )}
                          fullWidth
                          clearOnBlur
                          size="small"
                        />
                      </Box>
                    </Grid>

                    <Grid item xs={12} sm={6} md={billingFullscreen ? 3 : 1}>
                      <FormControl fullWidth size="small">
                        <InputLabel>Txn</InputLabel>
                        <Select value={txnType} label="Txn" onChange={(e) => setTxnType(e.target.value)}>
                          <MenuItem value="sale">Sale</MenuItem>
                          <MenuItem value="return">Return</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                  </Grid>

                  {/* Bigger table styles: larger font and more vertical padding */}
                  <TableContainer component={Paper} variant="outlined" sx={{
                    mb: 1,
                    maxHeight: billingFullscreen ? 'calc(100vh - 260px)' : 360,
                    '& .MuiTableCell-root': { py: 0.5, fontSize: '0.97rem' }, // larger rows & text
                    '& .MuiTableHead-root .MuiTableCell-root': { fontWeight: 700 }
                  }}>
                    <Table size="medium" stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ width: 110 }}>Code</TableCell>
                          <TableCell>Product</TableCell>
                          <TableCell sx={{ width: 110 }}>Qty</TableCell>
                          <TableCell sx={{ width: 110 }}>Price</TableCell>
                          <TableCell sx={{ width: 110 }}>Disc%</TableCell>
                          <TableCell sx={{ width: 100 }}>GST%</TableCell>
                          <TableCell align="right" sx={{ width: 140 }}>Line Total</TableCell>
                          <TableCell align="center" sx={{ width: 80 }}>Remove</TableCell>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {items.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={8} align="center" sx={{ py: 8 }}>
                              <Typography color="text.secondary">No items — scan or search to add</Typography>
                            </TableCell>
                          </TableRow>
                        ) : items.map((it) => {
                          const { total } = computeLine(it);
                          return (
                            <TableRow key={it.product} hover>
                              <TableCell sx={{ fontSize: '0.95rem' }}>{it.itemCode}</TableCell>
                              <TableCell sx={{ fontSize: '0.95rem' }}>{it.name}</TableCell>
                              <TableCell>
                                <TextField
                                  size="small"
                                  type="number"
                                  value={it.quantity ?? (txnType === "return" ? -1 : 1)}
                                  onChange={(e) => {
                                    let val = e.target.value;
                                    // coerce sign for return transactions
                                    if (txnType === 'return') {
                                      // allow user to type positive but store negative
                                      const n = Number(val || 0);
                                      val = n > 0 ? -Math.abs(n) : n;
                                    }
                                    setQty(it.product, val);
                                  }}
                                  inputProps={{ min: txnType === "return" ? -99999 : 1, max: it.maxQty || 99999 }}
                                  sx={{ width: 90 }}
                                />
                              </TableCell>
                              <TableCell sx={{ fontSize: '0.95rem' }}>₹{Number(it.price).toFixed(2)}</TableCell>
                              <TableCell>
                                <TextField size="small" type="number" value={it.discount ?? 0} onChange={(e) => setDisc(it.product, e.target.value)} inputProps={{ min: 0, max: 100 }} sx={{ width: 90 }} />
                              </TableCell>
                              <TableCell sx={{ fontSize: '0.95rem' }}>{it.gst ?? 0}%</TableCell>
                              <TableCell align="right"><Typography fontWeight={700}>{money(total)}</Typography></TableCell>
                              <TableCell align="center">
                                <Tooltip title="Remove">
                                  <IconButton color="error" onClick={() => removeLine(it.product)} size="small"><DeleteIcon fontSize="small" /></IconButton>
                                </Tooltip>
                              </TableCell>
                            </TableRow>
                          );
                        })}

                        {items.length > 0 && (
                          <>
                            <TableRow>
                              <TableCell colSpan={5} align="right">Subtotal</TableCell>
                              <TableCell colSpan={2} align="right">{money(subtotal)}</TableCell>
                              <TableCell />
                            </TableRow>
                            <TableRow>
                              <TableCell colSpan={5} align="right">Total GST</TableCell>
                              <TableCell colSpan={2} align="right">{money(gstTotal)}</TableCell>
                              <TableCell />
                            </TableRow>
                            <TableRow>
                              <TableCell colSpan={5} align="right">Bill Discount %</TableCell>
                              <TableCell colSpan={2} align="right">
                                <TextField size="small" type="number" value={billDiscount} onChange={(e) => setBillDiscount(Number(e.target.value || 0))} inputProps={{ min: 0, max: 100 }} sx={{ width: 100 }} />
                              </TableCell>
                              <TableCell />
                            </TableRow>
                            <TableRow>
                              <TableCell colSpan={5} align="right"><Typography fontWeight={700}>Grand Total</Typography></TableCell>
                              <TableCell colSpan={2} align="right"><Typography fontWeight={800}>{money(grandTotal)}</Typography></TableCell>
                              <TableCell />
                            </TableRow>
                          </>
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>

                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1 }}>
                    <Box />
                    <Stack direction="row" spacing={2}>
                      <Button startIcon={<ReceiptLongIcon />} variant="outlined" onClick={() => { setPreviewInvoice({ items, customerName, customerPhone, subtotal, gstTotal, totalAmount: grandTotal }); setPreviewOpen(true); }}>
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
          </Grid>
        </Container>

        {/* Drafts dialog */}
        <Dialog open={draftsDialogOpen} onClose={() => setDraftsDialogOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>Drafts</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              <Stack direction="row" spacing={1}>
                <TextField size="small" placeholder="New draft name (optional)" value={newDraftName} onChange={(e) => setNewDraftName(e.target.value)} fullWidth onKeyDown={(e) => { if (e.key === 'Enter') { createNewDraftAndActivate(newDraftName || undefined); setNewDraftName(''); } }} />
                <Button variant="contained" onClick={() => { createNewDraftAndActivate(newDraftName || undefined); setNewDraftName(''); }}>Create</Button>
              </Stack>

              {drafts.length === 0 ? (
                <Typography color="text.secondary">No drafts yet — create one or start billing to auto-save.</Typography>
              ) : (
                drafts.map((d) => (
                  <Paper key={d.id} variant="outlined" sx={{ p: 1 }}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap>
                    {d.name} • {d.items?.length || 0} items • updated {new Date(d.updatedAt).toLocaleString()}
                  </Typography>
                </Box>

                      <Stack direction="row" spacing={1}>
                        {renamingDraftId === d.id ? (
                          <>
                            <TextField size="small" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') renameDraft(d.id, renameValue); if (e.key === 'Escape') { setRenamingDraftId(null); setRenameValue(''); } }} />
                            <Button size="small" onClick={() => renameDraft(d.id, renameValue)}>Save</Button>
                            <Button size="small" onClick={() => { setRenamingDraftId(null); setRenameValue(''); }}>Cancel</Button>
                          </>
                        ) : (
                          <>
                            <Button size="small" onClick={() => { applyDraftToUI(d); setSnack({ open: true, severity: "success", message: "Draft loaded" }); }}>Load</Button>
                            <Button size="small" onClick={() => { setRenamingDraftId(d.id); setRenameValue(d.name); }}>Rename</Button>
                            <Button size="small" color="error" onClick={() => deleteDraftById(d.id)}>Delete</Button>
                          </>
                        )}
                      </Stack>
                    </Stack>
                  </Paper>
                ))
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => { setDraftsDialogOpen(false); loadDraftsToState(); }}>Close</Button>
            <Button color="error" onClick={clearAllDrafts}>Clear All</Button>
          </DialogActions>
        </Dialog>

      {/* Full invoices dialog (opened from "Open Invoices" button) */}
<Dialog open={invoiceDialogOpen} onClose={() => setInvoiceDialogOpen(false)} maxWidth="lg" fullWidth>
  <DialogTitle>
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
      <Typography variant="h6">All Invoices</Typography>

      {/* Search input inside dialog */}
      <TextField
        size="small"
        placeholder="Search invoices by bill#, customer or email..."
        value={searchInvoices}
        onChange={(e) => setSearchInvoices(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" />
            </InputAdornment>
          ),
        }}
        sx={{ width: { xs: "100%", sm: 360 } }}
      />
    </Box>
  </DialogTitle>

  <DialogContent dividers>
    <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 500 }}>
      <Table stickyHeader size="small">
        <TableHead>
          <TableRow>
            <TableCell>#</TableCell>
            <TableCell>Customer</TableCell>
            <TableCell align="right">Amount</TableCell>
            <TableCell>Status</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {filteredInvoices.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} align="center">
                <Typography color="text.secondary">No invoices found.</Typography>
              </TableCell>
            </TableRow>
          ) : (
            filteredInvoices.map((inv) => (
              <TableRow
                key={inv._id}
                hover
                onClick={() => { setPreviewInvoice(inv); setPreviewOpen(true); }}
                sx={{ cursor: "pointer" }}
              >
                <TableCell>{inv.billNumber || (inv._id || "").slice(-6)}</TableCell>
                <TableCell>{inv.customerName}</TableCell>
                <TableCell align="right">{money(inv.totalAmount)}</TableCell>
                <TableCell>
                  <Chip
                    label={inv.status || "pending"}
                    size="small"
                    sx={{ textTransform: "capitalize" }}
                    color={inv.status === "paid" ? "success" : inv.status === "overdue" ? "error" : "warning"}
                  />
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="Edit">
                    <IconButton
                      size="small"
                      onClick={(e) => { e.stopPropagation(); handleOpenEditDialog(inv); }}
                    >
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={(e) => { e.stopPropagation(); handleDelete(inv._id); }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Print">
                    <IconButton
                      size="small"
                      onClick={(e) => { e.stopPropagation(); openPrint(inv._id); }}
                    >
                      <PrintIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>
  </DialogContent>

  <DialogActions>
    <Button onClick={() => setInvoiceDialogOpen(false)}>Close</Button>
  </DialogActions>
</Dialog>


        {/* Preview dialog */}
        <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>Receipt Preview</DialogTitle>
          <DialogContent dividers>
            <ReceiptPreview invoice={previewInvoice} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPreviewOpen(false)}>Close</Button>
            <Button variant="contained" startIcon={<PrintIcon />} onClick={async () => {
                  if (!previewInvoice?._id) return window.print();
                  try {
                    const token = localStorage.getItem("token");
                    const r = await api.get(`/invoices/${previewInvoice._id}/pdf`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, responseType: "blob" });
                    const blob = new Blob([r.data], { type: "application/pdf" });
                    const url = window.URL.createObjectURL(blob);
                    const w = window.open(url);
                    if (w) w.onload = () => { try { w.print(); } finally { window.URL.revokeObjectURL(url); } };
                    if (!w) setTimeout(() => window.URL.revokeObjectURL(url), 5000);
                  } catch (err) {
                    console.error("print preview error", err);
                    setSnack({ open: true, severity: "error", message: "Could not open print preview." });
                  }
            }}>
              Print
            </Button>
          </DialogActions>
        </Dialog>

        {/* Invoice create/edit dialog */}
        <Dialog open={invoiceEditDialogOpen} onClose={() => setInvoiceEditDialogOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>
            <Typography variant="h6" fontWeight={700}>{editMode ? 'Edit Invoice' : 'Create New Invoice'}</Typography>
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              <TextField label="Invoice Number" value={formData.invoiceNumber} onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })} fullWidth />
              <TextField label="Customer Name" value={formData.customerName} onChange={(e) => setFormData({ ...formData, customerName: e.target.value })} fullWidth />
              <TextField label="Customer Email" value={formData.customerEmail} onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })} fullWidth />
              <TextField label="Amount" disabled type="number" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} fullWidth InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} />
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select value={formData.status} label="Status" onChange={(e) => setFormData({ ...formData, status: e.target.value })}>
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="paid">Paid</MenuItem>
                  <MenuItem value="overdue">Overdue</MenuItem>
                </Select>
              </FormControl>
              <TextField label="Due Date" type="date" value={formData.dueDate} onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })} InputLabelProps={{ shrink: true }} fullWidth />
              <TextField label="Items (JSON)" value={formData.items} onChange={(e) => setFormData({ ...formData, items: e.target.value })} fullWidth multiline rows={3} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setInvoiceEditDialogOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={handleSaveInvoiceFromDialog}>{editMode ? 'Update' : 'Create'}</Button>
          </DialogActions>
        </Dialog>

        {/* Snackbar */}
        <Snackbar open={snack.open} autoHideDuration={3000} onClose={() => setSnack((s) => ({ ...s, open: false }))} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
          <Alert onClose={() => setSnack((s) => ({ ...s, open: false }))} severity={snack.severity} sx={{ width: '100%' }}>
            {snack.message}
          </Alert>
        </Snackbar>
      </Box>
    </Fade>
  );
}
