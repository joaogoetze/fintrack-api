import { PaymentMethodRepository } from "../repository/paymentMethod.repository";
import { RecurringTransactionRepository } from "../repository/recurringTransaction.repository";
import { WalletRepository } from "../repository/wallet.repository";
import {
    CreateRecurringTransactionInput,
    RecurringTransactionItem,
    RecurringTransactionsResponse,
    UpdateRecurringTransactionInput
} from "../types/RecurringTransaction";
import { AppError } from "../utils/errors";
import { assertMemberInWorkspace } from "../utils/member";

export class RecurringTransactionService {
    constructor(
        private recurringTransactionRepository: RecurringTransactionRepository,
        private paymentMethodRepository: PaymentMethodRepository,
        private walletRepository: WalletRepository,
    ) {}

    private async assertMethod(paymentMethodId: number | null | undefined, workspaceId: number): Promise<number | null> {
        if (paymentMethodId == null) return null;
        const method = await this.paymentMethodRepository.getById(paymentMethodId, workspaceId);
        if (!method) {
            throw new AppError(400, "Método de pagamento não encontrado");
        }
        return method.id;
    }

    private async assertWallet(walletId: number | null | undefined, workspaceId: number): Promise<number | null> {
        if (walletId == null) return null;
        const wallet = await this.walletRepository.getById(walletId, workspaceId);
        if (!wallet) {
            throw new AppError(400, "Carteira não encontrada");
        }
        return wallet.id;
    }

    private async linksForType(
        type: "income" | "expense",
        paymentMethodId: number | null | undefined,
        walletId: number | null | undefined,
        workspaceId: number,
    ): Promise<{ paymentMethodId: number | null; walletId: number | null }> {
        if (type === "income") {
            return {
                paymentMethodId: null,
                walletId: await this.assertWallet(walletId, workspaceId),
            };
        }
        return {
            paymentMethodId: await this.assertMethod(paymentMethodId, workspaceId),
            walletId: null,
        };
    }

    async getRecurringTransactions(workspaceId: number, type?: string, memberId?: number): Promise<RecurringTransactionsResponse> {
        const items = await this.recurringTransactionRepository.getRecurringTransactions(workspaceId, type, memberId);

        const totalIncomes = items
            .filter((t) => t.type === "income")
            .reduce((sum, t) => sum + Number(t.amount), 0);

        const totalExpenses = items
            .filter((t) => t.type === "expense")
            .reduce((sum, t) => sum + Number(t.amount), 0);

        return {
            recurringTransactions: items,
            total: items.length,
            totalIncomes,
            totalExpenses,
            netAmount: totalIncomes - totalExpenses,
        };
    }

    async createRecurringTransaction(data: CreateRecurringTransactionInput): Promise<RecurringTransactionItem> {
        const memberId = await assertMemberInWorkspace(data.memberId, data.workspaceId);
        const links = await this.linksForType(data.type, data.paymentMethodId, data.walletId, data.workspaceId);
        return await this.recurringTransactionRepository.createRecurringTransacion({ ...data, memberId, ...links });
    }

    async updateRecurringTransaction(data: UpdateRecurringTransactionInput, workspaceId: number): Promise<RecurringTransactionItem> {
        const memberId = await assertMemberInWorkspace(data.memberId, workspaceId);
        const existing = await this.recurringTransactionRepository.getById(data.id, workspaceId);
        if (!existing) {
            throw new AppError(404, "Transação recorrente não encontrada");
        }
        const links = await this.linksForType(existing.type, data.paymentMethodId, data.walletId, workspaceId);
        const updated = await this.recurringTransactionRepository.updateRecurringTransaction({ ...data, memberId, ...links }, workspaceId);
        if (!updated) {
            throw new AppError(404, "Transação recorrente não encontrada");
        }
        return updated;
    }

    async deleteRecurringTransaction(id: number, workspaceId: number): Promise<RecurringTransactionItem> {
        const deleted = await this.recurringTransactionRepository.deleteRecurringTransaction(id, workspaceId);
        if (!deleted) {
            throw new AppError(404, "Transação recorrente não encontrada");
        }
        return deleted;
    }

    async restoreRecurringTransaction(id: number, workspaceId: number): Promise<RecurringTransactionItem> {
        const restored = await this.recurringTransactionRepository.restoreRecurringTransaction(id, workspaceId);
        if (!restored) {
            throw new AppError(404, "Transação recorrente não encontrada");
        }
        return restored;
    }
}
