import mongoose from "mongoose";
import dotenv from "dotenv";

import User from "./models/userModel.js";
import Product from "./models/productModel.js";
import Invoice from "./models/invoiceModel.js";
import Customer from "./models/customerModel.js";

dotenv.config();
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/vyapar";

const run = async () => {
  try {
    await mongoose.connect(MONGO_URI);

    // Admin user (NO manual hashing; pre-save hook will hash once)
    if (!(await User.findOne({ email: "admin@demo.com" }))) {
      await User.create({
        name: "Admin Demo",
        email: "admin@demo.com",
        password: "password123",
      });
      console.log("✅ Admin user created: admin@demo.com / password123");
    } else {
      console.log("ℹ️ Admin user already exists.");
    }

    // Optional demo product/customer/invoice — adjust to your schemas or remove
    if (!(await Product.findOne({ name: "Demo Pen" }))) {
      await Product.create({
        name: "Demo Pen",
        itemCode: "PEN-001",
        salePrice: 10,
        openingStockQuantity: 100,
      });
    }
    if (!(await Customer.findOne({ email: "ravi@example.com" }))) {
      await Customer.create({
        name: "Ravi Traders",
        email: "ravi@example.com",
        phone: "9999999999",
        address: "Hyderabad",
      });
    }
    if (!(await Invoice.findOne({ billNumber: 1 }))) {
      await Invoice.create({
        billNumber: 1,
        customerName: "Ravi Traders",
        customerEmail: "ravi@example.com",
        items: [{ product: "Demo Pen", quantity: 10, price: 10 }],
        totalAmount: 100,
      });
    }

    console.log("✅ Database seeded successfully");
    process.exit(0);
  } catch (e) {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  }
};

run();
