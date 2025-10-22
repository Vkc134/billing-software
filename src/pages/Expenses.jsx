// src/pages/Expenses.js
import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  Box,
  Container,
  Paper,
  Typography,
  Stack,
  TextField,
  Tabs,
  Tab,
  Button,
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  CircularProgress,
  Alert,
  Divider,
  Fade,
} from "@mui/material";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import { CSVLink } from "react-csv";
import api from "../services/api";

/**
 * Expenses page — combines a clean header/UI with a robust expenses/profit tracker
 * - Loads products & invoices (robust parsing)
 * - Category filter (by product name/category)
 * - Daily / Monthly / Yearly tabs
 * - Summary cards, trend chart, CSV export, detailed table
 */

// helpers
const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const endOfDay = (d) => {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
};

const safeGet = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);

export default function Expenses() {
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [tab, setTab] = useState(0); // 0 = daily, 1 = monthly, 2 = yearly
  const [categoryFilter, setCategoryFilter] = useState("");

  const [fromDate, setFromDate] = useState(() => startOfDay(new Date()));
  const [toDate, setToDate] = useState(() => endOfDay(new Date()));

  // load data robustly
  const loadData = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      // fetch both in parallel; handle different response shapes
      const [pRes, iRes] = await Promise.allSettled([api.get("/products", { headers }), api.get("/invoices", { headers })]);

      // products
      let loadedProducts = [];
      if (pRes.status === "fulfilled") {
        const raw = pRes.value?.data;
        loadedProducts = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.products)
          ? raw.products
          : Array.isArray(raw?.data)
          ? raw.data
          : [];
      }

      // invoices
      let loadedInvoices = [];
      if (iRes.status === "fulfilled") {
        const raw = iRes.value?.data;
        loadedInvoices = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.invoices)
          ? raw.invoices
          : Array.isArray(raw?.data)
          ? raw.data
          : [];
      }

      setProducts(loadedProducts);
      setInvoices(loadedInvoices);
    } catch (e) {
      console.error("Failed to load expenses data:", e);
      setError(e?.response?.data?.message || e.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // helpers to extract invoice fields safely
  const extractItems = (inv) => {
    // possible shapes: inv.items, inv.lineItems, inv.products, inv.data.items...
    if (!inv) return [];
    if (Array.isArray(inv.items)) return inv.items;
    if (Array.isArray(inv.lineItems)) return inv.lineItems;
    if (Array.isArray(inv.products)) return inv.products;
    if (Array.isArray(inv.data?.items)) return inv.data.items;
    return [];
  };

  // compute invested (cost) and sales for a single invoice's items
  const calculateInvestedCost = (invoiceItems = []) => {
    let total = 0;
    for (const item of invoiceItems) {
      const productId = item.product || item.productId || item._id || item.id || item.sku;
      const qty = safeGet(item.quantity ?? item.qty ?? item.count ?? 0, 0);
      const prod =
        products.find((p) => String(p._id || p.id || p.sku) === String(productId)) ||
        products.find((p) => String(p.itemCode || p.code) === String(productId)) ||
        null;
      // product purchase/cost fallback keys: cost, purchasePrice, landedCost, price
      const cost = prod ? safeGet(prod.cost ?? prod.purchasePrice ?? prod.landedCost ?? prod.price ?? 0, 0) : 0;
      total += cost * qty;
    }
    return total;
  };

  const calculateSales = (invoiceItems = []) => {
    let total = 0;
    for (const item of invoiceItems) {
      const qty = safeGet(item.quantity ?? item.qty ?? item.count ?? 0, 0);
      const priceFromItem = safeGet(item.price ?? item.salePrice ?? item.unitPrice ?? 0, 0);
      total += priceFromItem * qty;
    }
    return total;
  };

  // Filtering invoices for time windows
  const isInRange = (date) => {
    const ts = +new Date(date);
    return ts >= +fromDate && ts <= +toDate;
  };

  const filteredInvoicesByRange = useMemo(() => {
    return invoices.filter((inv) => {
      const d = inv.createdAt ?? inv.date ?? inv.invoiceDate ?? inv.issuedAt ?? inv.billDate ?? Date.now();
      return isInRange(d);
    });
  }, [invoices, fromDate, toDate]);

  // split into daily/monthly/yearly lists derived from current date selection (for UI tabs)
  const today = useMemo(() => new Date(), []);
  const dailyInvoices = useMemo(
    () => filteredInvoicesByRange.filter((inv) => new Date(inv.createdAt ?? inv.date).toDateString() === new Date().toDateString()),
    [filteredInvoicesByRange]
  );
  const monthlyInvoices = useMemo(
    () =>
      filteredInvoicesByRange.filter(
        (inv) => {
          const d = new Date(inv.createdAt ?? inv.date);
          const now = new Date();
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }
      ),
    [filteredInvoicesByRange]
  );
  const yearlyInvoices = useMemo(
    () =>
      filteredInvoicesByRange.filter((inv) => new Date(inv.createdAt ?? inv.date).getFullYear() === new Date().getFullYear()),
    [filteredInvoicesByRange]
  );

  const activeInvoices = tab === 0 ? dailyInvoices : tab === 1 ? monthlyInvoices : yearlyInvoices;

  // apply category filter when calculating summaries and charts: we will check product's category or name
  const invoiceItemsWithCategoryFiltered = (inv) => {
    const items = extractItems(inv);
    if (!categoryFilter?.trim()) return items;
    const q = categoryFilter.trim().toLowerCase();
    // keep item if its product matches filter
    return items.filter((it) => {
      const productId = it.product || it.productId || it._id || it.id || it.sku;
      const prod =
        products.find((p) => String(p._id || p.id || p.sku) === String(productId)) ||
        products.find((p) => String(p.itemCode || p.code) === String(productId)) ||
        null;
      const prodName = String(prod?.name ?? prod?.title ?? "").toLowerCase();
      const prodCat = String(prod?.category ?? prod?.type ?? "").toLowerCase();
      return prodName.includes(q) || prodCat.includes(q) || String(it.name ?? it.description ?? "").toLowerCase().includes(q);
    });
  };

  // summary (invested, sales, profit)
  const getSummary = useCallback(
    (list) => {
      let invested = 0;
      let sales = 0;
      for (const inv of list) {
        const items = invoiceItemsWithCategoryFiltered(inv);
        invested += calculateInvestedCost(items);
        sales += calculateSales(items);
      }
      const profit = sales - invested;
      return { invested, sales, profit };
    },
    [products, categoryFilter, calculateInvestedCost, calculateSales] // calculate* are stable functions but included for clarity
  );

  const summaries = [
    getSummary(dailyInvoices),
    getSummary(monthlyInvoices),
    getSummary(yearlyInvoices),
  ];

  // chart data: map invoices to date points (simple - one row per invoice)
  const chartData = useMemo(() => {
    // sort activeInvoices by date
    const copy = (activeInvoices || []).slice().sort((a, b) => new Date(a.createdAt ?? a.date) - new Date(b.createdAt ?? b.date));
    return copy.map((inv) => {
      const items = invoiceItemsWithCategoryFiltered(inv);
      const invested = calculateInvestedCost(items);
      const sales = calculateSales(items);
      const profit = sales - invested;
      return {
        date: new Date(inv.createdAt ?? inv.date).toLocaleDateString(),
        invested,
        sales,
        profit,
      };
    });
  }, [activeInvoices, products, categoryFilter]);

  // CSV data
  const csvData = useMemo(() => {
    return (activeInvoices || []).map((inv) => {
      const items = invoiceItemsWithCategoryFiltered(inv);
      const invested = calculateInvestedCost(items);
      const sales = calculateSales(items);
      const profit = sales - invested;
      return {
        Invoice: inv.billNumber || inv._id || inv.id || "",
        Date: new Date(inv.createdAt ?? inv.date).toLocaleString(),
        Invested: invested.toFixed(2),
        Sales: sales.toFixed(2),
        Profit: profit.toFixed(2),
      };
    });
  }, [activeInvoices, products, categoryFilter]);

  // quick date helpers
  const quickToday = () => {
    const d = new Date();
    setFromDate(startOfDay(d));
    setToDate(endOfDay(d));
    setTab(0);
  };
  const quickLast7 = () => {
    const d = new Date();
    const from = new Date(d);
    from.setDate(d.getDate() - 6);
    setFromDate(startOfDay(from));
    setToDate(endOfDay(d));
    setTab(1);
  };
  const quickThisMonth = () => {
    const d = new Date();
    setFromDate(startOfDay(new Date(d.getFullYear(), d.getMonth(), 1)));
    setToDate(endOfDay(new Date()));
    setTab(1);
  };

  // date inputs formatting value helpers
  const dateInputValue = (d) => new Date(d).toISOString().slice(0, 10);

  return (
    <Fade in timeout={400}>
      <Container maxWidth="lg" sx={{ py: 4 }}>
        {/* Header */}
        <Box sx={{ display: "flex", alignItems: "center", mb: 4, gap: 2 }}>
          <Box
            sx={{
              bgcolor: "primary.main",
              color: "white",
              p: 1.5,
              borderRadius: 2,
              display: "flex",
            }}
          >
            <AccountBalanceWalletIcon />
          </Box>

          <Box sx={{ flex: 1 }}>
            <Typography variant="h5" fontWeight={700}>
              Expenses & Profit
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Track invested cost vs sales and see profit trends
            </Typography>
          </Box>

          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" onClick={quickToday}>
              Today
            </Button>
            <Button size="small" variant="outlined" onClick={quickLast7}>
              Last 7
            </Button>
            <Button size="small" variant="outlined" onClick={quickThisMonth}>
              This month
            </Button>
          </Stack>
        </Box>

        <Paper elevation={0} sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
          {/* Filters & Tabs */}
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems="center" mb={3}>
            <TextField
              label="Filter by category / product"
              placeholder="e.g. groceries, electronics"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              size="small"
              sx={{ flex: 1 }}
            />

            <Tabs value={tab} onChange={(e, val) => setTab(val)} sx={{ minWidth: 240 }}>
              <Tab label="Daily" />
              <Tab label="Monthly" />
              <Tab label="Yearly" />
            </Tabs>

            <Stack direction="row" spacing={1} alignItems="center" sx={{ ml: "auto" }}>
              <TextField
                label="From"
                type="date"
                size="small"
                value={dateInputValue(fromDate)}
                onChange={(e) => setFromDate(startOfDay(new Date(e.target.value)))}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                label="To"
                type="date"
                size="small"
                value={dateInputValue(toDate)}
                onChange={(e) => setToDate(endOfDay(new Date(e.target.value)))}
                InputLabelProps={{ shrink: true }}
              />
            </Stack>
          </Stack>

          <Divider sx={{ mb: 3 }} />

          {/* Loading / Error */}
          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
              <CircularProgress />
            </Box>
          ) : error ? (
            <Alert severity="error" sx={{ mb: 3 }}>
              {error}
            </Alert>
          ) : null}

          {/* Summaries */}
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} mb={3}>
            <Paper sx={{ p: 2, flex: 1 }}>
              <Typography variant="body2" color="text.secondary">
                Total Invested
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                ₹{(summaries[tab]?.invested ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </Typography>
            </Paper>
            <Paper sx={{ p: 2, flex: 1 }}>
              <Typography variant="body2" color="text.secondary">
                Total Sales
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                ₹{(summaries[tab]?.sales ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </Typography>
            </Paper>
            <Paper sx={{ p: 2, flex: 1 }}>
              <Typography variant="body2" color="text.secondary">
                Profit / Loss
              </Typography>
              <Typography variant="h5" fontWeight={800} color={(summaries[tab]?.profit ?? 0) >= 0 ? "success.main" : "error.main"}>
                ₹{(summaries[tab]?.profit ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </Typography>
            </Paper>
          </Stack>

          {/* Chart */}
          <Paper sx={{ p: 2, mb: 3 }}>
            <Typography variant="h6" gutterBottom>
              Trend
            </Typography>
            {chartData.length === 0 ? (
              <Box sx={{ py: 6, textAlign: "center", color: "text.secondary" }}>
                <Typography>No data to show the chart — try widening the date range or removing the category filter.</Typography>
              </Box>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip formatter={(value) => `₹${Number(value).toLocaleString()}`} />
                  <Line type="monotone" dataKey="invested" name="Invested" stroke="#8884d8" dot={false} />
                  <Line type="monotone" dataKey="sales" name="Sales" stroke="#82ca9d" dot={false} />
                  <Line type="monotone" dataKey="profit" name="Profit" stroke="#ffc658" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Paper>

          {/* Export & Table */}
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems="center" justifyContent="space-between" mb={2}>
            <Typography variant="subtitle1">Detailed invoices ({activeInvoices.length})</Typography>
            <Stack direction="row" spacing={1}>
              <CSVLink data={csvData} filename={`expenses_${tab === 0 ? "daily" : tab === 1 ? "monthly" : "yearly"}.csv`} style={{ textDecoration: "none" }}>
                <Button variant="contained" size="small">Export CSV</Button>
              </CSVLink>
              <Button variant="outlined" size="small" onClick={loadData}>Refresh</Button>
            </Stack>
          </Stack>

          <TableContainer component={Paper} sx={{ maxHeight: 420 }}>
            <Table stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Invoice #</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell align="right">Invested</TableCell>
                  <TableCell align="right">Sales</TableCell>
                  <TableCell align="right">Profit / Loss</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {activeInvoices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 6, color: "text.secondary" }}>
                      No invoices in this view.
                    </TableCell>
                  </TableRow>
                ) : (
                  activeInvoices.map((inv) => {
                    const items = invoiceItemsWithCategoryFiltered(inv);
                    const invested = calculateInvestedCost(items);
                    const sales = calculateSales(items);
                    const profit = sales - invested;
                    return (
                      <TableRow key={inv._id || inv.id || Math.random()}>
                        <TableCell>{inv.billNumber || inv._id || inv.id || "—"}</TableCell>
                        <TableCell>{new Date(inv.createdAt ?? inv.date ?? Date.now()).toLocaleString()}</TableCell>
                        <TableCell align="right">₹{invested.toLocaleString(undefined, { maximumFractionDigits: 2 })}</TableCell>
                        <TableCell align="right">₹{sales.toLocaleString(undefined, { maximumFractionDigits: 2 })}</TableCell>
                        <TableCell align="right" sx={{ color: profit >= 0 ? "success.main" : "error.main", fontWeight: 700 }}>
                          ₹{profit.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Container>
    </Fade>
  );
}
