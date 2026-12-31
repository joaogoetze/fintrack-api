import { ExpenseRepository } from "../repository/expense.repository";
import { PaymentMethodRepository } from "../repository/paymentMethod.repository";
import { RecurringTransactionRepository } from "../repository/recurringTransaction.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { TransferRepository } from "../repository/transfer.repository";
import { Expense, ExpenseItem, ExpensesResponse, CreateExpenseRequest, UpdateExpenseRequest, UpdateExpensePaidStatusRequest } from "../types/Expense";
import { filterByMember, materializeRecurring, toListResponse } from "../utils/transactions";
import { resolvePayment } from "../utils/paid";
import { format } from "date-fns";
import { formatDateOnly, withDateOnly } from "../utils/dates";
import { PaymentMethod } from "../types/PaymentMethod";
import { AppError } from "../utils/errors";
import { listedMonthStart, preservedMonthStart } from "../utils/listedMonth";
import { assertMemberInWorkspace } from "../utils/member";
import { clampDayInMonth, installmentBaseName, installmentLabel, invoiceDueDate } from "../utils/invoice";

export class ExpenseService {
    constructor(
        private expenseRepository: ExpenseRepository,
        private recurringTransactionRepository: RecurringTransactionRepository,
        private walletRepository: WalletRepository,
        private paymentMethodRepository: PaymentMethodRepository,
        private transferRepository: TransferRepository,
    ) { }

    private async loadMethod(paymentMethodId: number | null | undefined, workspaceId: number): Promise<PaymentMethod | null> {
        if (paymentMethodId == null) return null;
        const method = await this.paymentMethodRepository.getById(paymentMethodId, workspaceId);
        if (!method) {
            throw new AppError(400, "Método de pagamento não encontrado");
        }
        return method;
    }

    async getExpenses(month: string, workspaceId: number, memberId?: number): Promise<ExpensesResponse> {
        const expenses = await this.expenseRepository.getExpenses(month, workspaceId);
        
        await materializeRecurring({
            month,
            type: "expense",
            workspaceId,
            existing: expenses,
            listRecurring: (m, t, wsId) => this.recurringTransactionRepository.getRecurringTransactionByDate(m, t, wsId),
            create: (data) => this.createExpense(data),
            hasInstance: (id) => this.expenseRepository.hasRecurringInMonth(id, month, workspaceId),
        });
        const { items, total, totalPaid, totalUnpaid } = toListResponse<ExpenseItem>(
            filterByMember(expenses, memberId)
        );
        return { expenses: items, total, totalPaid, totalUnpaid };
    }

    async createExpense(data: CreateExpenseRequest): Promise<Expense> {
        const method = await this.loadMethod(data.paymentMethodId, data.workspaceId);
        if (method?.kind === "invoice") {
            return this.createInvoiceExpenses(data, method);
        }

        const isInvestment = method?.kind === "investment";
        const sourceWalletId = isInvestment ? data.walletId ?? null : method?.walletId ?? null;
        const destinationWalletId = isInvestment ? data.destinationWalletId ?? null : null;
        if (isInvestment) {
            await this.assertInvestmentWallets(sourceWalletId, destinationWalletId, data.workspaceId, Boolean(data.paid || data.date));
        }
        const payment = resolvePayment({ date: data.date, paid: data.paid, walletId: sourceWalletId });
        const resolvedMemberId = await assertMemberInWorkspace(data.memberId, data.workspaceId);

        const createdExpense = await this.expenseRepository.createExpense({
            ...data,
            name: data.name,
            date: payment.date,
            dueDate: data.dueDate || null,
            walletId: isInvestment ? sourceWalletId : payment.walletId,
            destinationWalletId,
            paymentMethodId: method?.id ?? null,
            categoryId: data.categoryId || null,
            recurringTransactionId: data.recurringTransactionId || null,
            paid: payment.paid,
            memberId: resolvedMemberId,
            purchasedAt: null,
            installmentGroupId: null,
            installmentIndex: null,
            installmentCount: null,
            monthStart: listedMonthStart(data.dueDate || null, payment.date, data.month),
        });

        if (isInvestment && payment.paid && sourceWalletId && destinationWalletId) {
            await this.createInvestmentTransfer(
                createdExpense.id,
                data.amount,
                payment.date,
                sourceWalletId,
                destinationWalletId,
                data.workspaceId,
            );
        } else if (payment.walletId && payment.paid) {
            await this.walletRepository.updateWalletValue({
                id: payment.walletId,
                amount: data.amount,
                operation: "expense",
            });
        }

        return withDateOnly(createdExpense);
    }

