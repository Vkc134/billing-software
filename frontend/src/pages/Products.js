import React, { useEffect, useState } from "react";
import api from "../services/api";
import * as XLSX from "xlsx";
import {
  Box, Button, TextField, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, IconButton,
  Typography, Checkbox, Grid, Card, CardContent
} from "@mui/material";
import { Upload, Download, Edit, Trash2, LayoutGrid, Table as TableIcon } from "lucide-react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { Reorder } from "framer-motion";

export default function Products() {
  const [list, setList] = useState([]);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({ 
    name: "", price: "", openingStockQuantity: "", purchasePrice: "", itemCode: "" 
  });
  const [selectedRows, setSelectedRows] = useState([]);
  const [viewMode, setViewMode] = useState("table");
  const itemsPerPage = 15;

  const token = localStorage.getItem("token");

  const normalize = (str) =>
    str ? str.toString().toLowerCase().trim().replace(/\s+/g, " ") : "";

  const requiredHeaders = [
    "item name*", "item code", "category", "hsn", "sale price",
    "purchase price", "discount type", "sale discount",
    "opening stock quantity", "minimum stock quantity", "item location",
    "tax rate", "inclusive of tax", "base unit (x)", "secondary unit (y)"
  ];

  const fetchProducts = async () => {
    try {
      const res = await api.get("/products", { headers: { Authorization: `Bearer ${token}` } });
      setList(res.data);
    } catch {
      toast.error("Failed to fetch products. Are you logged in?");
    }
  };

  useEffect(() => { fetchProducts(); }, []);

  const uploadFile = async () => {
    if (!file) return toast.error("Please select a file first");
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      if (!jsonData.length) return toast.error("Excel file is empty");

      const headers = jsonData[0].map((h) => normalize(h));
      const missing = requiredHeaders.filter((h) => !headers.includes(normalize(h)));
      if (missing.length > 0) return toast.error(`Invalid file. Missing headers: ${missing.join(", ")}`);

      const dataRows = XLSX.utils.sheet_to_json(sheet, { header: requiredHeaders });
      dataRows.forEach(row => {
        if (typeof row["inclusive of tax"] === "string") {
          const val = row["inclusive of tax"].toLowerCase();
          row["inclusive of tax"] = val === "inclusive" || val === "yes";
        }
      });

      const formData = new FormData();
      formData.append("file", file);
      setLoading(true);
      const res = await api.post("/products/upload", formData, { headers: { Authorization: `Bearer ${token}` } });
      toast.success(`${res.data.inserted} products added.`);
      fetchProducts();
    } catch (e) {
      toast.error(e.response?.data?.message || "Upload failed");
    } finally { setLoading(false); }
  };

  const downloadTemplate = () => {
    const exampleRow = requiredHeaders.reduce((acc, h) => ({ ...acc, [h]: "" }), {});
    const ws = XLSX.utils.json_to_sheet([exampleRow], { header: requiredHeaders });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, "product_template.xlsx");
  };

  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(list);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Products");
    XLSX.writeFile(workbook, "products.xlsx");
  };

  const deleteProduct = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?")) return;
    try {
      const res = await api.delete(`/products/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      setList((prev) => prev.filter((p) => p._id !== id));
      toast.success(res.data?.message || "Product deleted");
    } catch (e) { toast.error(e.response?.data?.message || "Failed to delete product"); }
  };

  const deleteSelected = async () => {
    if (!selectedRows.length) return;
    if (!window.confirm(`Delete ${selectedRows.length} selected products?`)) return;
    try {
      setLoading(true);
      const res = await api.post("/products/deleteMany", { ids: selectedRows },
        { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
      setList((prev) => prev.filter((p) => !selectedRows.includes(p._id)));
      setSelectedRows([]);
      toast.success(`${res.data?.deletedCount ?? 0} products deleted`);
    } catch (e) { toast.error(e.response?.data?.message || "Failed to delete selected products"); }
    finally { setLoading(false); }
  };

  const startEdit = (product) => {
    setEditingId(product._id);
    setEditData({
      name: product.name,
      price: product.salePrice || product.price,
      openingStockQuantity: product.openingStockQuantity,
      purchasePrice: product.purchasePrice,
      itemCode: product.itemCode
    });
  };

  const saveEdit = async (id) => {
    try {
      if (editData.openingStockQuantity < 1) return toast.error("Quantity must be at least 1");
      const res = await api.put(`/products/${id}`, editData, { headers: { Authorization: `Bearer ${token}` } });
      setList(list.map((p) => (p._id === id ? res.data : p)));
      setEditingId(null);
      toast.success("Product updated");
    } catch { toast.error("Failed to update product"); }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditData({ name: "", price: "", openingStockQuantity: "", purchasePrice: "", itemCode: "" });
  };

  const toggleSelectRow = (id) => {
    setSelectedRows((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
  };

  const filteredList = list.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  const totalPages = Math.ceil(filteredList.length / itemsPerPage);
  const paginatedList = filteredList.slice((page - 1) * itemsPerPage, page * itemsPerPage);
  const totalInventoryValue = list.reduce((sum, p) => sum + (p.salePrice || p.price) * p.openingStockQuantity, 0);

  return (
    <Box sx={{ padding: 4, background: "linear-gradient(to right, #f0f8ff, #e0f7fa)", minHeight: "100vh" }}>
      <ToastContainer />
      <Typography variant="h4" gutterBottom sx={{ mb: 2, textAlign: "center" }}>Product Management</Typography>
      <Typography variant="h6" sx={{ mb: 3, textAlign: "center", color: "#0277bd" }}>
        Total Inventory Value: ₹{totalInventoryValue}
      </Typography>

      {/* Controls */}
      <Box sx={{ display: "flex", gap: 2, mb: 3, flexWrap: "wrap", justifyContent: "space-between" }}>
        <Box sx={{ flex: 1, display: "flex", gap: 1, alignItems: "center", background: "#fff", padding: 1, borderRadius: 2, boxShadow: 1 }}>
          <Upload size={20} />
          <input type="file" hidden onChange={(e) => setFile(e.target.files[0])} id="fileUpload"/>
          <label htmlFor="fileUpload" style={{ cursor: "pointer" }}>{file ? file.name : "Choose File"}</label>
          <Button variant="contained" onClick={uploadFile} disabled={loading} sx={{ ml: "auto" }}>
            {loading ? "Uploading..." : "Upload"}
          </Button>
        </Box>
        <Button variant="outlined" onClick={downloadTemplate}>Download Template</Button>
        <Button variant="contained" startIcon={<Download />} onClick={exportToExcel}>Export</Button>
        <TextField size="small" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ width: 200 }} />
        <Button variant="outlined" color="error" onClick={deleteSelected} disabled={!selectedRows.length}>Delete Selected</Button>
        <Button variant="outlined" onClick={() => setViewMode(viewMode === "table" ? "grid" : "table")}>
          {viewMode === "table" ? <LayoutGrid size={18}/> : <TableIcon size={18}/>}
        </Button>
      </Box>

      {/* Table / Grid */}
      {viewMode === "table" ? (
        <TableContainer component={Paper} sx={{ maxHeight: 500, overflow: "auto", backgroundColor: "#e0f7fa" }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={selectedRows.length === paginatedList.length && paginatedList.length > 0}
                    onChange={(e) => e.target.checked ? setSelectedRows(paginatedList.map((p) => p._id)) : setSelectedRows([])}
                  />
                </TableCell>
                <TableCell>Item Code</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Price</TableCell>
                <TableCell>Purchase Price</TableCell>
                <TableCell>Quantity</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedList.map((p) => (
                <TableRow key={p._id} hover sx={{ backgroundColor: p.openingStockQuantity === 0 ? "#ffcdd2" : "inherit", borderLeft: p.openingStockQuantity <= 5 ? "5px solid #e53935" : "none" }}>
                  <TableCell padding="checkbox">
                    <Checkbox checked={selectedRows.includes(p._id)} onChange={() => toggleSelectRow(p._id)} />
                  </TableCell>
                  {editingId === p._id ? (
                    <>
                      <TableCell><TextField size="small" value={editData.itemCode} onChange={(e) => setEditData({ ...editData, itemCode: e.target.value })}/></TableCell>
                      <TableCell><TextField size="small" value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })}/></TableCell>
                      <TableCell><TextField size="small" type="number" value={editData.price} onChange={(e) => setEditData({ ...editData, price: e.target.value })}/></TableCell>
                      <TableCell><TextField size="small" type="number" value={editData.purchasePrice} onChange={(e) => setEditData({ ...editData, purchasePrice: e.target.value })}/></TableCell>
                      <TableCell><TextField size="small" type="number" value={editData.openingStockQuantity} onChange={(e) => setEditData({ ...editData, openingStockQuantity: Math.max(1, Number(e.target.value)) })}/></TableCell>
                      <TableCell>
                        <Button size="small" variant="contained" onClick={() => saveEdit(p._id)} sx={{ mr: 1 }}>Save</Button>
                        <Button size="small" variant="outlined" onClick={cancelEdit}>Cancel</Button>
                      </TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell>{p.itemCode}</TableCell>
                      <TableCell>{p.name}</TableCell>
                      <TableCell>₹{p.salePrice || p.price}</TableCell>
                      <TableCell>₹{p.purchasePrice}</TableCell>
                      <TableCell>{p.openingStockQuantity}</TableCell>
                      <TableCell>
                        <IconButton onClick={() => startEdit(p)}><Edit size={18}/></IconButton>
                        <IconButton onClick={() => deleteProduct(p._id)} color="error"><Trash2 size={18}/></IconButton>
                      </TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Reorder.Group axis="y" values={paginatedList} onReorder={setList}>
          <Grid container spacing={2}>
            {paginatedList.map((p) => (
              <Reorder.Item key={p._id} value={p}>
                <Card sx={{ p: 2, mb: 1, boxShadow: 3, border: p.openingStockQuantity <= 5 ? "2px solid #e53935" : "none", opacity: p.openingStockQuantity === 0 ? 0.5 : 1 }}>
                  <CardContent>
                    <Typography variant="h6">{p.name}</Typography>
                    <Typography>Item Code: {p.itemCode}</Typography>
                    <Typography>Price: ₹{p.salePrice || p.price}</Typography>
                    <Typography>Purchase Price: ₹{p.purchasePrice}</Typography>
                    <Typography>Qty: {p.openingStockQuantity}</Typography>
                    <Box sx={{ mt: 1 }}>
                      <Button size="small" onClick={() => startEdit(p)} sx={{ mr: 1 }}>Edit</Button>
                      <Button size="small" color="error" onClick={() => deleteProduct(p._id)}>Delete</Button>
                    </Box>
                  </CardContent>
                </Card>
              </Reorder.Item>
            ))}
          </Grid>
        </Reorder.Group>
      )}

      {/* Pagination */}
      <Box sx={{ mt: 2, display: "flex", justifyContent: "center", gap: 2 }}>
        <Button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
        <Typography sx={{ mt: 1 }}>Page {page} of {totalPages}</Typography>
        <Button disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
      </Box>
    </Box>
  );
}
