import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";

import User from "./models/userModel.js";
import Product from "./models/productModel.js";
import Invoice from "./models/invoiceModel.js";
import Customer from "./models/customerModel.js";

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/vyapar";

const run = async () => {
  try {
    await mongoose.connect(MONGO_URI);

    // Create admin user
    if (!(await User.findOne({ email: "admin@demo.com" }))) {
      const hashed = await bcrypt.hash("password123", 10);
      await User.create({
        name: "Admin Demo",
        email: "admin@demo.com",
        password: hashed,
      });
    }

    // Create demo product
    const product = await Product.create({
      name: "Demo Pen",
      sku: "PEN-001",
      price: 10,
      quantity: 100,
    });

    // Create demo customer
    const customer = await Customer.create({
      name: "Ravi Traders",
      email: "ravi@example.com",
      phone: "9999999999",
      address: "Hyderabad",
    });

    // Create demo invoice
    await Invoice.create({
      billNumber: 1, // ✅ always number
      customerName: customer.name,
      customerEmail: customer.email,
      items: [{ product: product.name, quantity: 10, price: product.price }],
      totalAmount: 10 * product.price,
    });

    console.log("✅ Database seeded successfully");
    process.exit(0);
  } catch (e) {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  }
};

run();
