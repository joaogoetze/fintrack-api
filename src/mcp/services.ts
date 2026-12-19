import { CategoryRepository } from "../repository/category.repository";
import { DeleteImpactRepository } from "../repository/deleteImpact.repository";
import { DashboardRepository } from "../repository/dashboard.repository";
import { ExpenseRepository } from "../repository/expense.repository";
import { IncomeRepository } from "../repository/income.repository";
import { PaymentMethodRepository } from "../repository/paymentMethod.repository";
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
import { PaymentMethodService } from "../services/paymentMethod.service";
import { RecurringTransactionService } from "../services/recurringTransaction.service";
import { TransferService } from "../services/transfer.service";
import { WalletService } from "../services/wallet.service";

export const walletRepository = new WalletRepository();
export const recurringTransactionRepository = new RecurringTransactionRepository();
export const expenseRepository = new ExpenseRepository();
export const incomeRepository = new IncomeRepository();
const paymentMethodRepository = new PaymentMethodRepository();
const transferRepository = new TransferRepository();

export const expenseService = new ExpenseService(
    expenseRepository,
    recurringTransactionRepository,
    walletRepository,
    paymentMethodRepository,
    transferRepository,
);
export const incomeService = new IncomeService(
    incomeRepository,
    recurringTransactionRepository,
    walletRepository,
);
export const dashboardService = new DashboardService(
    new DashboardRepository(),
    expenseService,
    incomeService,
    walletRepository,
);
const deleteImpactRepository = new DeleteImpactRepository();
export const paymentMethodService = new PaymentMethodService(paymentMethodRepository, walletRepository);
export const walletService = new WalletService(walletRepository, deleteImpactRepository, paymentMethodService);
export const categoryService = new CategoryService(new CategoryRepository(), deleteImpactRepository);
export const recurringService = new RecurringTransactionService(
    recurringTransactionRepository,
    paymentMethodRepository,
    walletRepository,
);
export const transferService = new TransferService(transferRepository);
export const apiTokenService = new ApiTokenService(new ApiTokenRepository(), new AuthRepository());
