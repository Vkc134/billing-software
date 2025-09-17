import React, { useEffect, useState } from "react";
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Divider,
  Box,
  CircularProgress,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
} from "@mui/material";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  BarChart,
  Bar,
} from "recharts";
import { ArrowUpward, ArrowDownward } from "@mui/icons-material";
import api from "../services/api";

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const res = await api.get("/dashboard/summary");
        setSummary(res.data);
      } catch (err) {
        console.error("Dashboard fetch failed:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSummary();
  }, []);

  if (loading || !summary) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "100vh",
          bgcolor: "#f4f6f8",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  // ===== Derived Data =====
  const totalRevenue = summary.recentInvoices.reduce(
    (sum, inv) => sum + inv.totalAmount,
    0
  );
  const profit = totalRevenue - summary.totalExpenses;

  // Growth % (dummy logic for demo, can be adjusted with real data)
  const revenueGrowth = ((totalRevenue - 8000) / 8000) * 100; // assuming last month = 8000
  const expensesGrowth = ((summary.totalExpenses - 5000) / 5000) * 100; // assuming last month = 5000

  const growthIndicator = (value) => {
    const positive = value >= 0;
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          mt: 1,
          color: positive ? "green" : "red",
          fontSize: "0.85rem",
        }}
      >
        {positive ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />}
        {Math.abs(value).toFixed(1)}%
      </Box>
    );
  };

  return (
    <Box sx={{ p: 3, bgcolor: "#f4f6f8", minHeight: "100vh" }}>
      {/* Title */}
      <Typography variant="h4" fontWeight="bold" gutterBottom>
        📊 Business Dashboard
      </Typography>

      {/* ===== Quick Stats ===== */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {[
          { label: "Invoices", value: summary.invoicesCount },
          { label: "Products", value: summary.productsCount },
          { label: "Customers", value: summary.customersCount },
          {
            label: "Expenses",
            value: `₹${summary.totalExpenses}`,
            growth: growthIndicator(expensesGrowth),
          },
          {
            label: "Revenue",
            value: `₹${totalRevenue.toFixed(2)}`,
            growth: growthIndicator(revenueGrowth),
          },
          { label: "Profit", value: `₹${profit.toFixed(2)}` },
        ].map((stat, idx) => (
          <Grid item xs={12} sm={6} md={2} key={idx}>
            <Card
              sx={{
                borderRadius: 3,
                boxShadow: 3,
                textAlign: "center",
                bgcolor: "white",
                p: 1,
              }}
            >
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                  {stat.label}
                </Typography>
                <Typography variant="h5" fontWeight="bold" color="primary">
                  {stat.value}
                </Typography>
                {stat.growth && stat.growth}
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* ===== Middle Row ===== */}
      <Grid container spacing={3}>
        {/* Sales Trend */}
        <Grid item xs={12} md={8}>
          <Card
            sx={{ p: 3, borderRadius: 3, boxShadow: 3, bgcolor: "white", height: "100%" }}
          >
            <Typography variant="h6" gutterBottom>
              📈 Monthly Sales Trend
            </Typography>
            <Divider sx={{ mb: 2 }} />
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={summary.salesByMonth}>
                <defs>
                  <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1976d2" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#1976d2" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ddd" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#1976d2"
                  fill="url(#salesGradient)"
                />
                <Line
                  type="monotone"
                  dataKey="sales"
                  stroke="#1976d2"
                  strokeWidth={2}
                  dot
                />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </Grid>

        {/* Expenses Breakdown */}
        <Grid item xs={12} md={4}>
          <Card
            sx={{ p: 3, borderRadius: 3, boxShadow: 3, bgcolor: "white" }}
          >
            <Typography variant="h6" gutterBottom>
              💰 Expenses Breakdown
            </Typography>
            <Divider sx={{ mb: 2 }} />
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={summary.expensesByCategory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ddd" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#d32f2f" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Grid>
      </Grid>

      {/* ===== Bottom Row ===== */}
      <Grid container spacing={3} sx={{ mt: 3 }}>
        {/* Recent Invoices */}
        <Grid item xs={12} md={6}>
          <Card
            sx={{ p: 3, borderRadius: 3, boxShadow: 3, bgcolor: "white" }}
          >
            <Typography variant="h6" gutterBottom>
              🧾 Recent Invoices
            </Typography>
            <Divider sx={{ mb: 2 }} />
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>No</TableCell>
                  <TableCell>Customer</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell align="right">Amount</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {summary.recentInvoices.map((inv) => (
                  <TableRow key={inv._id}>
                    <TableCell>{inv.billNumber}</TableCell>
                    <TableCell>{inv.customerName}</TableCell>
                    <TableCell>
                      {new Date(inv.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell align="right">
                      ₹{inv.totalAmount.toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </Grid>

        {/* Top Customers */}
        <Grid item xs={12} md={6}>
          <Card
            sx={{ p: 3, borderRadius: 3, boxShadow: 3, bgcolor: "white" }}
          >
            <Typography variant="h6" gutterBottom>
              👥 Top Customers
            </Typography>
            <Divider sx={{ mb: 2 }} />
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Customer</TableCell>
                  <TableCell align="right">Total Spent</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {summary.topCustomers.map((c, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{c.name}</TableCell>
                    <TableCell align="right">
                      ₹{c.total.toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
