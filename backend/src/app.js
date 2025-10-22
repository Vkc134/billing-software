// src/app.js
import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";
import morgan from "morgan";

import userRoutes from "./routes/userRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
import expenseRoutes from "./routes/expenseRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import supplierRoutes from "./routes/supplierRoutes.js";
import dayInOutRouter from "./routes/dayInOutRouter.js";


dotenv.config();
const app = express();

// --- CORS (development: allow all origins) ---
app.use(cors()); // allow all for dev
app.options("*", cors()); // handle preflight requests

// --- Body parser & logs ---
app.use(express.json());
app.use(morgan("dev"));

// --- MongoDB ---
mongoose
  .connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/vyapar", { autoIndex: true })
  .then(() => console.log("✅ MongoDB connected"))
  .catch((e) => {
    console.error("❌ MongoDB Error:", e.message);
    process.exit(1);
  });

// --- Health check ---
app.get("/api/health", (_req, res) => res.json({ ok: true }));

// --- Routes ---
app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/dayinout", dayInOutRouter);

// --- Root ---
app.get("/", (_req, res) => res.send("Vyapar backend running ✅"));

// --- 404 ---
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// --- Error handler ---
app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err.message || err);
  if (err.message && err.message.startsWith("Not allowed by CORS")) {
    return res.status(403).json({ message: err.message });
  }
  res.status(err.status || 500).json({ message: err.message || "Internal Server Error" });
});

// --- Start server ---
const PORT = process.env.PORT || 5002; // use 5002 to avoid conflicts
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
