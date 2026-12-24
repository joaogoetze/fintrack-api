import { PaymentMethodRepository } from "../repository/paymentMethod.repository";
import { WalletRepository } from "../repository/wallet.repository";
import {
    CreatePaymentMethodRequest,
    PaymentMethod,
    PaymentMethodsResponse,
    UpdatePaymentMethodRequest,
} from "../types/PaymentMethod";
import { AppError } from "../utils/errors";
import { derivedPaymentMethodName } from "../utils/paymentMethod";

export class PaymentMethodService {
    constructor(
        private paymentMethodRepository: PaymentMethodRepository,
        private walletRepository: WalletRepository,
    ) {}

    async getPaymentMethods(workspaceId: number, memberId?: number): Promise<PaymentMethodsResponse> {
        await this.ensureInvestment(workspaceId);
        const paymentMethods = await this.paymentMethodRepository.getPaymentMethods(workspaceId, memberId);
        let sawInvestment = false;
        const listed = paymentMethods.filter((method) => {
            if (method.kind !== "investment") return true;
            if (sawInvestment) return false;
            sawInvestment = true;
            return true;
        });
        return { paymentMethods: listed, total: listed.length };
    }

    async createPaymentMethod(data: CreatePaymentMethodRequest): Promise<PaymentMethod> {
        const normalized = this.normalizeKind(data.kind, data.closingDay, data.dueDay);
        if (normalized.kind === "investment") {
            throw new AppError(400, "Investimento já existe no espaço e não se cadastra");
        }
        if (data.walletId == null) {
            throw new AppError(400, "Selecione uma carteira");
        }
        const wallet = await this.assertWallet(data.walletId, data.workspaceId);
        await this.assertUniqueKindForWallet(normalized.kind, data.walletId, data.workspaceId);
        return this.paymentMethodRepository.createPaymentMethod({
            ...data,
            name: derivedPaymentMethodName(normalized.kind, wallet.name),
            walletId: data.walletId,
            ...normalized,
        });
    }

    async updatePaymentMethod(data: UpdatePaymentMethodRequest, workspaceId: number): Promise<PaymentMethod> {
        const current = await this.paymentMethodRepository.getById(data.id, workspaceId);
        if (!current) {
            throw new AppError(404, "Método de pagamento não encontrado");
        }
        if (current.kind === "investment") {
            throw new AppError(400, "Investimento não se edita");
        }
        const normalized = this.normalizeKind(
            current.kind,
            data.closingDay !== undefined ? data.closingDay : current.closingDay,
            data.dueDay !== undefined ? data.dueDay : current.dueDay,
        );
        const updated = await this.paymentMethodRepository.updatePaymentMethod({
            id: data.id,
            name: current.name,
            kind: current.kind,
            closingDay: normalized.closingDay,
            dueDay: normalized.dueDay,
        }, workspaceId);
        if (!updated) {
            throw new AppError(404, "Método de pagamento não encontrado");
        }
        return updated;
    }

    async deletePaymentMethod(id: number, workspaceId: number): Promise<PaymentMethod> {
        const current = await this.paymentMethodRepository.getById(id, workspaceId);
        if (!current) {
            throw new AppError(404, "Método de pagamento não encontrado");
        }
        if (current.kind === "investment") {
            throw new AppError(400, "Investimento não se exclui");
        }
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
        if (deleted.kind === "investment") {
            throw new AppError(400, "Investimento não se exclui");
        }
        if (deleted.walletId != null) {
            await this.assertUniqueKindForWallet(deleted.kind, deleted.walletId, workspaceId, id);
        }
        const restored = await this.paymentMethodRepository.restorePaymentMethod(id, workspaceId);
        if (!restored) {
            throw new AppError(404, "Método de pagamento não encontrado");
        }
        return restored;
    }

    async listWalletMethods(walletId: number, workspaceId: number): Promise<PaymentMethod[]> {
        return this.paymentMethodRepository.listActiveByWallet(walletId, workspaceId);
    }

