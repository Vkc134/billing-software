// src/routes/productRoutes.js
import express from "express";
import multer from "multer";
import {
  uploadProducts,
  getProducts,
  deleteProduct,
  deleteManyProducts,
  updateProduct,
  createProduct,
} from "../controllers/productController.js";

const router = express.Router();
const upload = multer(); // memory storage (req.file.buffer)

/* Routes */
router.get("/", getProducts);                // GET /api/products
router.post("/", createProduct);             // POST /api/products  <-- newly added
router.post("/upload", upload.single("file"), uploadProducts); // POST /api/products/upload
router.delete("/:id", deleteProduct);        // DELETE /api/products/:id
router.post("/deleteMany", deleteManyProducts); // POST /api/products/deleteMany
router.put("/:id", updateProduct);           // PUT /api/products/:id

export default router;
