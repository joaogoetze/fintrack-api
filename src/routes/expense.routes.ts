import { Router } from "express";
import { ExpenseRepository } from "../repository/expense.repository";
import { PaymentMethodRepository } from "../repository/paymentMethod.repository";
import { RecurringTransactionRepository } from "../repository/recurringTransaction.repository";
import { TransferRepository } from "../repository/transfer.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { ExpenseService } from "../services/expense.service";
import { ExpenseController } from "../controllers/expense.controller";

export const expenseRoutes = Router();

const expenseRepository = new ExpenseRepository();
const recurringTransactionRepository = new RecurringTransactionRepository();
const walletRepository = new WalletRepository();
const paymentMethodRepository = new PaymentMethodRepository();
const transferRepository = new TransferRepository();
const expenseService = new ExpenseService(expenseRepository, recurringTransactionRepository, walletRepository, paymentMethodRepository, transferRepository);
const expenseController = new ExpenseController(expenseService);

expenseRoutes.get("/:id/invoice-cycle", expenseController.getInvoiceCycle);
expenseRoutes.get("/:month", expenseController.getExpenses);
expenseRoutes.post("/", expenseController.createExpense);
expenseRoutes.put("/:id/paid", expenseController.updatePaidStatus);
expenseRoutes.put("/:id", expenseController.updateExpense);
expenseRoutes.delete("/:id", expenseController.deleteExpense);
expenseRoutes.post("/:id/restore", expenseController.restoreExpense);
