import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema({
  billNumber: { type: String, required: true, unique: true },
  customerName: { type: String, required: true },
  customerPhone: { type: String, required: true },

  items: [
    {
      product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true,
      },
      quantity: { type: Number, required: true },
      price: { type: Number, required: true },
      gst: { type: Number, default: 0 },
      discount: { type: Number, default: 0 },
    },
  ],

  totalAmount: { type: Number, required: true },
  billDiscount: { type: Number, default: 0 },
  transactionType: {
    type: String,
    enum: ["sale", "return"],
    default: "sale",
  },

  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Invoice", invoiceSchema);
