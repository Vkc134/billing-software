// src/pages/Dashboard.js
import React, { useEffect, useState, useMemo } from "react";
import {
  Box,
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  TextField,
  Button,
  IconButton,
  Tooltip,
  Paper,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  List,
  ListItem,
  ListItemText,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import { Delete, FileDownload } from "@mui/icons-material";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import axios from "axios";

const API_BASE = "http://localhost:5002/api/dayinout";

const fmt = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.toISOString().slice(0, 10);
};

export default function Dashboard() {
  const [logs, setLogs] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [note, setNote] = useState("");
  const [filterName, setFilterName] = useState("");

  const [nameDialogOpen, setNameDialogOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [tempName, setTempName] = useState("");

  const minDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d;
  }, []);

  // Fetch logs from backend
  const fetchLogs = async () => {
    try {
      const res = await axios.get(`${API_BASE}/logs`, {
        params: { date: fmt(selectedDate) },
      });
      setLogs(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [selectedDate]);

  const logsForSelectedDate = useMemo(() => {
    return logs
      .filter((l) => l.day === fmt(selectedDate))
      .filter((l) => (filterName ? l.user.toLowerCase().includes(filterName.toLowerCase()) : true));
  }, [logs, selectedDate, filterName]);

  const lastTypeForDate = () => {
    const logsForDate = logs.filter((l) => l.day === fmt(selectedDate));
    if (!logsForDate.length) return null;
    return logsForDate[logsForDate.length - 1].type;
  };

  const isDateEditable = (date) => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((start.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 6;
  };

  const submitLog = async (type, userName) => {
    try {
      const res = await axios.post(`${API_BASE}/logs`, {
        user: userName,
        type,
        day: fmt(selectedDate),
        note,
      });
      setLogs((prev) => [...prev, res.data]);
      setNote("");
    } catch (err) {
      console.error(err);
      alert("Error adding log");
    }
  };

  const addLog = (type) => {
    if (!isDateEditable(selectedDate)) return alert("Entries only allowed for last 7 days");

    if (type === "IN") {
      setPendingAction({ type });
      setTempName("");
      setNameDialogOpen(true);
      return;
    }

    // OUT: use last IN if exists
    const lastIn = logs
      .slice()
      .reverse()
      .find((l) => l.type === "IN" && l.day === fmt(selectedDate));
    if (lastIn) {
      if (!window.confirm(`Mark Day Out for ${lastIn.user}?`)) return;
      submitLog("OUT", lastIn.user);
      return;
    }
    setPendingAction({ type });
    setTempName("");
    setNameDialogOpen(true);
  };

  const handleNameDialogSave = () => {
    if (!tempName.trim()) return alert("Name is required");
    submitLog(pendingAction.type, tempName.trim());
    setPendingAction(null);
    setTempName("");
    setNameDialogOpen(false);
  };

  const handleNameDialogCancel = () => {
    setPendingAction(null);
    setTempName("");
    setNameDialogOpen(false);
  };

  const deleteLog = async (id) => {
    if (!window.confirm("Delete this entry?")) return;
    try {
      await axios.delete(`${API_BASE}/logs/${id}`);
      setLogs((prev) => prev.filter((l) => l._id !== id));
    } catch (err) {
      console.error(err);
      alert("Error deleting log");
    }
  };

  const exportCSV = () => {
    const header = ["User", "Type", "Date", "Time", "Note"].join(",");
    const rows = logs.map((l) => {
      const dt = new Date(l.timestamp);
      return [
        `"${l.user.replace(/"/g, '""')}"`,
        l.type,
        l.day,
        dt.toLocaleTimeString(),
        `"${(l.note || "").replace(/"/g, '""')}"`,
      ].join(",");
    });
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dayinout_${fmt(selectedDate)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const recent = logsForSelectedDate.slice().reverse().slice(0, 8);

  return (
    <Container maxWidth="md" sx={{ pt: 6 }}>
      <Card sx={{ borderRadius: 2, boxShadow: 3 }}>
        <CardContent>
          <Grid container spacing={1} alignItems="center">
            <Grid item xs={12} sm={6}>
              <Typography variant="h6">Day In / Day Out</Typography>
            </Grid>
            <Grid item xs={12} sm={6} sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
              <Tooltip title="Export CSV">
                <IconButton size="small" onClick={exportCSV}>
                  <FileDownload fontSize="small" />
                </IconButton>
              </Tooltip>
            </Grid>
            <Grid item xs={12} md={6}>
              <LocalizationProvider dateAdapter={AdapterDateFns}>
                <DatePicker
                  value={selectedDate}
                  onChange={(v) => v && setSelectedDate(v)}
                  minDate={minDate}
                  maxDate={new Date()}
                  renderInput={(params) => <TextField size="small" fullWidth {...params} />}
                />
              </LocalizationProvider>
            </Grid>
            <Grid item xs={12} md={6} sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
              <Button
                size="small"
                variant="contained"
                onClick={() => addLog("IN")}
                disabled={lastTypeForDate() === "IN"}
              >
                Day In
              </Button>
              <Button
                size="small"
                variant="outlined"
                onClick={() => addLog("OUT")}
                disabled={logsForSelectedDate.length === 0 || lastTypeForDate() === "OUT"}
              >
                Day Out
              </Button>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                size="small"
                fullWidth
                label="Note (optional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                size="small"
                fullWidth
                label="Filter by name"
                value={filterName}
                onChange={(e) => setFilterName(e.target.value)}
              />
            </Grid>
          </Grid>
        </CardContent>

        {/* Table + Recent */}
        <Box sx={{ display: "flex", gap: 1, px: 2, pb: 2 }}>
          <Box sx={{ flex: 2, minWidth: 0 }}>
            <Paper variant="outlined" sx={{ maxHeight: 380, overflow: "auto" }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell>User</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell>Time</TableCell>
                    <TableCell>Note</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {logsForSelectedDate.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center">No entries for this date.</TableCell>
                    </TableRow>
                  ) : (
                    logsForSelectedDate.map((l) => (
                      <TableRow key={l._id}>
                        <TableCell>{l.user}</TableCell>
                        <TableCell>{l.type}</TableCell>
                        <TableCell>{new Date(l.timestamp).toLocaleTimeString()}</TableCell>
                        <TableCell>{l.note}</TableCell>
                        <TableCell align="right">
                          <IconButton size="small" onClick={() => deleteLog(l._id)}>
                            <Delete fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Paper>
          </Box>

          <Box sx={{ width: 240, minWidth: 180, display: "flex", flexDirection: "column", gap: 1 }}>
            <Box>
              <Typography variant="subtitle2">Summary</Typography>
              <Divider sx={{ my: 0.5 }} />
              <Typography variant="body2">Date: {fmt(selectedDate)}</Typography>
              <Typography variant="body2">Actions: {logsForSelectedDate.length}</Typography>
              <Typography variant="body2">
                Last: {logsForSelectedDate.length
                  ? `${logsForSelectedDate[logsForSelectedDate.length - 1].type} @ ${new Date(logsForSelectedDate[logsForSelectedDate.length - 1].timestamp).toLocaleTimeString()}`
                  : "—"}
              </Typography>
            </Box>

            <Box>
              <Typography variant="subtitle2">Recent</Typography>
              <Divider sx={{ my: 0.5 }} />
              <Box sx={{ maxHeight: 220, overflow: "auto" }}>
                {recent.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" sx={{ p: 1 }}>No recent activity</Typography>
                ) : (
                  <List dense>
                    {recent.map((r) => (
                      <ListItem
                        key={r._id}
                        divider
                        dense
                        secondaryAction={
                          <IconButton edge="end" size="small" onClick={() => deleteLog(r._id)}>
                            <Delete fontSize="small" />
                          </IconButton>
                        }
                      >
                        <ListItemText
                          primary={`${r.user} — ${r.type}`}
                          secondary={`${r.day} • ${new Date(r.timestamp).toLocaleTimeString()}`}
                        />
                      </ListItem>
                    ))}
                  </List>
                )}
              </Box>
            </Box>
          </Box>
        </Box>
      </Card>

      {/* Name Dialog */}
      <Dialog open={nameDialogOpen} onClose={handleNameDialogCancel} fullWidth maxWidth="xs">
        <DialogTitle>Enter name</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Full name"
            type="text"
            fullWidth
            size="small"
            value={tempName}
            onChange={(e) => setTempName(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleNameDialogCancel} size="small">Cancel</Button>
          <Button onClick={handleNameDialogSave} variant="contained" size="small">Save</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
