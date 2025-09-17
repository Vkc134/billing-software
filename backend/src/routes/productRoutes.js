import express from "express";
import multer from "multer";
import {
  uploadProducts,
  getProducts,
  deleteProduct,
  deleteManyProducts,
  updateProduct
} from "../controllers/productController.js";

const router = express.Router();
const upload = multer(); // memory storage for files

router.get("/", getProducts);
router.post("/upload", upload.single("file"), uploadProducts);
router.delete("/:id", deleteProduct);
router.post("/deleteMany", deleteManyProducts);
router.put("/:id", updateProduct);

export default router;
