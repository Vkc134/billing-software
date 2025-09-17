import Expense from "../models/expenseModel.js";

const ExpenseController = {
  // 📌 Add manual expense
  addExpense: async (req, res) => {
    try {
      const { category, note, amount } = req.body;
      const numericAmount = Number(amount);

      if (isNaN(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({ message: "Amount must be a valid number" });
      }

      const expense = await Expense.create({
        type: "manual",
        category,
        note,
        amount: numericAmount,
      });

      res.status(201).json(expense);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },

  // 📌 Auto-add investment expense (from invoice)
  addInvestmentExpense: async (invoice) => {
    try {
      const amount = Number(invoice.totalAmount);
      if (isNaN(amount) || amount <= 0) {
        console.warn("Skipping expense: invalid or zero totalAmount", invoice.totalAmount);
        return;
      }

      await Expense.create({
        type: "investment",
        category: "invoice",
        note: `Invoice #${invoice.billNumber}`,
        amount: amount,
        createdAt: invoice.createdAt || new Date(),
      });
    } catch (err) {
      console.error("Error adding investment expense:", err.message);
    }
  },

  // 📌 Get all expenses
  getExpenses: async (req, res) => {
    try {
      const expenses = await Expense.find().sort({ createdAt: -1 });
      res.json(expenses);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },

  // 📌 Get summary (total manual + investment)
  getSummary: async (req, res) => {
    try {
      const expenses = await Expense.aggregate([
        {
          $group: {
            _id: "$type",
            total: { $sum: "$amount" },
          },
        },
      ]);

      const summary = expenses.reduce((acc, e) => {
        acc[e._id] = e.total;
        return acc;
      }, {});

      res.json(summary);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
};

export default ExpenseController;
