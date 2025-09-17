import express from "express";
import DashboardController from "../controllers/dashboardController.js";
// import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// 🚨 Public for now (remove authMiddleware)
router.get("/summary", DashboardController.getSummary);

export default router;
