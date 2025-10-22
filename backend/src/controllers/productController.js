// src/controllers/productController.js
import Product from "../models/productModel.js";
import * as XLSX from "xlsx";

/**
 * Upload products from Excel (expects multer memory storage: req.file.buffer)
 */
export const uploadProducts = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: "" });

    if (!jsonData || !jsonData.length) {
      return res.status(400).json({ message: "Excel file is empty" });
    }

    // Required headers (case-sensitive keys as expected in file)
    const requiredHeaders = [
      "Item name*",
      "Item code",
      "Category",
      "HSN",
      "Sale price",
      "Purchase price",
      "Discount Type",
      "Sale Discount",
      "Opening stock quantity",
      "Minimum stock quantity",
      "Item Location",
      "Tax Rate",
      "Inclusive Of Tax",
      "Base Unit (x)",
      "Secondary Unit (y)",
    ];

    const headers = Object.keys(jsonData[0]);
    const missing = requiredHeaders.filter((h) => !headers.includes(h));
    if (missing.length > 0) {
      return res.status(400).json({ message: `Invalid file. Missing headers: ${missing.join(", ")}` });
    }

    // Map Excel rows to Product fields
    const productsToInsert = jsonData.map((row) => ({
      name: row["Item name*"] || "",
      itemCode: row["Item code"] || "",
      category: row["Category"] || "",
      hsn: row["HSN"] || "",
      salePrice: Number(row["Sale price"]) || 0,
      purchasePrice: Number(row["Purchase price"]) || 0,
      discountType: row["Discount Type"] || "",
      saleDiscount: Number(row["Sale Discount"]) || 0,
      openingStockQuantity: Number(row["Opening stock quantity"]) || 0,
      minimumStockQuantity: Number(row["Minimum stock quantity"]) || 0,
      itemLocation: row["Item Location"] || "",
      taxRate: Number(row["Tax Rate"]) || 0,
      inclusiveOfTax:
        String(row["Inclusive Of Tax"] || "").toLowerCase() === "inclusive" ||
        String(row["Inclusive Of Tax"] || "").toLowerCase() === "yes" ||
        String(row["Inclusive Of Tax"] || "").toLowerCase() === "true",
      baseUnit: row["Base Unit (x)"] || "",
      secondaryUnit: row["Secondary Unit (y)"] || "",
    }));

    // InsertMany (consider chunking for large files)
    const inserted = await Product.insertMany(productsToInsert);
    res.json({ message: "Products uploaded", inserted: inserted.length });
  } catch (e) {
    console.error("uploadProducts error:", e);
    res.status(500).json({ message: e.message || "Upload failed" });
  }
};

/**
 * GET /api/products
 * Returns an array of products (frontend expects array)
 * Optional: query params can be added later (q, page, limit)
 */
export const getProducts = async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (e) {
    console.error("getProducts error:", e);
    res.status(500).json({ message: e.message });
  }
};

/**
 * POST /api/products
 * Create a single product
 */
export const createProduct = async (req, res) => {
  try {
    const {
      name,
      itemCode,
      category,
      hsn,
      salePrice,
      purchasePrice,
      discountType,
      saleDiscount,
      openingStockQuantity,
      minimumStockQuantity,
      itemLocation,
      taxRate,
      inclusiveOfTax,
      baseUnit,
      secondaryUnit,
      notes,
      supplier,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: "Product name is required" });
    }

    const product = new Product({
      name: String(name).trim(),
      itemCode: itemCode || "",
      category: category || "",
      hsn: hsn || "",
      salePrice: Number(salePrice) || 0,
      purchasePrice: Number(purchasePrice) || 0,
      discountType: discountType || "",
      saleDiscount: Number(saleDiscount) || 0,
      openingStockQuantity: Number(openingStockQuantity) || 0,
      minimumStockQuantity: Number(minimumStockQuantity) || 0,
      itemLocation: itemLocation || "",
      taxRate: Number(taxRate) || 0,
      inclusiveOfTax: inclusiveOfTax === undefined ? true : Boolean(inclusiveOfTax),
      baseUnit: baseUnit || "",
      secondaryUnit: secondaryUnit || "",
      notes: notes || "",
      supplier: supplier || null,
    });

    const saved = await product.save();
    res.status(201).json(saved);
  } catch (e) {
    console.error("createProduct error:", e);
    res.status(500).json({ message: e.message });
  }
};

/**
 * PUT /api/products/:id
 * Update product
 */
export const updateProduct = async (req, res) => {
  try {
    const id = req.params.id;
    const payload = { ...req.body };

    // coerce numeric fields if present
    if (payload.salePrice != null) payload.salePrice = Number(payload.salePrice) || 0;
    if (payload.purchasePrice != null) payload.purchasePrice = Number(payload.purchasePrice) || 0;
    if (payload.openingStockQuantity != null) payload.openingStockQuantity = Number(payload.openingStockQuantity) || 0;
    if (payload.minimumStockQuantity != null) payload.minimumStockQuantity = Number(payload.minimumStockQuantity) || 0;
    if (payload.taxRate != null) payload.taxRate = Number(payload.taxRate) || 0;

    const updated = await Product.findByIdAndUpdate(id, payload, { new: true });
    if (!updated) return res.status(404).json({ message: "Product not found" });
    res.json(updated);
  } catch (e) {
    console.error("updateProduct error:", e);
    res.status(500).json({ message: e.message });
  }
};

/**
 * DELETE /api/products/:id
 */
export const deleteProduct = async (req, res) => {
  try {
    const id = req.params.id;
    await Product.findByIdAndDelete(id);
    res.json({ message: "Product deleted" });
  } catch (e) {
    console.error("deleteProduct error:", e);
    res.status(500).json({ message: e.message });
  }
};

/**
 * POST /api/products/deleteMany
 * Body: { ids: [id1, id2, ...] }
 */
export const deleteManyProducts = async (req, res) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
    if (!ids.length) return res.status(400).json({ message: "No ids provided" });
    const result = await Product.deleteMany({ _id: { $in: ids } });
    res.json({ deletedCount: result.deletedCount || 0 });
  } catch (e) {
    console.error("deleteManyProducts error:", e);
    res.status(500).json({ message: e.message });
  }
};
