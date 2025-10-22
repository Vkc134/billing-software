import express from "express";
import { DayInOutController } from "../controllers/dayInOutController.js";

const router = express.Router();

// Add '/logs' to match frontend
router.get("/logs", DayInOutController.getLogs);
router.post("/logs", DayInOutController.addLog);
router.delete("/logs/:id", DayInOutController.deleteLog);

export default router;