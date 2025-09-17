import React, { useEffect, useState } from "react";
import {
  Box,
  Paper,
  Typography,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Button,
} from "@mui/material";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import { CSVLink } from "react-csv";
import api from "../services/api";

export default function ExpensesTracker() {
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [tab, setTab] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem("token");
        const prodRes = await api.get("/products", { headers: { Authorization: `Bearer ${token}` } });
        setProducts(prodRes.data);

        const invRes = await api.get("/invoices", { headers: { Authorization: `Bearer ${token}` } });
        setInvoices(invRes.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, []);

  const calculateInvestedCost = (invoiceItems) => {
    let total = 0;
    invoiceItems.forEach((item) => {
      const prod = products.find((p) => p._id === item.product);
      if (prod) {
        if (!categoryFilter || prod.name.toLowerCase().includes(categoryFilter.toLowerCase()) || prod.category?.toLowerCase().includes(categoryFilter.toLowerCase())) {
          total += prod.price * item.quantity;
        }
      }
    });
    return total;
  };

  const calculateSales = (invoiceItems) => {
    return invoiceItems.reduce((sum, item) => {
      const prod = products.find((p) => p._id === item.product);
      if (!prod) return sum;
      if (!categoryFilter || prod.name.toLowerCase().includes(categoryFilter.toLowerCase()) || prod.category?.toLowerCase().includes(categoryFilter.toLowerCase())) {
        return sum + item.price * item.quantity;
      }
      return sum;
    }, 0);
  };

  const today = new Date();
  const dailyInvoices = invoices.filter(inv => new Date(inv.createdAt).toDateString() === today.toDateString());
  const monthlyInvoices = invoices.filter(inv => new Date(inv.createdAt).getMonth() === today.getMonth() && new Date(inv.createdAt).getFullYear() === today.getFullYear());
  const yearlyInvoices = invoices.filter(inv => new Date(inv.createdAt).getFullYear() === today.getFullYear());

  const getSummary = (list) => {
    const invested = list.reduce((sum, inv) => sum + calculateInvestedCost(inv.items), 0);
    const sales = list.reduce((sum, inv) => sum + calculateSales(inv.items), 0);
    const profit = sales - invested;
    return { invested, sales, profit };
  };

  const summaries = [getSummary(dailyInvoices), getSummary(monthlyInvoices), getSummary(yearlyInvoices)];

  // Chart data
  const chartData = (list) => {
    return list.map(inv => ({
      date: new Date(inv.createdAt).toLocaleDateString(),
      invested: calculateInvestedCost(inv.items),
      sales: calculateSales(inv.items),
      profit: calculateSales(inv.items) - calculateInvestedCost(inv.items)
    }));
  };

  // CSV export data
  const csvData = (list) => list.map(inv => ({
    Invoice: inv.billNumber || inv._id,
    Date: new Date(inv.createdAt).toLocaleString(),
    Invested: calculateInvestedCost(inv.items).toFixed(2),
    Sales: calculateSales(inv.items).toFixed(2),
    Profit: (calculateSales(inv.items) - calculateInvestedCost(inv.items)).toFixed(2),
  }));

  const activeInvoices = tab === 0 ? dailyInvoices : tab === 1 ? monthlyInvoices : yearlyInvoices;

  return (
    <Box sx={{ p: 3, backgroundColor: "#f5f5f5", minHeight: "100vh" }}>
      <Typography variant="h4" gutterBottom>📊 Expenses & Profit Tracker</Typography>

      {/* Category Filter */}
      <TextField
        label="Filter by Category"
        value={categoryFilter}
        onChange={(e) => setCategoryFilter(e.target.value)}
        sx={{ mb: 3 }}
        fullWidth
      />

      {/* Tabs */}
      <Tabs value={tab} onChange={(e, val) => setTab(val)} sx={{ mb: 3 }}>
        <Tab label="Daily" />
        <Tab label="Monthly" />
        <Tab label="Yearly" />
      </Tabs>

      {/* Summary Cards */}
      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 3 }}>
        <Paper sx={{ p: 2, flex: 1 }}>
          <Typography>Total Invested</Typography>
          <Typography variant="h5">₹{summaries[tab].invested.toFixed(2)}</Typography>
        </Paper>
        <Paper sx={{ p: 2, flex: 1 }}>
          <Typography>Total Sales</Typography>
          <Typography variant="h5">₹{summaries[tab].sales.toFixed(2)}</Typography>
        </Paper>
        <Paper sx={{ p: 2, flex: 1 }}>
          <Typography>Profit / Loss</Typography>
          <Typography variant="h5" color={summaries[tab].profit >= 0 ? "green" : "red"}>
            ₹{summaries[tab].profit.toFixed(2)}
          </Typography>
        </Paper>
      </Box>

      {/* Chart */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="h6" gutterBottom>Trend Chart</Typography>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData(activeInvoices)}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="invested" stroke="#8884d8" name="Invested" />
            <Line type="monotone" dataKey="sales" stroke="#82ca9d" name="Sales" />
            <Line type="monotone" dataKey="profit" stroke="#ffc658" name="Profit" />
          </LineChart>
        </ResponsiveContainer>
      </Paper>

      {/* Export CSV */}
      <Box sx={{ mb: 2 }}>
        <CSVLink
          data={csvData(activeInvoices)}
          filename={`expenses_${tab === 0 ? "daily" : tab === 1 ? "monthly" : "yearly"}.csv`}
        >
          <Button variant="contained">Export CSV</Button>
        </CSVLink>
      </Box>

      {/* Detailed Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead sx={{ backgroundColor: "#e1f5fe" }}>
            <TableRow>
              <TableCell>Invoice #</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Total Invested</TableCell>
              <TableCell>Total Sales</TableCell>
              <TableCell>Profit / Loss</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {activeInvoices.map((inv) => {
              const invested = calculateInvestedCost(inv.items);
              const sales = calculateSales(inv.items);
              const profit = sales - invested;
              return (
                <TableRow key={inv._id} hover>
                  <TableCell>{inv.billNumber || inv._id}</TableCell>
                  <TableCell>{new Date(inv.createdAt).toLocaleString()}</TableCell>
                  <TableCell>₹{invested.toFixed(2)}</TableCell>
                  <TableCell>₹{sales.toFixed(2)}</TableCell>
                  <TableCell style={{ color: profit >= 0 ? "green" : "red" }}>
                    ₹{profit.toFixed(2)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
