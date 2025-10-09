// controllers/supplierController.js
import Supplier from '../models/supplierModel.js';
import mongoose from 'mongoose';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// CREATE
export const addSupplier = async (req, res) => {
  try {
    const s = await Supplier.create(req.body);
    res.status(201).json(s);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// LIST (supports optional ?search=)
export const getSuppliers = async (req, res) => {
  try {
    const { search = '' } = req.query;
    const q = search ? { name: { $regex: search, $options: 'i' } } : {};
    const list = await Supplier.find(q).sort({ createdAt: -1 });
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// OPTIONAL: single + delete (handy if you need them later)
export const getSupplier = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
    const s = await Supplier.findById(req.params.id);
    if (!s) return res.status(404).json({ message: 'Supplier not found' });
    res.json(s);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

export const deleteSupplier = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
    const r = await Supplier.findByIdAndDelete(req.params.id);
    if (!r) return res.status(404).json({ message: 'Supplier not found' });
    res.json({ message: 'Deleted' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
