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
import dashboardRoutes from "./routes/dashboardRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import supplierRoutes from "./routes/supplierRoutes.js";

dotenv.config();

const app = express();

// --- CORS (must be before routes) ---
const ALLOWED_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
];

app.use(
  cors({
    origin(origin, cb) {
      // allow server-to-server, curl, and same-origin (no Origin header)
      if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
      return cb(new Error(`Not allowed by CORS: ${origin}`));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    // If you use cookies/sessions, set credentials: true and handle it accordingly.
    credentials: false,
    optionsSuccessStatus: 204, // for legacy browsers
    maxAge: 86400, // cache preflight for a day
  })
);
// Explicitly handle all OPTIONS preflight
app.options("*", cors());

// --- Body & logs ---
app.use(express.json());
app.use(morgan("dev"));

// --- DB ---
mongoose
  .connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/vyapar", { autoIndex: true })
  .then(() => console.log("✅ MongoDB connected"))
  .catch((e) => {
    console.error("❌ MongoDB Error:", e.message);
    process.exit(1);
  });

// --- Health ---
app.get("/api/health", (_req, res) => res.json({ ok: true }));

// --- Routes ---
app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/suppliers", supplierRoutes);

// --- Root ---
app.get("/", (_req, res) => res.send("Vyapar backend running ✅"));

// --- 404 ---
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// --- Error handler ---
app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err.message || err);
  // If it's a CORS origin error, respond cleanly so browser shows it
  if (err.message && err.message.startsWith("Not allowed by CORS")) {
    return res.status(403).json({ message: err.message });
  }
  res.status(err.status || 500).json({ message: err.message || "Internal Server Error" });
});

const PORT = process.env.PORT || 5002;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
