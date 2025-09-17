import Invoice from "../models/invoiceModel.js";
import Product from "../models/productModel.js";
import ExpenseController from "./expenseController.js";
import PDFDocument from "pdfkit";

// Generate Bill Number
const generateBillNumber = () => {
  return "INV-" + Date.now();
};

const InvoiceController = {
  // 📌 Get all invoices
  getInvoices: async (req, res) => {
    try {
      const invoices = await Invoice.find().sort({ createdAt: -1 });
      res.json(invoices);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },

  // 📌 Create Invoice
  createInvoice: async (req, res) => {
    try {
      const { customerName, customerPhone, items, totalAmount, billDiscount, transactionType } = req.body;

      if (!customerName || !customerPhone || !items?.length || !totalAmount) {
        return res.status(400).json({ message: "All fields are required" });
      }

      // ✅ Stock validation
      for (const item of items) {
        const product = await Product.findById(item.product);
        if (!product) {
          return res.status(400).json({ message: "Invalid product" });
        }

        if (transactionType === "sale" && item.quantity > product.openingStockQuantity) {
          return res.status(400).json({ message: `Not enough stock for ${product.name}` });
        }

        if (transactionType === "return" && item.quantity >= 0) {
          return res.status(400).json({ message: `Return quantity must be negative` });
        }

        // ✅ Update stock
        product.openingStockQuantity += item.quantity; // sale (positive), return (negative)
        await product.save();
      }

      const invoice = await Invoice.create({
        billNumber: generateBillNumber(),
        customerName,
        customerPhone,
        items,
        totalAmount,
        billDiscount,
        transactionType,
      });

      // ✅ If investment, track expense
      if (transactionType === "sale") {
        await ExpenseController.addInvestmentExpense(invoice);
      }

      res.status(201).json(invoice);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to create invoice" });
    }
  },

  // 📌 Get invoice PDF
  getInvoicePDF: async (req, res) => {
    try {
      const invoice = await Invoice.findById(req.params.id).populate("items.product");
      if (!invoice) return res.status(404).json({ message: "Invoice not found" });

      const doc = new PDFDocument({ margin: 40, size: "A4" });
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename=invoice-${invoice.billNumber}.pdf`);
      doc.pipe(res);

      // ===== HEADER =====
      doc.fontSize(16).text("SRI RAMA FASHIONS", { align: "center" });
      doc.fontSize(12).text("JUST FOR U", { align: "center" });
      doc.moveDown(0.5);
      doc.fontSize(9).text("Beside Reliance Trends, Opp. LIC Office, Boduppal, HYD-500039", { align: "center" });
      doc.text("GSTIN: 36APQPT5927S1ZN   Ph: 040-27257288 / 94409257288", { align: "center" });

      doc.moveDown().fontSize(12).text("CASH BILL", { align: "center", underline: true });

      // ===== CUSTOMER INFO BOX =====
      doc.rect(40, doc.y, 520, 60).stroke();
      let y = doc.y + 5;
      doc.fontSize(9).text(`Bill No: ${invoice.billNumber}`, 45, y);
      doc.text(`Date: ${new Date(invoice.createdAt).toLocaleDateString()}`, 300, y);
      y += 15;
      doc.text(`Customer: ${invoice.customerName}`, 45, y);
      doc.text(`Phone: ${invoice.customerPhone}`, 300, y);
      doc.moveDown(5);

      // ===== ITEMS TABLE =====
      const tableTop = doc.y;
      const colWidths = [40, 100, 60, 150, 50, 60, 70];
      const headers = ["S.No", "Item Code", "HSN", "Particulars", "Qty", "Rate", "Amount"];

      // draw header
      let x = 40;
      doc.fontSize(9).font("Helvetica-Bold");
      headers.forEach((h, i) => {
        doc.text(h, x + 2, tableTop + 5, { width: colWidths[i], align: "center" });
        doc.rect(x, tableTop, colWidths[i], 20).stroke();
        x += colWidths[i];
      });

      // draw rows
      let rowY = tableTop + 20;
      doc.font("Helvetica");
      invoice.items.forEach((i, idx) => {
        x = 40;
        const row = [
          idx + 1,
          i.product.code || "",
          i.product.hsn || "",
          i.product.name,
          i.quantity,
          i.price.toFixed(2),
          (i.price * i.quantity).toFixed(2),
        ];
        row.forEach((val, j) => {
          doc.text(String(val), x + 2, rowY + 5, { width: colWidths[j], align: "center" });
          doc.rect(x, rowY, colWidths[j], 20).stroke();
          x += colWidths[j];
        });
        rowY += 20;
      });
      doc.moveDown(2);

      // ===== GST TABLE =====
      const gstTop = rowY + 10;
      const gstCols = [100, 150, 100, 100];
      const gstHeaders = ["Tax %", "Taxable Value", "CGST", "SGST"];

      x = 40;
      doc.font("Helvetica-Bold");
      gstHeaders.forEach((h, i) => {
        doc.text(h, x + 2, gstTop + 5, { width: gstCols[i], align: "center" });
        doc.rect(x, gstTop, gstCols[i], 20).stroke();
        x += gstCols[i];
      });

      let gstY = gstTop + 20;
      doc.font("Helvetica");
      invoice.items.forEach((i) => {
        const taxable = i.price * i.quantity;
        const gstAmt = (taxable * i.gst) / 100;
        const row = [i.gst + "%", taxable.toFixed(2), (gstAmt / 2).toFixed(2), (gstAmt / 2).toFixed(2)];
        x = 40;
        row.forEach((val, j) => {
          doc.text(String(val), x + 2, gstY + 5, { width: gstCols[j], align: "center" });
          doc.rect(x, gstY, gstCols[j], 20).stroke();
          x += gstCols[j];
        });
        gstY += 20;
      });

      doc.moveDown(4);

      // ===== NET AMOUNT =====
      doc.fontSize(12).text(`Net Amount (in words): ${invoice.totalAmount} Only`, 40, gstY + 30);
      doc.fontSize(14).text(`₹${invoice.totalAmount.toFixed(2)}`, 400, gstY + 30, { align: "right", underline: true });

      // ===== TERMS =====
      const termsTop = gstY + 80;
      doc.rect(40, termsTop, 520, 60).stroke();
      doc.fontSize(9).text("Terms & Conditions:", 45, termsTop + 5);
      const terms = [
        "Goods once sold will not be taken back. Soiled or altered pieces will not be exchanged.",
        "Excludes Innerwear, Accessories, Toys, NO EXCHANGE & NO REFUND ON TOYS.",
        "Any disputes subject to HYDERABAD jurisdiction only.",
      ];
      let ty = termsTop + 20;
      terms.forEach((t, idx) => {
        doc.text(`${idx + 1}. ${t}`, 50, ty, { width: 500 });
        ty += 12;
      });

      // ===== SIGNATURE BOX =====
      const sigTop = termsTop + 80;
      doc.rect(400, sigTop, 150, 50).stroke();
      doc.text("Authorised Signature", 410, sigTop + 20);

      // ===== FOOTER =====
      doc.moveDown(6);
      doc.fontSize(8).text("Page 1 of 1", { align: "right" });

      doc.end();
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to generate PDF" });
    }
  },
};

export default InvoiceController;
