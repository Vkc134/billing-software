import mongoose from 'mongoose';
import Customer from '../models/customerModel.js';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

export const addCustomer = async (req, res) => {
  try {
    const c = await Customer.create(req.body);
    return res.status(201).json(c);
  } catch (e) {
    const status = e.name === 'ValidationError' ? 400 : 500;
    return res.status(status).json({ message: e.message });
  }
};

export const getCustomers = async (req, res) => {
  try {
    const { search = '', page = 1, limit = 50 } = req.query;
    const q = search
      ? { name: { $regex: search, $options: 'i' } }
      : {};
    const skip = (Number(page) - 1) * Number(limit);

    const [items, total] = await Promise.all([
      Customer.find(q).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Customer.countDocuments(q),
    ]);

    return res.json({ items, total, page: Number(page), limit: Number(limit) });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

export const getCustomer = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
    const c = await Customer.findById(req.params.id);
    if (!c) return res.status(404).json({ message: 'Customer not found' });
    return res.json(c);
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

export const updateCustomer = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
    const u = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!u) return res.status(404).json({ message: 'Customer not found' });
    return res.json(u);
  } catch (e) {
    const status = e.name === 'ValidationError' ? 400 : 500;
    return res.status(status).json({ message: e.message });
  }
};

export const deleteCustomer = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
    const r = await Customer.findByIdAndDelete(req.params.id);
    if (!r) return res.status(404).json({ message: 'Customer not found' });
    return res.json({ message: 'Deleted' });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};
