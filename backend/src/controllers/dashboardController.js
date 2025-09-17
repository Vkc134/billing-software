import Invoice from "../models/invoiceModel.js";
import Product from "../models/productModel.js";
import Customer from "../models/customerModel.js";
import Expense from "../models/expenseModel.js";

const DashboardController = {
  getSummary: async (req, res) => {
    try {
      // ===== COUNTS =====
      const invoicesCount = await Invoice.countDocuments();
      const productsCount = await Product.countDocuments();
      const customersCount = await Customer.countDocuments();
      const expenses = await Expense.find();
      const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);

      // ===== SALES BY MONTH =====
      const invoices = await Invoice.find();
      const monthlySales = {};
      invoices.forEach((inv) => {
        const date = new Date(inv.createdAt);
        const month = date.toLocaleString("default", { month: "short" });
        monthlySales[month] = (monthlySales[month] || 0) + (inv.totalAmount || 0);
      });
      const salesByMonth = Object.keys(monthlySales).map((m) => ({
        month: m,
        sales: monthlySales[m],
      }));

      // ===== EXPENSES BY CATEGORY =====
      const categories = {};
      expenses.forEach((e) => {
        categories[e.category || "Misc"] =
          (categories[e.category || "Misc"] || 0) + (e.amount || 0);
      });
      const expensesByCategory = Object.keys(categories).map((cat) => ({
        name: cat,
        value: categories[cat],
      }));

      // ===== TOP 5 PRODUCTS =====
      const productSales = {};
      invoices.forEach((inv) => {
        if (Array.isArray(inv.items)) {
          inv.items.forEach((item) => {
            const name = item.product?.name || item.product || "Unknown";
            productSales[name] = (productSales[name] || 0) + (item.quantity || 0);
          });
        }
      });
      const topProducts = Object.entries(productSales)
        .map(([name, qty]) => ({ name, qty }))
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 5);

      // ===== RECENT INVOICES =====
      const recentInvoices = await Invoice.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("items.product");

      // ===== TOP CUSTOMERS =====
      const customerTotals = {};
      invoices.forEach((inv) => {
        const name = inv.customerName || "Unknown";
        customerTotals[name] =
          (customerTotals[name] || 0) + (inv.totalAmount || 0);
      });
      const topCustomers = Object.entries(customerTotals)
        .map(([name, total]) => ({ name, total }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);

      res.json({
        invoicesCount,
        productsCount,
        customersCount,
        totalExpenses,
        salesByMonth,
        expensesByCategory,
        topProducts,
        recentInvoices,
        topCustomers,
      });
    } catch (err) {
      console.error("Dashboard summary error:", err);
      res.status(500).json({ message: "Failed to fetch dashboard summary" });
    }
  },
};

export default DashboardController;