    private async createInvoiceExpenses(data: CreateExpenseRequest, method: PaymentMethod): Promise<Expense> {
        if (method.closingDay == null || method.dueDay == null) {
            throw new AppError(400, "Método de fatura sem dia de fechamento ou vencimento");
        }
        const memberId = await assertMemberInWorkspace(data.memberId, data.workspaceId);
        const isRecurring = Boolean(data.recurringTransactionId);
        const count = isRecurring ? 1 : Math.min(48, Math.max(1, data.installmentCount ?? 1));
        if (!isRecurring && count > 1 && !data.purchasedAt) {
            throw new AppError(400, "Data da compra é obrigatória para despesa no crédito");
        }
        if (!isRecurring && !data.purchasedAt) {
            throw new AppError(400, "Data da compra é obrigatória para despesa no crédito");
        }

        const purchasedAt = isRecurring
            ? null
            : data.purchasedAt!;
        const installmentAmount = Math.round(data.amount * 100) / 100;
        let groupId: number | null = null;
        let first: Expense | null = null;

        for (let index = 0; index < count; index += 1) {
            const dueDate = isRecurring
                ? this.recurringInvoiceDue(data.dueDate, method.dueDay)
                : invoiceDueDate(purchasedAt!, method.closingDay, method.dueDay, index);
            const label = count > 1 ? `${data.name} (${index + 1}/${count})` : data.name;
            const created = await this.expenseRepository.createExpense({
                ...data,
                name: label,
                amount: installmentAmount,
                date: null,
                dueDate,
                walletId: null,
                paymentMethodId: method.id,
                categoryId: data.categoryId || null,
                recurringTransactionId: data.recurringTransactionId || null,
                paid: false,
                memberId,
                purchasedAt,
                installmentGroupId: groupId,
                installmentIndex: count > 1 ? index + 1 : null,
                installmentCount: count > 1 ? count : null,
            });
            if (!first) {
                first = created;
                if (count > 1) {
                    groupId = created.id;
                    await this.expenseRepository.setInstallmentGroup(created.id, created.id, 1, count);
                    first = { ...created, installmentGroupId: created.id, installmentIndex: 1, installmentCount: count };
                }
            }
        }

        return withDateOnly(first!);
    }

    private recurringInvoiceDue(dueDate: string | null | undefined, dueDay: number): string {
        const month = dueDate?.slice(0, 7);
        if (!month || month.length !== 7) {
            throw new AppError(400, "Mês da recorrente inválido para a fatura");
        }
        return clampDayInMonth(month, dueDay);
    }

    private dueDateForInvoiceMethod(
        row: Pick<Expense, "purchasedAt" | "dueDate" | "installmentIndex" | "recurringTransactionId">,
        method: PaymentMethod,
    ): string {
        if (method.closingDay == null || method.dueDay == null) {
            throw new AppError(400, "Método de fatura sem dia de fechamento ou vencimento");
        }
        if (row.recurringTransactionId) {
            return this.recurringInvoiceDue(formatDateOnly(row.dueDate), method.dueDay);
        }
        const purchasedAt = formatDateOnly(row.purchasedAt);
        if (purchasedAt) {
            const offset = Math.max(0, (row.installmentIndex ?? 1) - 1);
            return invoiceDueDate(purchasedAt, method.closingDay, method.dueDay, offset);
        }
        const currentDue = formatDateOnly(row.dueDate);
        if (currentDue) {
            return clampDayInMonth(currentDue.slice(0, 7), method.dueDay);
        }
        throw new AppError(400, "Data da compra é obrigatória para despesa no crédito");
    }

