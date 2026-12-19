import { DashboardRepository } from "../repository/dashboard.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { ExpenseService } from "./expense.service";
import { IncomeService } from "./income.service";
import { Summary, DueTransaction, CategoryEstimate } from "../types/Dashboard";
import { ExpenseItem } from "../types/Expense";
import { Wallet } from "../types/Wallet";
import { formatDateOnly } from "../utils/dates";

export class DashboardService {
    constructor(
        private dashboardRepository: DashboardRepository,
        private expenseService: ExpenseService,
        private incomeService: IncomeService,
        private walletRepository: WalletRepository,
    ) { }

    async getOverview(month: string, workspaceId: number, memberId?: number): Promise<{
        summary: Summary;
        dueTransactions: DueTransaction[];
        expenses: ExpenseItem[];
        wallets: Wallet[];
    }> {
        const { expenses } = await this.expenseService.getExpenses(month, workspaceId, memberId);
        await this.incomeService.getIncomes(month, workspaceId);
        const [summary, dueTransactions, wallets] = await Promise.all([
            this.composeSummary(month, workspaceId, memberId),
            this.listDues(month, workspaceId, memberId),
            this.walletRepository.getWallets(workspaceId, memberId),
        ]);
        return { summary, dueTransactions, expenses, wallets };
    }

    async getSummary(month: string, workspaceId: number, memberId?: number): Promise<Summary> {
        const summary = await this.dashboardRepository.getSummary(month, workspaceId);

        if (Number(summary.totalExpenses) === 0 && Number(summary.totalIncome) === 0) {
            await this.expenseService.getExpenses(month, workspaceId);
            await this.incomeService.getIncomes(month, workspaceId);
        }

        return this.composeSummary(month, workspaceId, memberId);
    }

    private async composeSummary(month: string, workspaceId: number, memberId?: number): Promise<Summary> {
        const summary = await this.dashboardRepository.getSummary(month, workspaceId, memberId);
        const totalIncome = Number(summary.totalIncome);
        const paidIncome = Number(summary.paidIncome || 0);
        const unpaidIncome = Number(summary.unpaidIncome || 0);

        const totalExpenses = Number(summary.totalExpenses);
        const paidExpenses = Number(summary.paidExpenses || 0);
        const unpaidExpenses = Number(summary.unpaidExpenses || 0);
        const materializedRecurringIncome = Number(summary.materializedRecurringIncome || 0);
        const materializedRecurringExpenses = Number(summary.materializedRecurringExpenses || 0);
        const projectedIncome = Number(summary.projectedIncome || 0);

        await this.dashboardRepository.materializeMonthEstimates(month, workspaceId);
        const estimateRows = await this.dashboardRepository.getCategoryEstimates(month, workspaceId, memberId);
        const categoryEstimates: CategoryEstimate[] = estimateRows.map((row) => {
            const estimatedAmount = Number(row.estimatedAmount);
            const spent = Number(row.spent || 0);
            const cap = Math.round(estimatedAmount * 100) / 100;
            const remaining = Math.max(0, Math.round((cap - spent) * 100) / 100);
            return {
                categoryId: row.id,
                name: row.name,
                estimatedAmount,
                cap,
                spent,
                remaining,
            };
        });
        const categoryEstimateRemaining = categoryEstimates.reduce(
            (sum, item) => sum + item.remaining,
            0
        );
        const categoryEstimateTotal = categoryEstimates.reduce(
            (sum, item) => sum + item.cap,
            0
        );

        return { 
            totalIncome, 
            paidIncome,
            unpaidIncome,
            totalExpenses, 
            paidExpenses,
            unpaidExpenses,
            materializedRecurringIncome,
            materializedRecurringExpenses,
            projectedIncome,
            categoryEstimateRemaining,
            categoryEstimates,
            confirmedBalance: paidIncome - paidExpenses,
            projectedBalance: projectedIncome - categoryEstimateTotal
        };
    }

    async getDueTransactions(month: string, workspaceId: number, memberId?: number): Promise<DueTransaction[]> {
        await this.expenseService.getExpenses(month, workspaceId);
        await this.incomeService.getIncomes(month, workspaceId);
        return this.listDues(month, workspaceId, memberId);
    }

    private async listDues(month: string, workspaceId: number, memberId?: number): Promise<DueTransaction[]> {
        const [dueExpenses, dueIncomes] = await Promise.all([
            this.dashboardRepository.getDueExpenses(month, workspaceId, memberId),
            this.dashboardRepository.getDueIncomes(month, workspaceId, memberId),
        ]);
        
        const transactions = [...dueExpenses, ...dueIncomes];

        const dateKey = (value: string | Date | null | undefined): string | null => {
            if (!value) return null;
            return typeof value === "string" ? value.slice(0, 10) : formatDateOnly(value);
        };

        transactions.sort((a, b) => {
            if (a.paid !== b.paid) {
                return a.paid ? 1 : -1;
            }

            if (!a.paid) {
                const dueA = dateKey(a.dueDate);
                const dueB = dateKey(b.dueDate);
                if (dueA === dueB) return 0;
                if (!dueA) return 1;
                if (!dueB) return -1;
                return dueA < dueB ? -1 : 1;
            }

            const dateA = dateKey(a.date);
            const dateB = dateKey(b.date);
            if (dateA === dateB) return 0;
            if (!dateA) return 1;
            if (!dateB) return -1;
            return dateA > dateB ? -1 : 1;
        });

        const normalize = (e: DueTransaction): DueTransaction => ({
            ...e,
            amount: Number(e.amount),
            date: formatDateOnly(e.date),
            dueDate: formatDateOnly(e.dueDate),
        });

        return transactions.map((e) => normalize(e));
    }
}