import { Router } from "express";
import { IncomeRepository } from "../repository/income.repository";
import { RecurringTransactionRepository } from "../repository/recurringTransaction.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { IncomeService } from "../services/income.service";
import { IncomeController } from "../controllers/income.controller";

export const incomeRoutes = Router();

const incomeRepository = new IncomeRepository();
const recurringTransactionRepository = new RecurringTransactionRepository();
const walletRepository = new WalletRepository();
const incomeService = new IncomeService(incomeRepository, recurringTransactionRepository, walletRepository);
const incomeController = new IncomeController(incomeService);

incomeRoutes.get("/:month", incomeController.getIncomes);
incomeRoutes.post("/", incomeController.createIncome);
incomeRoutes.put("/:id/paid", incomeController.updatePaidStatus);
incomeRoutes.put("/:id", incomeController.updateIncome);
incomeRoutes.delete("/:id", incomeController.deleteIncome);
incomeRoutes.post("/:id/restore", incomeController.restoreIncome);
