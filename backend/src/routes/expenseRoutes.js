import express from 'express';
import ExpenseController from '../controllers/expenseController.js';

const router = express.Router();
router.get('/', ExpenseController.getExpenses);
router.get('/summary', ExpenseController.getSummary);
router.post('/', ExpenseController.addExpense);

export default router;
