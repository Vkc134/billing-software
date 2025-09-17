import PDFDocument from 'pdfkit';
import { Buffer } from 'buffer';

export const generateInvoicePDF = (invoice) => {
  return new Promise((resolve) => {
    const doc = new PDFDocument();
    const buffers = [];
    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => resolve(Buffer.concat(buffers)));

    doc.fontSize(20).text('Vyapar Invoice', { align: 'center' });
    doc.moveDown();
    doc.fontSize(14).text(`Bill #: ${invoice.billNumber}`);
    doc.text(`Customer: ${invoice.customerName}`);
    doc.text(`Phone/Email: ${invoice.customerEmail || '-'}`);
    doc.moveDown();

    doc.text('Items:', { underline: true });
    invoice.items.forEach(i => {
      doc.text(`${i.name} x ${i.quantity} = ₹${i.price * i.quantity}`);
    });

    doc.moveDown();
    doc.text(`Total Amount: ₹${invoice.totalAmount}`, { bold: true });

    doc.end();
  });
};
