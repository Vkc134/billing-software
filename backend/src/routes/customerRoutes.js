import express from "express";
import Customer from "../models/customerModel.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// Get all customers
router.get("/", authMiddleware, async (req, res) => {
  try {
    const customers = await Customer.find();
    res.json(customers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create customer
router.post("/", authMiddleware, async (req, res) => {
  try {
    const customer = new Customer(req.body);
    await customer.save();
    res.status(201).json(customer);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

export default router;