    async syncWalletMethods(
        walletId: number,
        workspaceId: number,
        walletName: string,
        methods: { kind: "immediate" | "invoice"; closingDay?: number | null; dueDay?: number | null }[],
    ): Promise<PaymentMethod[]> {
        const desiredImmediate = methods.some((method) => method.kind === "immediate");
        const desiredInvoice = methods.find((method) => method.kind === "invoice");
        const current = await this.paymentMethodRepository.listActiveByWallet(walletId, workspaceId);
        const currentImmediate = current.find((method) => method.kind === "immediate");
        const currentInvoice = current.find((method) => method.kind === "invoice");

        if (desiredImmediate) {
            await this.ensureWalletKind(walletId, workspaceId, walletName, "immediate");
        } else if (currentImmediate) {
            await this.deletePaymentMethod(currentImmediate.id, workspaceId);
        }

        if (desiredInvoice) {
            await this.ensureWalletKind(
                walletId,
                workspaceId,
                walletName,
                "invoice",
                desiredInvoice.closingDay,
                desiredInvoice.dueDay,
            );
        } else if (currentInvoice) {
            await this.deletePaymentMethod(currentInvoice.id, workspaceId);
        }

        return this.paymentMethodRepository.listActiveByWallet(walletId, workspaceId);
    }

    async requireActive(id: number, workspaceId: number): Promise<PaymentMethod> {
        const method = await this.paymentMethodRepository.getById(id, workspaceId);
        if (!method) {
            throw new AppError(400, "Método de pagamento não encontrado");
        }
        return method;
    }

    private async ensureWalletKind(
        walletId: number,
        workspaceId: number,
        walletName: string,
        kind: "immediate" | "invoice",
        closingDay?: number | null,
        dueDay?: number | null,
    ): Promise<PaymentMethod> {
        const normalized = this.normalizeKind(kind, closingDay, dueDay);
        const name = derivedPaymentMethodName(kind, walletName);
        const active = await this.paymentMethodRepository.findActiveByWalletKind(walletId, kind, workspaceId);
        if (active) {
            const updated = await this.paymentMethodRepository.updatePaymentMethod({
                id: active.id,
                name,
                kind,
                closingDay: normalized.closingDay,
                dueDay: normalized.dueDay,
            }, workspaceId);
            return updated ?? active;
        }
        const deleted = await this.paymentMethodRepository.findDeletedByWalletKind(walletId, kind, workspaceId);
        if (deleted) {
            const restored = await this.paymentMethodRepository.restorePaymentMethod(deleted.id, workspaceId);
            if (restored) {
                const updated = await this.paymentMethodRepository.updatePaymentMethod({
                    id: restored.id,
                    name,
                    kind,
                    closingDay: normalized.closingDay,
                    dueDay: normalized.dueDay,
                }, workspaceId);
                return updated ?? restored;
            }
        }
        return this.paymentMethodRepository.createPaymentMethod({
            name,
            walletId,
            workspaceId,
            kind,
            closingDay: normalized.closingDay,
            dueDay: normalized.dueDay,
        });
    }

    private async ensureInvestment(workspaceId: number): Promise<PaymentMethod> {
        const active = await this.paymentMethodRepository.findActiveInvestment(workspaceId);
        if (active) return active;
        const deleted = await this.paymentMethodRepository.findDeletedInvestment(workspaceId);
        if (deleted) {
            const restored = await this.paymentMethodRepository.restorePaymentMethod(deleted.id, workspaceId);
            if (restored) return restored;
        }
        return this.paymentMethodRepository.createPaymentMethod({
            name: derivedPaymentMethodName("investment"),
            walletId: null,
            workspaceId,
            kind: "investment",
            closingDay: null,
            dueDay: null,
        });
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

    private async assertWallet(walletId: number, workspaceId: number) {
        const wallets = await this.walletRepository.getWallets(workspaceId);
        const wallet = wallets.find((row) => row.id === walletId);
        if (!wallet) {
            throw new AppError(400, "Carteira não encontrada");
        }
        return wallet;
    }

    private async assertUniqueKindForWallet(
        kind: "immediate" | "invoice",
        walletId: number,
        workspaceId: number,
        ignoreId?: number,
    ): Promise<void> {
        const existing = await this.paymentMethodRepository.findActiveByWalletKind(walletId, kind, workspaceId);
        if (existing && existing.id !== ignoreId) {
            const label = kind === "invoice" ? "Fatura" : "Imediato";
            throw new AppError(409, `Já existe ${label} nesta carteira`);
        }
    }
}