    async updateExpense(ex: UpdateExpenseRequest, workspaceId: number, scope?: string): Promise<Expense> {
        const existing = await this.expenseRepository.getExpenseById(ex.id, workspaceId);

        if (!existing) {
            throw new Error("Despesa não encontrada");
        }

        const newName = ex.name ?? existing.name;
        const newAmount = ex.amount ?? existing.amount;
        const nextMethodId = ex.paymentMethodId !== undefined ? ex.paymentMethodId : existing.paymentMethodId;
        const method = await this.loadMethod(nextMethodId, workspaceId);
        const existingMethod = existing.paymentMethodId
            ? await this.paymentMethodRepository.getById(existing.paymentMethodId, workspaceId)
            : undefined;
        const becomingInvoice = method?.kind === "invoice";
        const wasInvoice = existingMethod?.kind === "invoice";
        const convertingToInvoice = becomingInvoice && !wasInvoice;
        const purchasedAt = becomingInvoice
            ? formatDateOnly(
                ex.purchasedAt !== undefined && ex.purchasedAt !== null
                    ? ex.purchasedAt
                    : (existing.purchasedAt ?? (convertingToInvoice ? (ex.date ?? existing.date) : null)),
            )
            : null;
        const newDueDate = becomingInvoice
            ? this.dueDateForInvoiceMethod({
                purchasedAt,
                dueDate: existing.dueDate,
                installmentIndex: existing.installmentIndex,
                recurringTransactionId: existing.recurringTransactionId,
            }, method)
            : formatDateOnly(ex.dueDate !== undefined ? ex.dueDate : existing.dueDate);
        const newDate = convertingToInvoice
            ? null
            : ex.paid === false
                ? null
                : formatDateOnly(ex.date !== undefined ? ex.date : existing.date);
        const newCategoryId = ex.categoryId !== undefined ? ex.categoryId : existing.categoryId;
        const newMemberId = await assertMemberInWorkspace(ex.memberId, workspaceId);

        const isInvestment = method?.kind === "investment";
        const sourceWalletId = isInvestment
            ? (ex.walletId !== undefined ? ex.walletId : existing.walletId)
            : (method?.walletId ?? null);
        const destinationWalletId = isInvestment
            ? (ex.destinationWalletId !== undefined ? ex.destinationWalletId : existing.destinationWalletId)
            : null;
        const nextPaid = convertingToInvoice ? false : (ex.paid ?? existing.paid);
        if (isInvestment) {
            await this.assertInvestmentWallets(sourceWalletId, destinationWalletId, workspaceId, Boolean(nextPaid || newDate));
        }

        const payment = resolvePayment({
            date: newDate,
            paid: nextPaid,
            walletId: sourceWalletId,
        });
        const unpaidInvoice = becomingInvoice && !payment.paid;

        const reversed = await this.transferRepository.reverseByExpense(existing.id, workspaceId);
        if (!reversed && existing.paid && existing.walletId) {
            await this.walletRepository.updateWalletValue({
                id: existing.walletId, 
                amount: existing.amount, 
                operation: "income"
            });
        }

        const updatedExpense = await this.expenseRepository.updateExpense({
            id: ex.id, 
            name: newName, 
            amount: newAmount, 
            date: payment.date, 
            dueDate: newDueDate, 
            walletId: isInvestment ? sourceWalletId : (unpaidInvoice ? null : payment.walletId),
            destinationWalletId,
            paymentMethodId: method?.id ?? null,
            categoryId: newCategoryId,
            paid: payment.paid,
            workspaceId,
            memberId: newMemberId,
            purchasedAt,
            monthStart: listedMonthStart(newDueDate, payment.date, ex.month, formatDateOnly(existing.monthStart)),
        });

        if (isInvestment && payment.paid && sourceWalletId && destinationWalletId) {
            await this.createInvestmentTransfer(
                existing.id,
                newAmount,
                payment.date,
                sourceWalletId,
                destinationWalletId,
                workspaceId,
            );
        } else if (payment.paid && payment.walletId) {
            await this.walletRepository.updateWalletValue({
                id: payment.walletId, 
                amount: newAmount, 
                operation: "expense" 
            });
        }

        if ((scope === "later" || scope === "all") && existing.installmentGroupId && existing.installmentIndex != null) {
            const fromIndex = scope === "all" ? 1 : existing.installmentIndex;
            const rows = await this.expenseRepository.listFromInstallment(
                existing.installmentGroupId,
                fromIndex,
                workspaceId,
            );
            const count = existing.installmentCount ?? rows.length;
            const base = installmentBaseName(newName);
            for (const row of rows) {
                if (row.id === existing.id) continue;
                const index = row.installmentIndex ?? 1;
                await this.expenseRepository.patchInstallmentShared({
                    id: row.id,
                    name: installmentLabel(base, index, count),
                    amount: newAmount,
                    categoryId: newCategoryId ?? null,
                    memberId: newMemberId,
                    paymentMethodId: method?.id ?? null,
                    dueDate: method?.kind === "invoice"
                        ? this.dueDateForInvoiceMethod(row, method)
                        : formatDateOnly(row.dueDate),
                });
            }
        }

        return withDateOnly(updatedExpense);
    }

