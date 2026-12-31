import { IncomeRepository } from "../repository/income.repository";
import { RecurringTransactionRepository } from "../repository/recurringTransaction.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { CreateIncomeRequest, UpdateIncomeRequest, Income, IncomeItem, IncomesResponse, UpdateIncomePaidStatusRequest } from "../types/Income";
import { filterByMember, materializeRecurring, toListResponse } from "../utils/transactions";
import { resolvePayment } from "../utils/paid";
import { formatDateOnly, withDateOnly } from "../utils/dates";
import { AppError } from "../utils/errors";
import { listedMonthStart, preservedMonthStart } from "../utils/listedMonth";
import { assertMemberInWorkspace } from "../utils/member";

export class IncomeService {
    constructor(
        private incomeRepository: IncomeRepository,
        private recurringTransactionRepository: RecurringTransactionRepository,
        private walletRepository: WalletRepository,
    ) { }

    private async assertWallet(walletId: number | null | undefined, workspaceId: number): Promise<number | null> {
        if (walletId == null) return null;
        const wallet = await this.walletRepository.getById(walletId, workspaceId);
        if (!wallet) {
            throw new AppError(400, "Carteira não encontrada");
        }
        return wallet.id;
    }

    async getIncomes(month: string, workspaceId: number, memberId?: number): Promise<IncomesResponse> {
        const incomes = await this.incomeRepository.getIncomes(month, workspaceId);
        await materializeRecurring({
            month,
            type: "income",
            workspaceId,
            existing: incomes,
            listRecurring: (m, t, wsId) => this.recurringTransactionRepository.getRecurringTransactionByDate(m, t, wsId),
            create: (data) => this.createIncome(data),
            hasInstance: (id) => this.incomeRepository.hasRecurringInMonth(id, month, workspaceId),
        });
        const { items, total, totalPaid, totalUnpaid } = toListResponse<IncomeItem>(
            filterByMember(incomes, memberId)
        );
        return { incomes: items, total, totalPaid, totalUnpaid };
    }

    async createIncome(data: CreateIncomeRequest): Promise<Income> {
        let { name, amount, date, dueDate, walletId, recurringTransactionId, paid, workspaceId, memberId, projected } = data;

        const resolvedWalletId = await this.assertWallet(walletId, workspaceId);
        if ((date || paid) && !resolvedWalletId) {
            throw new AppError(400, "Carteira é obrigatória ao marcar como recebido");
        }
        const payment = resolvePayment({ date, paid, walletId: resolvedWalletId });
        const resolvedMemberId = await assertMemberInWorkspace(memberId, workspaceId);

        const createdIncome = await this.incomeRepository.createIncome({
            name,
            amount,
            date: payment.date,
            dueDate: dueDate || null,
            walletId: payment.walletId,
            paymentMethodId: null,
            recurringTransactionId: recurringTransactionId || null,
            paid: payment.paid,
            projected: projected ?? Boolean(dueDate),
            workspaceId,
            memberId: resolvedMemberId,
            monthStart: listedMonthStart(dueDate || null, payment.date, data.month),
        });

        if (payment.walletId && payment.paid) {
            await this.walletRepository.updateWalletValue({
                id: payment.walletId, 
                amount, 
                operation: "income"
            });
        }

        return withDateOnly(createdIncome);
    }

