import React, { useEffect, useState } from 'react';
import {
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
  Box,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import api from '../services/api';

export default function Suppliers() {
  const [list, setList] = useState([]);
  const [name, setName] = useState('');

  // Fetch suppliers
  const fetch = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await api.get('/api/suppliers', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setList(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  // Add supplier
  const add = async () => {
    if (!name.trim()) return; // prevent empty names
    try {
      const token = localStorage.getItem('token');
      await api.post(
        '/api/suppliers',
        { name },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setName('');
      fetch();
    } catch (err) {
      console.error(err);
      alert('Failed to add supplier');
    }
  };

  // Optional: Delete supplier
  const remove = async (id) => {
    if (!window.confirm('Are you sure you want to delete this supplier?')) return;
    try {
      const token = localStorage.getItem('token');
      await api.delete(`/api/suppliers/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      fetch();
    } catch (err) {
      console.error(err);
      alert('Failed to delete supplier');
    }
  };

  useEffect(() => {
    fetch();
  }, []);

  return (
    <Box sx={{ padding: 3 }}>
      <Typography variant="h4" gutterBottom>
        Suppliers
      </Typography>

      {/* Add Supplier */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
        <TextField
          label="Supplier Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          variant="outlined"
          fullWidth
        />
        <Button variant="contained" color="primary" onClick={add}>
          Add
        </Button>
      </Box>

      {/* Supplier List */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Supplier Name</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {list.map((s) => (
              <TableRow key={s._id}>
                <TableCell>{s.name}</TableCell>
                <TableCell align="right">
                  <IconButton
                    color="error"
                    onClick={() => remove(s._id)}
                    title="Delete Supplier"
                  >
                    <DeleteIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
            {list.length === 0 && (
              <TableRow>
                <TableCell colSpan={2} align="center">
                  No suppliers found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
