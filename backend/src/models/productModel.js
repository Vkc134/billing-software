import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Item name is required"]
  },
  itemCode: {
    type: String,
    default: ""
  },
  category: {
    type: String,
    default: ""
  },
  hsn: {
    type: String,
    default: ""
  },
  salePrice: {
    type: Number,
    default: 0
  },
  purchasePrice: {
    type: Number,
    default: 0
  },
  discountType: {
    type: String,
    default: ""
  },
  saleDiscount: {
    type: Number,
    default: 0
  },
  openingStockQuantity: {
    type: Number,
    default: 0
  },
  minimumStockQuantity: {
    type: Number,
    default: 0
  },
  itemLocation: {
    type: String,
    default: ""
  },
  taxRate: {
    type: Number,
    default: 0
  },
  inclusiveOfTax: {
    type: Boolean,
    default: true
  },
  baseUnit: {
    type: String,
    default: ""
  },
  secondaryUnit: {
    type: String,
    default: ""
  }
}, { timestamps: true });

export default mongoose.model("Product", productSchema);
