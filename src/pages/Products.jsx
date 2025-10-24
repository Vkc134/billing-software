// src/pages/Products.jsx
import React, { useEffect, useState, useMemo } from "react";
import {
  Container,
  Box,
  Typography,
  Card,
  CardContent,
  Fade,
  Button,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Checkbox,
  Grid,
  Tooltip,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import AssessmentIcon from "@mui/icons-material/Assessment";
import UploadIcon from "@mui/icons-material/Upload";
import DownloadIcon from "@mui/icons-material/Download";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import ViewModuleIcon from "@mui/icons-material/ViewModule";
import TableRowsIcon from "@mui/icons-material/TableRows";
import AddIcon from "@mui/icons-material/Add";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import api from "../services/api";

export default function Products() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({
    name: "",
    salePrice: "",
    openingStockQuantity: "",
    purchasePrice: "",
    itemCode: "",
    // store original purchasePrice to compute deltas
    _origPurchasePrice: 0,
  });
  const [selectedRows, setSelectedRows] = useState([]);
  const [viewMode, setViewMode] = useState("table"); // "table" or "grid"
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const itemsPerPage = 15;
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  // fetch products
  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await api.get("/products", { headers: { Authorization: `Bearer ${token}` } });
      setList(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      console.error("fetchProducts:", e);
      toast.error("Failed to fetch products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    // eslint-disable-next-line
  }, []);

  // safe helpers
  const safeNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  // compute total items (sum of openingStockQuantity across products)
  const totalItems = useMemo(() => {
    return list.reduce((acc, p) => acc + safeNum(p.openingStockQuantity), 0);
  }, [list]);

  // selection toggle
  const toggleSelectRow = (id) =>
    setSelectedRows((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // delete product
  const deleteProduct = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?")) return;
    setLoading(true);
    try {
      await api.delete(`/products/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      setList((p) => p.filter((x) => x._id !== id));
      toast.success("Product deleted");
    } catch (e) {
      console.error("deleteProduct:", e);
      toast.error("Delete failed");
    } finally {
      setLoading(false);
    }
  };

  // bulk delete (simple)
  const deleteSelected = async () => {
    if (!selectedRows.length) return;
    if (!window.confirm(`Delete ${selectedRows.length} selected products?`)) return;
    setLoading(true);
    try {
      const res = await api.post(
        "/products/deleteMany",
        { ids: selectedRows },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setList((p) => p.filter((x) => !selectedRows.includes(x._id)));
      setSelectedRows([]);
      toast.success(`${res.data?.deletedCount ?? selectedRows.length} products deleted`);
    } catch (e) {
      console.error("deleteSelected:", e);
      toast.error("Bulk delete failed");
    } finally {
      setLoading(false);
    }
  };

  // open edit
  const startEdit = (product) => {
    setEditingId(product._id);
    setEditData({
      name: product.name || "",
      salePrice: safeNum(product.salePrice ?? product.price ?? 0),
      openingStockQuantity: safeNum(product.openingStockQuantity ?? 0),
      purchasePrice: safeNum(product.purchasePrice ?? 0),
      itemCode: product.itemCode ?? "",
      _origPurchasePrice: safeNum(product.purchasePrice ?? 0), // remember original for delta calc
    });
  };

  // save edit
  const saveEdit = async (id) => {
    if (Number(editData.openingStockQuantity) < 0) return toast.error("Quantity must be >= 0");
    setLoading(true);
    try {
      // Build payload: only send fields that are relevant (coerce numbers)
      const payload = {
        name: String(editData.name || "").trim(),
        itemCode: editData.itemCode || "",
        salePrice: safeNum(editData.salePrice),
        purchasePrice: safeNum(editData.purchasePrice),
        openingStockQuantity: safeNum(editData.openingStockQuantity),
      };

      // send to server
      const res = await api.put(`/products/${id}`, payload, { headers: { Authorization: `Bearer ${token}` } });

      // ensure we store numeric fields in list
      const updated = {
        ...res.data,
        salePrice: safeNum(res.data.salePrice),
        purchasePrice: safeNum(res.data.purchasePrice),
        openingStockQuantity: safeNum(res.data.openingStockQuantity),
      };
      setList((prev) => prev.map((p) => (p._id === id ? updated : p)));
      setEditingId(null);
      toast.success("Product updated");
    } catch (e) {
      console.error("saveEdit:", e);
      toast.error(e?.response?.data?.message ? `Update failed: ${e.response.data.message}` : "Update failed");
    } finally {
      setLoading(false);
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditData({
      name: "",
      salePrice: "",
      openingStockQuantity: "",
      purchasePrice: "",
      itemCode: "",
      _origPurchasePrice: 0,
    });
  };

  // add product (dialog will call backend)
  const onProductCreated = (created) => {
    if (created) setList((p) => [created, ...p]);
    fetchProducts();
  };

  // export (simple csv)
  const exportToCsv = () => {
    const header = ["Item Code", "Name", "Price", "Purchase Price", "Quantity", "ID"];
    const rows = list.map((p) => [
      p.itemCode ?? "",
      p.name ?? "",
      p.salePrice ?? p.price ?? "",
      p.purchasePrice ?? "",
      p.openingStockQuantity ?? 0,
      p._id ?? "",
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `products_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported CSV");
  };

  // simple upload stub (keeps UI but not processing xlsx)
  const handleUploadFile = async (file) => {
    if (!file) return toast.error("Choose a file first");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      await api.post("/products/upload", fd, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" },
      });
      toast.success("Upload sent to server");
      fetchProducts();
    } catch (e) {
      console.error("upload:", e);
      toast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  // pagination & filtering
  const filteredList = useMemo(
    () => list.filter((p) => (p.name || "").toLowerCase().includes(search.toLowerCase())),
    [list, search]
  );
  const totalPages = Math.max(1, Math.ceil(filteredList.length / itemsPerPage));
  const paginatedList = filteredList.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [totalPages]);

  // Handlers for editing inputs: when purchasePrice changes we adjust salePrice by same delta
  const handleEditChange = (field, value) => {
    // copy existing editData
    setEditData((prev) => {
      const next = { ...prev };

      if (field === "purchasePrice") {
        // compute delta relative to original purchase price stored in _origPurchasePrice
        const newPurchase = safeNum(value);
        const origPurchase = safeNum(prev._origPurchasePrice);
        const delta = newPurchase - origPurchase;

        // adjust salePrice by delta relative to its original value:
        // we should compute sale based on current prev.salePrice + (newPurchase - prev.purchasePrice)
        // but prev.purchasePrice might have been changed previously in this edit session;
        // better to compute delta relative to prev.purchasePrice rather than origPurchase so adjustments are intuitive while typing.
        // We'll compute deltaRel = newPurchase - prev.purchasePrice and apply to prev.salePrice
        const deltaRel = newPurchase - safeNum(prev.purchasePrice);

        next.purchasePrice = newPurchase;
        // apply deltaRel
        next.salePrice = safeNum(prev.salePrice) + deltaRel;
      } else if (field === "salePrice") {
        next.salePrice = safeNum(value);
      } else if (field === "openingStockQuantity") {
        next.openingStockQuantity = Number.isFinite(Number(value)) ? Number(value) : 0;
      } else if (field === "name" || field === "itemCode") {
        next[field] = value;
      } else {
        next[field] = value;
      }

      return next;
    });
  };

  return (
    <Fade in timeout={400}>
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <ToastContainer position="top-right" />
        <Box sx={{ display: "flex", alignItems: "center", mb: 4, gap: 2 }}>
          <Box sx={{ bgcolor: "primary.main", color: "white", p: 1.5, borderRadius: 2, display: "flex", alignItems: "center" }}>
            <AssessmentIcon />
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h5" fontWeight={700}>
              Product Management
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Upload, manage and export your product catalog
            </Typography>
          </Box>

          <Card sx={{ minWidth: 220, borderRadius: 3, border: "1px solid", borderColor: "divider" }}>
            <CardContent sx={{ py: 1.5, px: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">
                Total Items
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                {totalItems}
              </Typography>
            </CardContent>
          </Card>
        </Box>

        {/* Controls */}
        <Box sx={{ display: "flex", gap: 2, mb: 3, flexWrap: "wrap", alignItems: "center" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, background: "#fff", padding: 1, borderRadius: 2, boxShadow: 1 }}>
            <UploadIcon />
            <input id="fileUpload" type="file" hidden onChange={(e) => handleUploadFile(e.target.files?.[0] ?? null)} />
            <label htmlFor="fileUpload" style={{ cursor: "pointer", userSelect: "none" }}>
              {uploading ? "Uploading..." : "Choose File"}
            </label>
          </Box>

          <Button variant="outlined" onClick={() => toast.info("Download template (server-side)") } startIcon={<DownloadIcon />}>
            Template
          </Button>
          <Button variant="contained" onClick={exportToCsv} startIcon={<DownloadIcon />}>
            Export
          </Button>

          <TextField
            size="small"
            placeholder="Search..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            sx={{ width: 220 }}
          />

          <Button variant="outlined" color="error" onClick={deleteSelected} disabled={!selectedRows.length}>
            Delete Selected ({selectedRows.length})
          </Button>

          <Tooltip title={viewMode === "table" ? "Switch to grid" : "Switch to table"}>
            <Button variant="outlined" onClick={() => setViewMode((m) => (m === "table" ? "grid" : "table"))}>
              {viewMode === "table" ? <ViewModuleIcon /> : <TableRowsIcon />}
            </Button>
          </Tooltip>

          <Tooltip title="Add product">
            <IconButton color="primary" onClick={() => setAddDialogOpen(true)}>
              <AddIcon />
            </IconButton>
          </Tooltip>
        </Box>

        {/* Main content */}
        <Card elevation={0} sx={{ borderRadius: 3, border: "1px solid", borderColor: "divider", mb: 3 }}>
          <CardContent sx={{ p: 2 }}>
            {loading ? (
              <Box sx={{ width: "100%", textAlign: "center", py: 2 }}>
                <CircularProgress />
              </Box>
            ) : (
              <>
                {viewMode === "table" ? (
                  <TableContainer component={Paper} sx={{ maxHeight: 520 }}>
                    <Table stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell padding="checkbox">
                            <Checkbox
                              checked={selectedRows.length === paginatedList.length && paginatedList.length > 0}
                              onChange={(e) => (e.target.checked ? setSelectedRows(paginatedList.map((p) => p._id)) : setSelectedRows([]))}
                            />
                          </TableCell>
                          <TableCell>Item Code</TableCell>
                          <TableCell>Name</TableCell>
                          <TableCell>Price</TableCell>
                          <TableCell>Purchase Price</TableCell>
                          <TableCell>Quantity</TableCell>
                          <TableCell align="right">Actions</TableCell>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {paginatedList.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                              <Typography color="text.secondary">No products found.</Typography>
                            </TableCell>
                          </TableRow>
                        ) : (
                          paginatedList.map((p) => (
                            <TableRow key={p._id} hover>
                              <TableCell padding="checkbox">
                                <Checkbox checked={selectedRows.includes(p._id)} onChange={() => toggleSelectRow(p._id)} />
                              </TableCell>

                              {editingId === p._id ? (
                                <>
                                  <TableCell>
                                    <TextField
                                      size="small"
                                      value={editData.itemCode}
                                      onChange={(e) => handleEditChange("itemCode", e.target.value)}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <TextField size="small" value={editData.name} onChange={(e) => handleEditChange("name", e.target.value)} />
                                  </TableCell>
                                  <TableCell>
                                    <TextField
                                      size="small"
                                      type="number"
                                      value={editData.salePrice}
                                      onChange={(e) => handleEditChange("salePrice", e.target.value)}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <TextField
                                      size="small"
                                      type="number"
                                      value={editData.purchasePrice}
                                      onChange={(e) => handleEditChange("purchasePrice", e.target.value)}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <TextField
                                      size="small"
                                      type="number"
                                      value={editData.openingStockQuantity}
                                      onChange={(e) => handleEditChange("openingStockQuantity", e.target.value)}
                                    />
                                  </TableCell>
                                  <TableCell align="right">
                                    <Button size="small" variant="contained" onClick={() => saveEdit(p._id)} sx={{ mr: 1 }}>
                                      Save
                                    </Button>
                                    <Button size="small" variant="outlined" onClick={cancelEdit}>
                                      Cancel
                                    </Button>
                                  </TableCell>
                                </>
                              ) : (
                                <>
                                  <TableCell>{p.itemCode}</TableCell>
                                  <TableCell>{p.name}</TableCell>
                                  <TableCell>₹{safeNum(p.salePrice ?? p.price).toLocaleString()}</TableCell>
                                  <TableCell>₹{safeNum(p.purchasePrice).toLocaleString()}</TableCell>
                                  <TableCell>{safeNum(p.openingStockQuantity)}</TableCell>
                                  <TableCell align="right">
                                    <IconButton size="small" onClick={() => startEdit(p)}>
                                      <EditIcon />
                                    </IconButton>
                                    <IconButton size="small" color="error" onClick={() => deleteProduct(p._id)}>
                                      <DeleteIcon />
                                    </IconButton>
                                  </TableCell>
                                </>
                              )}
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : (
                  <Grid container spacing={2}>
                    {paginatedList.map((p) => (
                      <Grid item xs={12} md={6} lg={4} key={p._id}>
                        <Card sx={{ p: 1 }}>
                          <CardContent>
                            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                              <Box>
                                <Typography variant="h6">{p.name}</Typography>
                                <Typography variant="body2" color="text.secondary">
                                  Code: {p.itemCode}
                                </Typography>
                                <Typography>₹{safeNum(p.salePrice ?? p.price).toLocaleString()}</Typography>
                                <Typography>Qty: {safeNum(p.openingStockQuantity)}</Typography>
                              </Box>
                              <Box>
                                <IconButton size="small" onClick={() => startEdit(p)}>
                                  <EditIcon />
                                </IconButton>
                                <IconButton size="small" color="error" onClick={() => deleteProduct(p._id)}>
                                  <DeleteIcon />
                                </IconButton>
                              </Box>
                            </Box>
                          </CardContent>
                        </Card>
                      </Grid>
                    ))}
                  </Grid>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Pagination */}
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 3 }}>
          <Typography variant="body2" color="text.secondary">
            Page {page} of {totalPages} ({filteredList.length} items)
          </Typography>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button variant="outlined" size="small" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
              Prev
            </Button>
            <Button
              variant="outlined"
              size="small"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Next
            </Button>
          </Box>
        </Box>

        {/* Add Product Dialog */}
        <AddProductDialog open={addDialogOpen} onClose={() => setAddDialogOpen(false)} onCreated={onProductCreated} token={token} />
      </Container>
    </Fade>
  );
}

/* AddProductDialog component */
function AddProductDialog({ open, onClose, onCreated, token }) {
  const [name, setName] = useState("");
  const [itemCode, setItemCode] = useState("");
  const [price, setPrice] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [qty, setQty] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) {
      setName("");
      setItemCode("");
      setPrice("");
      setPurchasePrice("");
      setQty("");
      setErr("");
      setSaving(false);
    }
  }, [open]);

  const handleSave = async () => {
    if (!name.trim()) return setErr("Name required");
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        itemCode: itemCode.trim() || undefined,
        salePrice: Number(price || 0),
        purchasePrice: Number(purchasePrice || 0),
        openingStockQuantity: Number(qty || 0),
      };
      const res = await api.post("/products", payload, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("Product added");
      onCreated?.(res.data);
      onClose?.();
    } catch (e) {
      console.error("Add product failed:", e);
      setErr(e?.response?.data?.message || "Failed to add");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Add product</DialogTitle>
      <DialogContent>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 1 }}>
          <TextField label="Product name" value={name} onChange={(e) => setName(e.target.value)} size="small" required />
          <TextField label="Item code (optional)" value={itemCode} onChange={(e) => setItemCode(e.target.value)} size="small" />
          <Box sx={{ display: "flex", gap: 1 }}>
            <TextField label="Sale Price" value={price} onChange={(e) => setPrice(e.target.value)} size="small" type="number" fullWidth />
            <TextField
              label="Purchase Price"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              size="small"
              type="number"
              fullWidth
            />
          </Box>
          <TextField label="Quantity" value={qty} onChange={(e) => setQty(e.target.value)} size="small" type="number" />
          {err && <Typography color="error" variant="caption">{err}</Typography>}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
