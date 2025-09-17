import express from "express";
import InvoiceController from "../controllers/invoiceController.js";

const router = express.Router();

router.get("/", InvoiceController.getInvoices);
router.post("/", InvoiceController.createInvoice);
router.get("/:id/pdf", InvoiceController.getInvoicePDF);

export default router;
