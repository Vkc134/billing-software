import DayInOut from "../models/dayInOutModel.js";

export const DayInOutController = {
  // GET /api/dayinout
  getLogs: async (req, res) => {
    try {
      const { date } = req.query; // expects YYYY-MM-DD
      if (!date) return res.status(400).json({ error: "Date is required" });

      const logs = await DayInOut.find({ day: date }).sort({ timestamp: 1 });
      res.status(200).json(logs);
    } catch (err) {
      console.error("Error fetching logs:", err);
      res.status(500).json({ error: "Server error" });
    }
  },

  // POST /api/dayinout
  addLog: async (req, res) => {
    try {
      const { user, type, day, note } = req.body;

      if (!user || !type || !day) {
        return res.status(400).json({ error: "user, type, and day are required" });
      }

      const log = await DayInOut.create({
        user,
        type,
        day,
        note,
        timestamp: new Date(), // always current time
      });

      res.status(201).json(log);
    } catch (err) {
      console.error("Error adding log:", err);
      res.status(500).json({ error: "Server error" });
    }
  },

  // DELETE /api/dayinout/:id
  deleteLog: async (req, res) => {
    try {
      const { id } = req.params;
      const log = await DayInOut.findByIdAndDelete(id);
      if (!log) return res.status(404).json({ error: "Log not found" });

      res.status(200).json({ message: "Deleted successfully" });
    } catch (err) {
      console.error("Error deleting log:", err);
      res.status(500).json({ error: "Server error" });
    }
  },
};
