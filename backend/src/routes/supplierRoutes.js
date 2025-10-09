import express from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import {
  addSupplier,
  getSuppliers,
  getSupplier,
  deleteSupplier,
} from '../controllers/supplierController.js';
import {
  listSupplierProducts,
  addSupplierProduct,
  deleteSupplierProduct,
} from '../controllers/supplierProductController.js';

const router = express.Router();

// Require JWT for everything under /api/suppliers
router.use(authMiddleware);

// suppliers
router.post('/', addSupplier);
router.get('/', getSuppliers);
router.get('/:id', getSupplier);
router.delete('/:id', deleteSupplier);

// supplier products
router.get('/:id/products', listSupplierProducts);
router.post('/:id/products', addSupplierProduct);
router.delete('/:id/products/:prodId', deleteSupplierProduct);

export default router;
