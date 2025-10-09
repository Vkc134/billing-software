// controllers/supplierProductController.js
import mongoose from 'mongoose';
import Supplier from '../models/supplierModel.js';
import Product from '../models/productModel.js';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

/**
 * GET /api/suppliers/:id/products
 * List products linked to a supplier
 */
export const listSupplierProducts = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid supplier id' });

    const exists = await Supplier.exists({ _id: id });
    if (!exists) return res.status(404).json({ message: 'Supplier not found' });

    const items = await Product.find({ supplier: id }).sort({ createdAt: -1 });
    return res.json(items);
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

/**
 * POST /api/suppliers/:id/products
 * Body: { name, sku?, price?, unit?, notes? }
 * Creates a Product tied to this supplier, mapping UI → schema fields.
 */
export const addSupplierProduct = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid supplier id' });

    const supplier = await Supplier.findById(id);
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });

    const payload = {
      supplier: id,
      name: String(req.body.name || '').trim(),
      itemCode: (req.body.sku || '').trim(),
      salePrice: Number(req.body.price) || 0,
      baseUnit: (req.body.unit || '').trim(),
      notes: (req.body.notes || '').trim(),
    };
    if (!payload.name) return res.status(400).json({ message: 'Product name is required' });

    const created = await Product.create(payload);
    return res.status(201).json(created);
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

/**
 * DELETE /api/suppliers/:id/products/:prodId
 * Removes a product that belongs to the supplier
 */
export const deleteSupplierProduct = async (req, res) => {
  try {
    const { id, prodId } = req.params;
    if (!isValidId(id) || !isValidId(prodId)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    const exists = await Supplier.exists({ _id: id });
    if (!exists) return res.status(404).json({ message: 'Supplier not found' });

    const removed = await Product.findOneAndDelete({ _id: prodId, supplier: id });
    if (!removed) return res.status(404).json({ message: 'Product not found' });

    return res.json({ message: 'Removed' });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};
