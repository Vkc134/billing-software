// src/models/productModel.js
import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: { type: String },
    itemCode: { type: String, default: "", required: true },
    category: { type: String, default: "" },
    hsn: { type: String, default: "" },
    salePrice: { type: Number, default: 0 },
    purchasePrice: { type: Number, default: 0 },
    discountType: { type: String, default: "" },
    saleDiscount: { type: Number, default: 0 },
    openingStockQuantity: { type: Number, default: 0 },
    minimumStockQuantity: { type: Number, default: 0 },
    itemLocation: { type: String, default: "" },
    taxRate: { type: Number, default: 0 },
    inclusiveOfTax: { type: Boolean, default: true },
    baseUnit: { type: String, default: "" },
    secondaryUnit: { type: String, default: "" },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      default: null,
    },
    notes: { type: String, default: "" },
    images: [{ type: String }],
  },
  { timestamps: true }
);

const Product = mongoose.models.Product || mongoose.model("Product", productSchema);
export default Product;