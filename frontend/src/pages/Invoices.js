import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  TextField,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Autocomplete,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import api from "../services/api";
import * as XLSX from "xlsx"; // ✅ Excel export

export default function Invoices() {
  const [products, setProducts] = useState([]);
  const [items, setItems] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [invoices, setInvoices] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productInput, setProductInput] = useState("");
  const [billDiscount, setBillDiscount] = useState(0);
  const [barcode, setBarcode] = useState("");
  const [transactionType, setTransactionType] = useState("sale"); // ✅ new state

  // Load products and invoices
  const loadData = async () => {
    try {
      const token = localStorage.getItem("token");

      const prodRes = await api.get("/products", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setProducts(prodRes.data || []);

      const invRes = await api.get("/invoices", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setInvoices(invRes.data || []);
    } catch (err) {
      console.error(err);
      alert("Failed to load data. Make sure you are logged in.");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // ✅ Add product by barcode
  useEffect(() => {
    if (barcode.trim()) {
      const found = products.find((p) => p.itemCode === barcode.trim());
      if (found) {
        setSelectedProduct(found);
        addItem(found);
        setBarcode("");
      }
    }
  }, [barcode]);

  // ✅ Check if product was purchased within last 3 days
  const validateReturn = (prodId) => {
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    const recentInvoices = invoices.filter(
      (inv) => new Date(inv.createdAt) >= threeDaysAgo
    );

    for (let inv of recentInvoices) {
      if (inv.items?.some((it) => it.product === prodId)) {
        return true;
      }
    }
    return false;
  };

  // Add product to invoice
  const addItem = (prod = selectedProduct) => {
    if (!prod) return;

    if (transactionType === "return") {
      if (!validateReturn(prod._id)) {
        alert("This product was not purchased in the last 3 days!");
        return;
      }

      setItems([
        ...items,
        {
          product: prod._id,
          itemCode: prod.itemCode,
          name: prod.name,
          quantity: -1, // ✅ negative for return
          price: prod.salePrice || prod.price,
          gst: (prod.taxRate || 0) * 100,
          discount: 0,
          maxQty: prod.openingStockQuantity,
        },
      ]);
    } else {
      // Normal Sale (existing logic)
      const exists = items.find((i) => i.product === prod._id);
      if (exists) {
        if (exists.quantity >= prod.openingStockQuantity) {
          alert("Cannot add more than available stock!");
          return;
        }
        setItems(
          items.map((i) =>
            i.product === prod._id ? { ...i, quantity: i.quantity + 1 } : i
          )
        );
      } else {
        if (prod.openingStockQuantity <= 0) {
          alert("Product out of stock");
          return;
        }
        setItems([
          ...items,
          {
            product: prod._id,
            itemCode: prod.itemCode,
            name: prod.name,
            quantity: 1,
            price: prod.salePrice || prod.price,
            gst: (prod.taxRate || 0) * 100,
            discount: 0,
            maxQty: prod.openingStockQuantity,
          },
        ]);
      }
    }

    setSelectedProduct(null);
    setProductInput("");
  };

  const removeItem = (prodId) =>
    setItems(items.filter((i) => i.product !== prodId));

  const updateQuantity = (prodId, quantity) =>
    setItems(
      items.map((i) =>
        i.product === prodId
          ? {
              ...i,
              quantity:
                transactionType === "return"
                  ? -Math.abs(Number(quantity)) // ✅ keep negative
                  : Math.min(Math.max(1, Number(quantity)), i.maxQty || 1),
            }
          : i
      )
    );

  const updateDiscount = (prodId, discount) =>
    setItems(
      items.map((i) =>
        i.product === prodId
          ? { ...i, discount: Math.max(0, Number(discount)) }
          : i
      )
    );

  // Totals
  const subtotal = items.reduce(
    (sum, i) =>
      sum +
      (i.price * i.quantity -
        (i.price * i.quantity * (i.discount || 0)) / 100),
    0
  );
  const gstTotal = items.reduce(
    (sum, i) =>
      sum +
      ((i.price * i.quantity -
        (i.price * i.quantity * (i.discount || 0)) / 100) *
        (i.gst || 0)) /
        100,
    0
  );
  const grandTotal = Math.max(
    subtotal + gstTotal - (subtotal * billDiscount) / 100,
    0
  ); // ✅ prevent negative

  // Export invoices to Excel
  const exportExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(invoices);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Invoices");
    XLSX.writeFile(workbook, "Invoices.xlsx");
  };

  // Function to open PDF and print
  const openAndPrintInvoice = async (invoiceId) => {
    try {
      const token = localStorage.getItem("token");
      const response = await api.get(`/invoices/${invoiceId}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: "blob",
      });

      const pdfBlob = new Blob([response.data], { type: "application/pdf" });
      const pdfUrl = window.URL.createObjectURL(pdfBlob);

      const newWindow = window.open(pdfUrl);
      if (newWindow) {
        newWindow.onload = () => {
          newWindow.print();
        };
      }
    } catch (err) {
      console.error(err);
      alert("Failed to open invoice PDF for printing");
    }
  };

  // Create invoice
  const createInvoice = async () => {
    if (!items.length) {
      alert("Invoice must have at least one item");
      return;
    }

    try {
      const token = localStorage.getItem("token");

      const formattedItems = items.map((i) => ({
        product: i.product,
        quantity: Number(i.quantity),
        price: Number(i.price),
        gst: Number(i.gst),
        discount: Number(i.discount),
      }));

      const res = await api.post(
  "/invoices",
  {
    customerName,
    customerPhone,   // ✅ FIXED (was customerEmail)
    items: formattedItems,
    totalAmount: grandTotal,
    billDiscount,
    transactionType,
  },
  { headers: { Authorization: `Bearer ${token}` } }
);


      const newInvoice = res.data;

      setItems([]);
      setCustomerName("");
      setCustomerPhone("");
      setBillDiscount(0);
      loadData();

      alert("Invoice created successfully!");
      openAndPrintInvoice(newInvoice._id);
    } catch (err) {
      console.error(err.response || err);
      alert(
        err.response?.data?.message ||
          "Failed to create invoice. Make sure all fields are filled correctly."
      );
    }
  };

  return (
    <Box sx={{ p: 3, backgroundColor: "#f0f8ff", minHeight: "100vh" }}>
      <Typography variant="h4" gutterBottom>
        Supermarket Billing
      </Typography>

      {/* Customer Info */}
      <Box sx={{ display: "flex", gap: 2, mb: 3 }}>
        <TextField
          label="Customer Name"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          fullWidth
        />
        <TextField
          label="Customer Phone"
          value={customerPhone}
          onChange={(e) => setCustomerPhone(e.target.value)}
          fullWidth
        />
      </Box>

      {/* Transaction Type */}
      <FormControl fullWidth sx={{ mb: 3 }}>
        <InputLabel>Transaction Type</InputLabel>
        <Select
          value={transactionType}
          label="Transaction Type"
          onChange={(e) => setTransactionType(e.target.value)}
        >
          <MenuItem value="sale">Sale</MenuItem>
          <MenuItem value="return">Return</MenuItem>
        </Select>
      </FormControl>

      {/* Barcode Input */}
      <TextField
        label="Scan Barcode / Enter Item Code"
        value={barcode}
        onChange={(e) => setBarcode(e.target.value)}
        fullWidth
        sx={{ mb: 3 }}
      />

      {/* Product Search */}
      <Box sx={{ display: "flex", gap: 2, mb: 3 }}>
        <Autocomplete
          options={products || []}
          getOptionLabel={(option) =>
            option.itemCode
              ? `${option.itemCode} - ${option.name}`
              : option.name
          }
          value={selectedProduct}
          inputValue={productInput}
          onInputChange={(e, newValue) => setProductInput(newValue)}
          onChange={(e, newValue) => setSelectedProduct(newValue)}
          renderInput={(params) => (
            <TextField {...params} label="Search by Code or Name" />
          )}
          fullWidth
        />
        <Button variant="contained" onClick={() => addItem()}>
          Add
        </Button>
      </Box>

      {/* Invoice Items */}
      <Typography variant="h6">Invoice Items</Typography>
      <TableContainer component={Paper} sx={{ mb: 3, maxHeight: 400 }}>
        <Table stickyHeader>
          <TableHead sx={{ backgroundColor: "#b3e5fc" }}>
            <TableRow>
              <TableCell>Item Code</TableCell>
              <TableCell>Product</TableCell>
              <TableCell>Qty</TableCell>
              <TableCell>Price</TableCell>
              <TableCell>Discount %</TableCell>
              <TableCell>GST %</TableCell>
              <TableCell>Total</TableCell>
              <TableCell>Remove</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((i) => {
              const discountedPrice =
                i.price * i.quantity -
                (i.price * i.quantity * (i.discount || 0)) / 100;
              const gstAmount = (discountedPrice * (i.gst || 0)) / 100;
              const lineTotal = discountedPrice + gstAmount;

              return (
                <TableRow
                  key={i.product}
                  hover
                  sx={{
                    backgroundColor:
                      i.maxQty <= 2 && transactionType === "sale"
                        ? "#ffebee"
                        : "inherit",
                  }}
                >
                  <TableCell>{i.itemCode}</TableCell>
                  <TableCell>{i.name}</TableCell>
                  <TableCell>
                    <TextField
                      type="number"
                      value={i.quantity}
                      onChange={(e) =>
                        updateQuantity(i.product, e.target.value)
                      }
                      size="small"
                      inputProps={{
                        min: transactionType === "return" ? -10 : 1,
                        max: i.maxQty,
                      }}
                      helperText={
                        transactionType === "sale"
                          ? `Stock: ${i.maxQty}`
                          : "Returning"
                      }
                    />
                  </TableCell>
                  <TableCell>₹{i.price}</TableCell>
                  <TableCell>
                    <TextField
                      type="number"
                      value={i.discount}
                      onChange={(e) =>
                        updateDiscount(i.product, e.target.value)
                      }
                      size="small"
                      inputProps={{ min: 0, max: 100 }}
                    />
                  </TableCell>
                  <TableCell>{i.gst || 0}%</TableCell>
                  <TableCell>₹{lineTotal.toFixed(2)}</TableCell>
                  <TableCell>
                    <IconButton
                      color="error"
                      onClick={() => removeItem(i.product)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              );
            })}
            {items.length > 0 && (
              <>
                <TableRow>
                  <TableCell colSpan={6} align="right">
                    <b>Subtotal:</b>
                  </TableCell>
                  <TableCell colSpan={2}>₹{subtotal.toFixed(2)}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell colSpan={6} align="right">
                    <b>Total GST:</b>
                  </TableCell>
                  <TableCell colSpan={2}>₹{gstTotal.toFixed(2)}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell colSpan={6} align="right">
                    <b>Bill Discount (%):</b>
                  </TableCell>
                  <TableCell colSpan={2}>
                    <TextField
                      type="number"
                      value={billDiscount}
                      onChange={(e) => setBillDiscount(Number(e.target.value))}
                      size="small"
                      inputProps={{ min: 0, max: 100 }}
                    />
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell colSpan={6} align="right">
                    <b>Grand Total:</b>
                  </TableCell>
                  <TableCell colSpan={2}>
                    <b>₹{grandTotal.toFixed(2)}</b>
                  </TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Create Invoice */}
      <Box sx={{ display: "flex", gap: 2, mb: 4 }}>
        <Button
          variant="contained"
          color="primary"
          onClick={createInvoice}
          disabled={!customerName || !customerPhone || items.length === 0}
        >
          Create Invoice
        </Button>
        <Button
          variant="outlined"
          color="secondary"
          onClick={exportExcel}
          disabled={!invoices.length}
        >
          Export Invoices (Excel)
        </Button>
      </Box>

      {/* Existing Invoices */}
      <Typography variant="h6">Existing Invoices</Typography>
      <TableContainer component={Paper}>
        <Table stickyHeader>
          <TableHead sx={{ backgroundColor: "#b3e5fc" }}>
            <TableRow>
              <TableCell>Bill #</TableCell>
              <TableCell>Customer</TableCell>
              <TableCell>Phone</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Total</TableCell>
              <TableCell>Date/Time</TableCell>
              <TableCell>Print</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(invoices || []).map((inv) => (
              <TableRow key={inv._id} hover>
                <TableCell>{inv.billNumber}</TableCell>
                <TableCell>{inv.customerName}</TableCell>
                <TableCell>{inv.customerEmail}</TableCell>
                <TableCell>
                  {inv.transactionType ? inv.transactionType : "sale"}
                </TableCell>
                <TableCell>₹{inv.totalAmount}</TableCell>
                <TableCell>
                  {new Date(inv.createdAt).toLocaleString()}
                </TableCell>
                <TableCell>
                  <IconButton
                    color="primary"
                    onClick={() => openAndPrintInvoice(inv._id)}
                  >
                    <PictureAsPdfIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
