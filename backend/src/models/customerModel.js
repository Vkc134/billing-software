import mongoose from 'mongoose';

const emailRegex =
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex =
  /^[0-9+\-() ]{7,20}$/;
// Simple Indian GSTIN format check (15 chars: 2 digits, 10 PAN, 1 entity, 1 Z, 1 checksum)
const gstinRegex =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i;

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      validate: {
        validator: (v) => !v || emailRegex.test(v),
        message: 'Invalid email',
      },
      index: true,
      sparse: true,
    },
    phone: {
      type: String,
      trim: true,
      validate: {
        validator: (v) => !v || phoneRegex.test(v),
        message: 'Invalid phone',
      },
    },
    address: { type: String, trim: true },
    gstin: {
      type: String,
      uppercase: true,
      trim: true,
      validate: {
        validator: (v) => !v || gstinRegex.test(v),
        message: 'Invalid GSTIN',
      },
    },
  },
  { timestamps: true }
);

export default mongoose.model('Customer', customerSchema);