    async deleteExpense(id: number, workspaceId: number, scope?: string): Promise<Expense> {
        const existing = await this.expenseRepository.getExpenseById(id, workspaceId);

        if (!existing || existing.deletedAt) {
            throw new AppError(404, "Despesa não encontrada");
        }

        const deletedAt = new Date();

        if (scope === "later" && existing.installmentGroupId && existing.installmentIndex != null) {
            const rows = await this.expenseRepository.listFromInstallment(
                existing.installmentGroupId,
                existing.installmentIndex,
                workspaceId,
            );

            let last = existing;
            for (const row of rows) {
                await this.reverseExpenseEffect(row, workspaceId);
                const deleted = await this.expenseRepository.deleteExpense(row.id, deletedAt);
                if (deleted) last = deleted;
            }
            return withDateOnly(last);
        }

        await this.reverseExpenseEffect(existing, workspaceId);
        const deleted = await this.expenseRepository.deleteExpense(id, deletedAt);
        if (!deleted) {
            throw new AppError(404, "Despesa não encontrada");
        }
        return withDateOnly(deleted);
    }

    async restoreExpense(id: number, workspaceId: number, scope?: string): Promise<Expense> {
        const existing = await this.expenseRepository.getExpenseById(id, workspaceId);
        if (!existing?.deletedAt) {
            throw new AppError(404, "Despesa não encontrada");
        }

        const targets = scope === "later" && existing.installmentGroupId && existing.installmentIndex != null
            ? await this.expenseRepository.listDeletedInstallments(
                existing.installmentGroupId,
                existing.installmentIndex,
                workspaceId,
                existing.deletedAt,
            )
            : [existing];

        if (targets.length === 0) {
            throw new AppError(404, "Despesa não encontrada");
        }

        let last = existing;
        for (const row of targets) {
            await this.reapplyExpenseEffect(row, workspaceId);
            const restored = await this.expenseRepository.restoreExpense(row.id);
            if (restored) last = restored;
        }
        return withDateOnly(last);
    }

    private async reverseExpenseEffect(row: Expense, workspaceId: number): Promise<void> {
        const reversed = await this.transferRepository.reverseByExpense(row.id, workspaceId);
        if (!reversed && row.paid && row.walletId) {
            await this.walletRepository.updateWalletValue({
                id: row.walletId,
                amount: Number(row.amount),
                operation: "income",
            });
        }
    }

    private async reapplyExpenseEffect(row: Expense, workspaceId: number): Promise<void> {
        if (!row.paid) return;
        if (row.destinationWalletId && row.walletId) {
            await this.transferRepository.createTransfer({
                sourceWalletId: row.walletId,
                destinationWalletId: row.destinationWalletId,
                amount: Number(row.amount),
                date: formatDateOnly(row.date) ?? format(new Date(), "yyyy-MM-dd"),
                workspaceId,
                expenseId: row.id,
            });
            return;
        }
        if (row.walletId) {
            await this.walletRepository.updateWalletValue({
                id: row.walletId,
                amount: Number(row.amount),
                operation: "expense",
            });
        }
    }

    async getInvoiceCycle(id: number, workspaceId: number): Promise<{ count: number; total: number }> {
        const existing = await this.expenseRepository.getExpenseById(id, workspaceId);
        if (!existing) {
            throw new AppError(404, "Despesa não encontrada");
        }
        const method = await this.loadMethod(existing.paymentMethodId, workspaceId);
        if (method?.kind !== "invoice" || !existing.paymentMethodId || !existing.dueDate) {
            return { count: 1, total: Number(existing.amount) };
        }
        const dueDate = formatDateOnly(existing.dueDate);
        if (!dueDate) {
            return { count: 1, total: Number(existing.amount) };
        }
        const unpaid = await this.expenseRepository.listUnpaidInvoiceCycle(
            existing.paymentMethodId,
            dueDate,
            workspaceId,
        );
        const total = unpaid.reduce((sum, row) => sum + Number(row.amount), 0);
        return { count: unpaid.length, total };
    }