    async updateIncome(i: UpdateIncomeRequest, workspaceId: number): Promise<Income> {
        const existing = await this.incomeRepository.getIncomeById(i.id, workspaceId);

        if (!existing) {
            throw new Error("Receita não encontrada");
        }

        const newName = i.name ?? existing.name;
        const newAmount = i.amount ?? existing.amount;
        const newDate = i.paid === false
            ? null
            : formatDateOnly(i.date !== undefined ? i.date : existing.date);
        const newDueDate = formatDateOnly(i.dueDate !== undefined ? i.dueDate : existing.dueDate);
        const nextWalletId = i.walletId !== undefined ? i.walletId : existing.walletId;
        const resolvedWalletId = await this.assertWallet(nextWalletId, workspaceId);
        const newMemberId = await assertMemberInWorkspace(i.memberId, workspaceId);
        const willBePaid = i.paid ?? existing.paid;
        if (willBePaid && !resolvedWalletId) {
            throw new AppError(400, "Carteira é obrigatória ao marcar como recebido");
        }

        const payment = resolvePayment({
            date: newDate,
            paid: willBePaid,
            walletId: resolvedWalletId,
        });

        if (existing.paid && existing.walletId) {
            await this.walletRepository.updateWalletValue({
                id: existing.walletId, 
                amount: existing.amount, 
                operation: "expense"
            });
        }

        const updatedIncome = await this.incomeRepository.updateIncome({
            id: i.id, 
            name: newName, 
            amount: newAmount, 
            date: payment.date, 
            dueDate: newDueDate, 
            walletId: payment.walletId,
            paymentMethodId: null,
            paid: payment.paid,
            projected: i.projected ?? existing.projected ?? Boolean(newDueDate),
            workspaceId,
            memberId: newMemberId,
            monthStart: listedMonthStart(newDueDate, payment.date, i.month, formatDateOnly(existing.monthStart)),
        });

        if (payment.paid && payment.walletId) {
            await this.walletRepository.updateWalletValue({
                id: payment.walletId, 
                amount: newAmount, 
                operation: "income"
            });
        }

        return withDateOnly(updatedIncome);
    }

    async updatePaidStatus(data: UpdateIncomePaidStatusRequest, workspaceId: number): Promise<Income> {
        const { id, paid, walletId, amount, date } = data;
        const existing = await this.incomeRepository.getIncomeById(id, workspaceId);

        if (!existing) {
            throw new Error("Receita não encontrada");
        }

        if (paid) {
            const resolvedWalletId = await this.assertWallet(walletId ?? existing.walletId, workspaceId);
            if (!resolvedWalletId) {
                throw new AppError(400, "Carteira é obrigatória ao marcar como recebido");
            }
            const updatedIncome = await this.incomeRepository.updatePaidStatus(
                id,
                true,
                resolvedWalletId,
                date ?? null,
                null,
            );
            await this.walletRepository.updateWalletValue({
                id: resolvedWalletId, 
                amount: amount ?? existing.amount, 
                operation: "income"
            });
            return withDateOnly(updatedIncome);
        }

        if (existing.walletId) {
            await this.walletRepository.updateWalletValue({
                id: existing.walletId, 
                amount: amount ?? existing.amount, 
                operation: "expense"
            });
        }
        const keepListedMonth = !formatDateOnly(existing.dueDate);
        return withDateOnly(await this.incomeRepository.updatePaidStatus(
            id,
            false,
            existing.walletId,
            null,
            null,
            keepListedMonth
                ? preservedMonthStart(existing.dueDate, existing.date, existing.monthStart, existing.createdAt)
                : null,
            keepListedMonth,
        ));
    }

    async deleteIncome(id: number, workspaceId: number): Promise<Income> {
        const existing = await this.incomeRepository.getIncomeById(id, workspaceId);

        if (!existing) {
            throw new Error("Receita não encontrada");
        }

        if (existing.deletedAt) {
            throw new AppError(404, "Receita não encontrada");
        }

        if (existing.paid && existing.walletId) {
            await this.walletRepository.updateWalletValue({
                id: existing.walletId, 
                amount: Number(existing.amount), 
                operation: "expense"
            });
        }

        const deleted = await this.incomeRepository.deleteIncome(id);
        if (!deleted) {
            throw new AppError(404, "Receita não encontrada");
        }
        return withDateOnly(deleted);
    }

    async restoreIncome(id: number, workspaceId: number): Promise<Income> {
        const existing = await this.incomeRepository.getIncomeById(id, workspaceId);
        if (!existing?.deletedAt) {
            throw new AppError(404, "Receita não encontrada");
        }

        if (existing.paid && existing.walletId) {
            await this.walletRepository.updateWalletValue({
                id: existing.walletId,
                amount: Number(existing.amount),
                operation: "income",
            });
        }

        const restored = await this.incomeRepository.restoreIncome(id);
        if (!restored) {
            throw new AppError(404, "Receita não encontrada");
        }
        return withDateOnly(restored);
    }
}