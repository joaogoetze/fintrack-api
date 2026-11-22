import { CategoryRepository } from "../repository/category.repository";
import { DashboardRepository } from "../repository/dashboard.repository";
import { ExpenseRepository } from "../repository/expense.repository";
import { IncomeRepository } from "../repository/income.repository";
import { RecurringTransactionRepository } from "../repository/recurringTransaction.repository";
import { TransferRepository } from "../repository/transfer.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { AuthRepository } from "../repository/auth.repository";
import { ApiTokenRepository } from "../repository/apiToken.repository";
import { ApiTokenService } from "../services/apiToken.service";
import { CategoryService } from "../services/category.service";
import { DashboardService } from "../services/dashboard.service";
import { ExpenseService } from "../services/expense.service";
import { IncomeService } from "../services/income.service";
import { RecurringTransactionService } from "../services/recurringTransaction.service";
import { TransferService } from "../services/transfer.service";
import { WalletService } from "../services/wallet.service";

const walletRepository = new WalletRepository();
const recurringTransactionRepository = new RecurringTransactionRepository();
const expenseRepository = new ExpenseRepository();
const incomeRepository = new IncomeRepository();

export const expenseService = new ExpenseService(
    expenseRepository,
    recurringTransactionRepository,
    walletRepository
);
export const incomeService = new IncomeService(
    incomeRepository,
    recurringTransactionRepository,
    walletRepository
);
export const dashboardService = new DashboardService(
    new DashboardRepository(),
    expenseService,
    incomeService
);
export const walletService = new WalletService(walletRepository);
export const categoryService = new CategoryService(new CategoryRepository());
export const recurringService = new RecurringTransactionService(recurringTransactionRepository);
export const transferService = new TransferService(new TransferRepository());
export const apiTokenService = new ApiTokenService(new ApiTokenRepository(), new AuthRepository());
