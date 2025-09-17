import Product from "../models/productModel.js";
import * as XLSX from "xlsx";

// Upload products from Excel
export const uploadProducts = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: "" });

    // Required headers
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
      "Secondary Unit (y)"
    ];

    // Check missing headers
    const headers = Object.keys(jsonData[0]);
    const missing = requiredHeaders.filter(h => !headers.includes(h));
    if (missing.length > 0) {
      return res.status(400).json({ message: `Invalid file. Missing headers: ${missing.join(", ")}` });
    }

    // Map Excel rows to schema
    const productsToInsert = jsonData.map(row => ({
      name: row["Item name*"],
      itemCode: row["Item code"],
      category: row["Category"],
      hsn: row["HSN"],
      salePrice: Number(row["Sale price"]),
      purchasePrice: Number(row["Purchase price"]),
      discountType: row["Discount Type"],
      saleDiscount: Number(row["Sale Discount"]),
      openingStockQuantity: Number(row["Opening stock quantity"]),
      minimumStockQuantity: Number(row["Minimum stock quantity"]),
      itemLocation: row["Item Location"],
      taxRate: Number(row["Tax Rate"]),
      inclusiveOfTax: row["Inclusive Of Tax"]?.toLowerCase() === "inclusive",
      baseUnit: row["Base Unit (x)"],
      secondaryUnit: row["Secondary Unit (y)"]
    }));

    const inserted = await Product.insertMany(productsToInsert);

    res.json({ message: "Products uploaded", inserted: inserted.length });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
};

// Get all products
export const getProducts = async (req, res) => {
  try {
    const products = await Product.find();
    res.json(products);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// Delete single product
export const deleteProduct = async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: "Product deleted" });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// Delete multiple products
export const deleteManyProducts = async (req, res) => {
  try {
    const { ids } = req.body;
    const result = await Product.deleteMany({ _id: { $in: ids } });
    res.json({ deletedCount: result.deletedCount });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// Update product
export const updateProduct = async (req, res) => {
  try {
    const updated = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
