import { Router } from "express";
import { PaymentMethodRepository } from "../repository/paymentMethod.repository";
import { RecurringTransactionRepository } from "../repository/recurringTransaction.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { RecurringTransactionService } from "../services/recurringTransaction.service";
import { RecurringTransactionController } from "../controllers/recurringTransaction.controller";

export const recurringTransactionRoutes = Router();

const recurringTransactionRepository = new RecurringTransactionRepository();
const paymentMethodRepository = new PaymentMethodRepository();
const walletRepository = new WalletRepository();
const recurringTransactionService = new RecurringTransactionService(recurringTransactionRepository, paymentMethodRepository, walletRepository);
const recurringTransactionController = new RecurringTransactionController(recurringTransactionService);

recurringTransactionRoutes.get("/", recurringTransactionController.getRecurringTransactions);
recurringTransactionRoutes.post("/", recurringTransactionController.createRecurringTransaction);
recurringTransactionRoutes.put("/:id", recurringTransactionController.updateRecurringTransaction);
recurringTransactionRoutes.delete("/:id", recurringTransactionController.deleteRecurringTransaction);
recurringTransactionRoutes.post("/:id/restore", recurringTransactionController.restoreRecurringTransaction);