    async updatePaidStatus(data: UpdateExpensePaidStatusRequest, workspaceId: number): Promise<Expense> {
        const { id, paid, paymentMethodId, amount, date, settleInvoice } = data;
        const existing = await this.expenseRepository.getExpenseById(id, workspaceId);

        if (!existing) {
            throw new Error("Despesa não encontrada");
        }

        if (paid) {
            const methodId = paymentMethodId ?? existing.paymentMethodId;
            const method = await this.loadMethod(methodId, workspaceId);
            if (!method) {
                throw new AppError(400, "Método de pagamento é obrigatório ao marcar como pago");
            }
            if (method.kind !== "investment" && method.walletId == null) {
                throw new AppError(400, "Método de pagamento é obrigatório ao marcar como pago");
            }

            const cycleDue = formatDateOnly(existing.dueDate);
            if (settleInvoice && method.kind === "invoice" && method.walletId != null && existing.paymentMethodId && cycleDue) {
                const unpaid = await this.expenseRepository.listUnpaidInvoiceCycle(
                    existing.paymentMethodId,
                    cycleDue,
                    workspaceId,
                );
                let last = existing;
                for (const row of unpaid) {
                    last = await this.markExpensePaid(
                        row,
                        method.id,
                        method.walletId,
                        date ?? null,
                        row.amount,
                        row.id === existing.id ? data.categoryId ?? null : null,
                        row.id === existing.id && data.categoryId !== undefined,
                    );
                }
                return withDateOnly(last);
            }

            if (method.kind === "investment") {
                const sourceWalletId = data.sourceWalletId ?? existing.walletId;
                const destinationWalletId = data.destinationWalletId ?? existing.destinationWalletId;
                await this.assertInvestmentWallets(sourceWalletId, destinationWalletId, workspaceId, true);
                const payDate = date ?? format(new Date(), "yyyy-MM-dd");
                await this.createInvestmentTransfer(
                    existing.id,
                    existing.amount,
                    payDate,
                    sourceWalletId!,
                    destinationWalletId!,
                    workspaceId,
                );
                return withDateOnly(await this.expenseRepository.updatePaidStatus(
                    existing.id,
                    true,
                    sourceWalletId,
                    payDate,
                    method.id,
                    destinationWalletId,
                    data.categoryId ?? null,
                    data.categoryId !== undefined,
                ));
            }

            if (method.walletId == null) {
                throw new AppError(400, "Método de pagamento é obrigatório ao marcar como pago");
            }
            return withDateOnly(await this.markExpensePaid(
                existing,
                method.id,
                method.walletId,
                date ?? null,
                amount ?? existing.amount,
                data.categoryId ?? null,
                data.categoryId !== undefined,
            ));
        }

        const reversed = await this.transferRepository.reverseByExpense(id, workspaceId);
        if (!reversed && existing.walletId) {
            await this.walletRepository.updateWalletValue({
                id: existing.walletId, 
                amount: amount ?? existing.amount, 
                operation: "income" 
            });
        }
        const keepInvestmentWallets = reversed || existing.destinationWalletId != null;
        const keepListedMonth = !formatDateOnly(existing.dueDate);
        return withDateOnly(await this.expenseRepository.updatePaidStatus(
            id,
            false,
            keepInvestmentWallets ? existing.walletId : null,
            null,
            existing.paymentMethodId ?? null,
            keepInvestmentWallets ? existing.destinationWalletId ?? null : null,
            null,
            false,
            keepListedMonth
                ? preservedMonthStart(existing.dueDate, existing.date, existing.monthStart, existing.createdAt)
                : null,
            keepListedMonth,
        ));
    }

    private async assertInvestmentWallets(
        sourceWalletId: number | null | undefined,
        destinationWalletId: number | null | undefined,
        workspaceId: number,
        required: boolean,
    ): Promise<void> {
        if (!sourceWalletId && !destinationWalletId && !required) return;
        if (!sourceWalletId || !destinationWalletId) {
            throw new AppError(400, "Informe a carteira de origem e a de destino");
        }
        if (sourceWalletId === destinationWalletId) {
            throw new AppError(400, "A carteira de destino deve ser diferente da origem");
        }
        const wallets = await this.walletRepository.getWallets(workspaceId);
        if (!wallets.some((wallet) => wallet.id === sourceWalletId) || !wallets.some((wallet) => wallet.id === destinationWalletId)) {
            throw new AppError(400, "Carteira não encontrada");
        }
    }

    private async createInvestmentTransfer(
        expenseId: number,
        amount: number,
        date: string | null,
        sourceWalletId: number,
        destinationWalletId: number,
        workspaceId: number,
    ): Promise<void> {
        await this.transferRepository.createTransfer({
            sourceWalletId,
            destinationWalletId,
            amount,
            date: date ?? format(new Date(), "yyyy-MM-dd"),
            workspaceId,
            expenseId,
        });
    }

    private async markExpensePaid(
        expense: Expense,
        paymentMethodId: number,
        walletId: number,
        date: string | null,
        amount: number,
        categoryId: number | null = null,
        setCategory = false,
    ): Promise<Expense> {
        const updated = await this.expenseRepository.updatePaidStatus(
            expense.id,
            true,
            walletId,
            date,
            paymentMethodId,
            null,
            categoryId,
            setCategory,
        );
        await this.walletRepository.updateWalletValue({
            id: walletId,
            amount,
            operation: "expense",
        });
        return updated;
    }
}