import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema({
  type: { type: String, enum: ['manual', 'investment'], required: true },
  category: { type: String },
  note: { type: String },
  amount: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model('Expense', expenseSchema);
