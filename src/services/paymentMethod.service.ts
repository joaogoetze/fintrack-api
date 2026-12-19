import { PaymentMethodRepository } from "../repository/paymentMethod.repository";
import { WalletRepository } from "../repository/wallet.repository";
import {
    CreatePaymentMethodRequest,
    PaymentMethod,
    PaymentMethodsResponse,
    UpdatePaymentMethodRequest,
} from "../types/PaymentMethod";
import { AppError } from "../utils/errors";

export class PaymentMethodService {
    constructor(
        private paymentMethodRepository: PaymentMethodRepository,
        private walletRepository: WalletRepository,
    ) {}

    async getPaymentMethods(workspaceId: number, memberId?: number): Promise<PaymentMethodsResponse> {
        const paymentMethods = await this.paymentMethodRepository.getPaymentMethods(workspaceId, memberId);
        return { paymentMethods, total: paymentMethods.length };
    }

    async createPaymentMethod(data: CreatePaymentMethodRequest): Promise<PaymentMethod> {
        const name = data.name.trim();
        const normalized = this.normalizeKind(data.kind, data.closingDay, data.dueDay);
        if (normalized.kind !== "investment") {
            if (data.walletId == null) {
                throw new AppError(400, "Selecione uma carteira");
            }
            await this.assertWallet(data.walletId, data.workspaceId);
        }
        await this.assertUniqueName(name, data.workspaceId);
        return this.paymentMethodRepository.createPaymentMethod({
            ...data,
            name,
            walletId: normalized.kind === "investment" ? null : data.walletId,
            ...normalized,
        });
    }

    async updatePaymentMethod(data: UpdatePaymentMethodRequest, workspaceId: number): Promise<PaymentMethod> {
        const name = data.name.trim();
        const current = await this.paymentMethodRepository.getById(data.id, workspaceId);
        if (!current) {
            throw new AppError(404, "Método de pagamento não encontrado");
        }
        const normalized = this.normalizeKind(
            data.kind ?? current.kind,
            data.closingDay !== undefined ? data.closingDay : current.closingDay,
            data.dueDay !== undefined ? data.dueDay : current.dueDay,
        );
        await this.assertUniqueName(name, workspaceId, data.id);
        const updated = await this.paymentMethodRepository.updatePaymentMethod({ ...data, name, ...normalized }, workspaceId);
        if (!updated) {
            throw new AppError(404, "Método de pagamento não encontrado");
        }
        return updated;
    }

    async deletePaymentMethod(id: number, workspaceId: number): Promise<PaymentMethod> {
        const deleted = await this.paymentMethodRepository.deletePaymentMethod(id, workspaceId);
        if (!deleted) {
            throw new AppError(404, "Método de pagamento não encontrado");
        }
        return deleted;
    }

    async restorePaymentMethod(id: number, workspaceId: number): Promise<PaymentMethod> {
        const deleted = await this.paymentMethodRepository.getDeletedById(id, workspaceId);
        if (!deleted) {
            throw new AppError(404, "Método de pagamento não encontrado");
        }
        await this.assertUniqueName(deleted.name, workspaceId, id);
        const restored = await this.paymentMethodRepository.restorePaymentMethod(id, workspaceId);
        if (!restored) {
            throw new AppError(404, "Método de pagamento não encontrado");
        }
        return restored;
    }

    async requireActive(id: number, workspaceId: number): Promise<PaymentMethod> {
        const method = await this.paymentMethodRepository.getById(id, workspaceId);
        if (!method) {
            throw new AppError(400, "Método de pagamento não encontrado");
        }
        return method;
    }

    private normalizeKind(
        kind: "immediate" | "invoice" | "investment" | undefined,
        closingDay: number | null | undefined,
        dueDay: number | null | undefined,
    ): { kind: "immediate" | "invoice" | "investment"; closingDay: number | null; dueDay: number | null } {
        if (kind === "invoice") {
            if (closingDay == null || dueDay == null) {
                throw new AppError(400, "Informe o dia de fechamento e o dia de vencimento");
            }
            return { kind: "invoice", closingDay, dueDay };
        }
        if (kind === "investment") {
            return { kind: "investment", closingDay: null, dueDay: null };
        }
        return { kind: "immediate", closingDay: null, dueDay: null };
    }

    private async assertWallet(walletId: number | null | undefined, workspaceId: number): Promise<void> {
        if (walletId == null) {
            throw new AppError(400, "Selecione uma carteira");
        }
        const wallets = await this.walletRepository.getWallets(workspaceId);
        if (!wallets.some((wallet) => wallet.id === walletId)) {
            throw new AppError(400, "Carteira não encontrada");
        }
    }

    private async assertUniqueName(name: string, workspaceId: number, ignoreId?: number): Promise<void> {
        const existing = await this.paymentMethodRepository.findActiveByName(name, workspaceId);
        if (existing && existing.id !== ignoreId) {
            throw new AppError(409, "Já existe um método de pagamento com esse nome");
        }
    }
}
