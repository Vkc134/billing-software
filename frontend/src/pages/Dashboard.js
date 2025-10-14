import React, { useEffect, useState, useMemo } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  List,
  ListItem,
  ListItemText,
  Divider,
  Grid,
  TextField,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  IconButton,
  Tooltip,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { Delete, FileDownload } from "@mui/icons-material";

// Updated DayInOut component
// Changes made:
// - User name is NOT auto-populated. For Day In action user MUST enter their name via a dialog.
// - Timestamp generation now respects the selectedDate (uses selectedDate's date + current time) so entries for previous selectable days get correct day and reasonable time.
// - Keeps 7-day edit limit, CSV export fix, and other features.

export default function DayInOut({ currentUser }) {
  const STORAGE_KEY = "dayinout_logs_v3";
  // DO NOT auto-fill user from localStorage; require entering name on Day In
  const [user, setUser] = useState("");
  const [logs, setLogs] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [note, setNote] = useState("");
  const [filterName, setFilterName] = useState("");

  // Dialog state for entering name when Day In
  const [nameDialogOpen, setNameDialogOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null); // { type, forDate }
  const [tempName, setTempName] = useState("");

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) setLogs(JSON.parse(stored));
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
  }, [logs]);

  const fmt = (d) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x.toISOString().slice(0, 10);
  };

  const logsForSelectedDate = useMemo(() => {
    const key = fmt(selectedDate);
    return logs
      .filter((l) => l.day === key)
      .filter((l) => (filterName ? l.user.toLowerCase().includes(filterName.toLowerCase()) : true));
  }, [logs, selectedDate, filterName]);

  // Editable only for last 7 days
  const isDateEditable = (date) => {
    const now = new Date();
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const diffMs = now.setHours(0, 0, 0, 0) - d.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 6;
  };

  const lastTypeForDate = (date) => {
    const key = fmt(date);
    const dayLogs = logs.filter((l) => l.day === key);
    if (dayLogs.length === 0) return null;
    return dayLogs[dayLogs.length - 1].type;
  };

  // Build timestamp: use selected date's date + current time components to keep time sensible
  const buildTimestampForDate = (forDate) => {
    const now = new Date();
    const d = new Date(forDate);
    d.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
    return d.toISOString();
  };

  const addLogInternal = (type, name, forDate = selectedDate, manualNote = "") => {
    if (!name || name.trim() === "") {
      alert("Name is required.");
      return;
    }

    if (!isDateEditable(forDate)) {
      alert("Entries for this date cannot be added or edited (only last 7 days allowed).");
      return;
    }

    if (lastTypeForDate(forDate) === type) {
      alert(`You already performed '${type === "IN" ? "Day In" : "Day Out"}' for this day. Please do the opposite action first.`);
      return;
    }

    const entry = {
      id: Date.now() + Math.random(),
      user: name.trim(),
      type,
      timestamp: buildTimestampForDate(forDate),
      day: fmt(forDate),
      note: manualNote || note || "",
    };

    setLogs((s) => [...s, entry]);
    setNote("");
  };

  // Public addLog: for Day In we require name dialog; for Day Out allow using last Day In user for that day or ask
  const addLog = (type, forDate = selectedDate) => {
    if (!isDateEditable(forDate)) {
      alert("Entries for this date cannot be added or edited (only last 7 days allowed).");
      return;
    }

    if (type === "IN") {
      // Always require entering name for Day In
      setPendingAction({ type: "IN", forDate });
      setTempName("");
      setNameDialogOpen(true);
      return;
    }

    // For OUT: if there's a last IN by some user on that day, prefill user to that name — but still confirm via dialog
    const key = fmt(forDate);
    const dayLogs = logs.filter((l) => l.day === key);
    const lastIn = dayLogs.slice().reverse().find((l) => l.type === "IN");
    if (lastIn) {
      // confirm with prompt dialog to prevent accidental OUTs
      if (!window.confirm(`Mark Day Out for ${lastIn.user} on ${key}?`)) return;
      addLogInternal("OUT", lastIn.user, forDate);
      return;
    }

    // If no previous IN found, require entering a name to mark OUT
    setPendingAction({ type: "OUT", forDate });
    setTempName("");
    setNameDialogOpen(true);
  };

  const handleNameDialogSave = () => {
    if (!pendingAction) return;
    addLogInternal(pendingAction.type, tempName, pendingAction.forDate);
    setPendingAction(null);
    setTempName("");
    setNameDialogOpen(false);
  };

  const handleNameDialogCancel = () => {
    setPendingAction(null);
    setTempName("");
    setNameDialogOpen(false);
  };

  const deleteLog = (id) => {
    if (!window.confirm("Delete this log entry?")) return;
    setLogs((s) => s.filter((l) => l.id !== id));
  };

  const addManualEntry = () => {
    const choice = window.prompt("Enter type (IN or OUT):", "IN");
    if (!choice) return;
    const t = choice.toUpperCase().trim();
    if (t !== "IN" && t !== "OUT") {
      alert("Invalid type. Use IN or OUT.");
      return;
    }
    // require name for manual entry as well
    const name = window.prompt("Enter name for this manual entry:", "");
    if (!name) return;
    addLogInternal(t, name, selectedDate, note);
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
    a.download = `dayinout_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearLogs = () => {
    if (!window.confirm("Clear all Day In/Out logs?")) return;
    setLogs([]);
    localStorage.removeItem(STORAGE_KEY);
  };

  const formatTimestamp = (iso) => {
    const d = new Date(iso);
    return d.toLocaleString();
  };

  const minDate = new Date();
  minDate.setDate(minDate.getDate() - 6);

  return (
    <Box sx={{ p: 3, bgcolor: "#f5f7fb", minHeight: "100vh" }}>
      <Grid container spacing={3} alignItems="flex-start">
        <Grid item xs={12} md={8}>
          <Card sx={{ borderRadius: 3, boxShadow: 3 }}>
            <CardContent>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} sm={6} md={4}>
                  <Typography variant="h6" fontWeight={700} gutterBottom>
                    Day In / Day Out — Attendance
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Record Day In and Day Out actions. Edits/additions allowed only for the last 7 days. Name is required when marking Day In.
                  </Typography>
                </Grid>

                <Grid item xs={12} sm={6} md={4}>
                  <LocalizationProvider dateAdapter={AdapterDateFns}>
                    <DatePicker
                      label="Select date"
                      value={selectedDate}
                      onChange={(newVal) => {
                        if (!newVal) return;
                        setSelectedDate(newVal);
                      }}
                      minDate={minDate}
                      maxDate={new Date()}
                      renderInput={(params) => <TextField fullWidth {...params} />}
                    />
                  </LocalizationProvider>
                </Grid>

                <Grid item xs={12} sm={12} md={4} sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
                  <Button
                    variant="contained"
                    onClick={() => addLog("IN")}
                    disabled={!isDateEditable(selectedDate) || lastTypeForDate(selectedDate) === "IN"}
                  >
                    Day In
                  </Button>

                  <Button
                    variant="outlined"
                    onClick={() => addLog("OUT")}
                    disabled={!isDateEditable(selectedDate) || lastTypeForDate(selectedDate) === "OUT" || logsForSelectedDate.length === 0}
                  >
                    Day Out
                  </Button>

                  <Tooltip title="Export all logs as CSV">
                    <IconButton onClick={exportCSV}>
                      <FileDownload />
                    </IconButton>
                  </Tooltip>
                </Grid>

                <Grid item xs={12} md={8}>
                  <TextField
                    fullWidth
                    label="Note (optional)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Arrived early for client meeting"
                  />
                </Grid>

                <Grid item xs={12} md={4} sx={{ display: "flex", gap: 1 }}>
                  <Button variant="outlined" onClick={addManualEntry} disabled={!isDateEditable(selectedDate)}>
                    Add Manual (IN/OUT)
                  </Button>

                  <Button color="error" variant="text" onClick={clearLogs}>
                    Clear All
                  </Button>
                </Grid>

                <Grid item xs={12} md={6}>
                  <TextField
                    label="Filter by name"
                    value={filterName}
                    onChange={(e) => setFilterName(e.target.value)}
                    fullWidth
                  />
                </Grid>

                <Grid item xs={12} md={6}>
                  <Paper variant="outlined" sx={{ p: 1 }}>
                    <Typography variant="subtitle2">Summary for {fmt(selectedDate)}</Typography>
                    <Typography variant="body2">Total actions: {logsForSelectedDate.length}</Typography>
                    <Typography variant="body2">Last action: {logsForSelectedDate.length ? `${logsForSelectedDate[logsForSelectedDate.length - 1].type} at ${formatTimestamp(logsForSelectedDate[logsForSelectedDate.length - 1].timestamp)}` : "—"}</Typography>
                  </Paper>
                </Grid>

                <Grid item xs={12}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>User</TableCell>
                        <TableCell>Type</TableCell>
                        <TableCell>Timestamp</TableCell>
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
                          <TableRow key={l.id}>
                            <TableCell>{l.user}</TableCell>
                            <TableCell>{l.type}</TableCell>
                            <TableCell>{formatTimestamp(l.timestamp)}</TableCell>
                            <TableCell>{l.note}</TableCell>
                            <TableCell align="right">
                              <Tooltip title="Delete">
                                <IconButton size="small" onClick={() => deleteLog(l.id)}>
                                  <Delete fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card sx={{ borderRadius: 3, boxShadow: 3 }}>
            <CardContent>
              <Typography variant="h6">Recent Activity</Typography>
              <Divider sx={{ my: 1 }} />
              <List dense sx={{ maxHeight: 400, overflow: "auto" }}>
                {logs.length === 0 ? (
                  <ListItem>
                    <ListItemText primary="No activity yet" secondary="Start by selecting a date and tapping Day In" />
                  </ListItem>
                ) : (
                  logs.slice().reverse().slice(0, 50).map((l) => (
                    <ListItem key={l.id} divider>
                      <ListItemText
                        primary={`${l.user} — ${l.type}`}
                        secondary={`${l.day} • ${new Date(l.timestamp).toLocaleTimeString()}${l.note ? ` • ${l.note}` : ""}`}
                      />
                    </ListItem>
                  ))
                )}
              </List>

              <Box sx={{ display: "flex", gap: 1, mt: 2 }}>
                <Button startIcon={<FileDownload />} onClick={exportCSV} fullWidth>
                  Export CSV
                </Button>
                <Button onClick={() => { navigator.clipboard.writeText(JSON.stringify(logs)); alert('Copied JSON to clipboard'); }} fullWidth>
                  Copy JSON
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Name entry dialog used when Day In (or manual when required) */}
      <Dialog open={nameDialogOpen} onClose={handleNameDialogCancel} fullWidth maxWidth="sm">
        <DialogTitle>Enter name to continue</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Full name"
            type="text"
            fullWidth
            value={tempName}
            onChange={(e) => setTempName(e.target.value)}
          />
          <Typography variant="caption" color="text.secondary">Name is required to mark Day In / Day Out when requested.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleNameDialogCancel}>Cancel</Button>
          <Button onClick={handleNameDialogSave} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
