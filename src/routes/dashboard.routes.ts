import { Router } from "express";
import { DashboardRepository } from "../repository/dashboard.repository";
import { ExpenseRepository } from "../repository/expense.repository";
import { PaymentMethodRepository } from "../repository/paymentMethod.repository";
import { IncomeRepository } from "../repository/income.repository";
import { RecurringTransactionRepository } from "../repository/recurringTransaction.repository";
import { TransferRepository } from "../repository/transfer.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { ExpenseService } from "../services/expense.service";
import { IncomeService } from "../services/income.service";
import { DashboardService } from "../services/dashboard.service";
import { DashboardController } from "../controllers/dashboard.controller";

export const dashboardRoutes = Router();

const dashboardRepository = new DashboardRepository();
const expenseRepository = new ExpenseRepository();
const incomeRepository = new IncomeRepository();
const recurringTransactionRepository = new RecurringTransactionRepository();
const walletRepository = new WalletRepository();
const paymentMethodRepository = new PaymentMethodRepository();
const transferRepository = new TransferRepository();
const expenseService = new ExpenseService(expenseRepository, recurringTransactionRepository, walletRepository, paymentMethodRepository, transferRepository);
const incomeService = new IncomeService(incomeRepository, recurringTransactionRepository, walletRepository);
const dashboardService = new DashboardService(dashboardRepository, expenseService, incomeService, walletRepository);
const dashboardController = new DashboardController(dashboardService);

dashboardRoutes.get("/summary/:month", dashboardController.getSummary);
dashboardRoutes.get("/dues/:month", dashboardController.getDueTransactions);
dashboardRoutes.get("/:month", dashboardController.getOverview);
