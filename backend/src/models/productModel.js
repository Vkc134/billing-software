import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    // NEW: link product to a supplier (optional for backward compatibility)
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      index: true,
      default: null,
    },

    name: {
      type: String,
      required: [true, "Item name is required"],
      trim: true,
    },
    itemCode: {
      type: String,
      default: "",
      trim: true,
    },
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

    // NEW: optional notes field for UI
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("Product", productSchema);
