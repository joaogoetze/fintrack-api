import { DeleteImpactRepository } from "../repository/deleteImpact.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { WalletDeleteImpact } from "../types/DeleteImpact";
import { PaymentMethod } from "../types/PaymentMethod";
import { CreateWalletRequest, UpdateWalletRequest, Wallet, WalletsResponse } from "../types/Wallet";
import { AppError } from "../utils/errors";
import { assertMemberInWorkspace } from "../utils/member";
import { PaymentMethodService } from "./paymentMethod.service";

export class WalletService {
    constructor(
        private walletRepository: WalletRepository,
        private deleteImpactRepository: DeleteImpactRepository,
        private paymentMethodService: PaymentMethodService,
    ) {}

    async getWallets(workspaceId: number, memberId?: number): Promise<WalletsResponse> {
        const wallets = await this.walletRepository.getWallets(workspaceId, memberId);
        const total = wallets.reduce((sum: number, row) => sum + Number(row.balance), 0);
        return { wallets: await this.attachMethods(wallets, workspaceId), total };
    }

    async createWallet(data: CreateWalletRequest): Promise<Wallet> {
        const memberId = await assertMemberInWorkspace(data.memberId, data.workspaceId);
        const wallet = await this.walletRepository.createWallet({ ...data, memberId });
        await this.paymentMethodService.syncWalletMethods(
            wallet.id,
            data.workspaceId,
            wallet.name,
            data.methods ?? [],
        );
        return this.withMethods(wallet, data.workspaceId);
    }

    async updateWallet(data: UpdateWalletRequest, workspaceId: number): Promise<Wallet> {
        const memberId = await assertMemberInWorkspace(data.memberId, workspaceId);
        const wallet = await this.walletRepository.updateWallet({ ...data, memberId });
        const current = await this.paymentMethodService.listWalletMethods(wallet.id, workspaceId);
        const desired = data.methods ?? current.map((method) => ({
            kind: method.kind as "immediate" | "invoice",
            closingDay: method.closingDay,
            dueDay: method.dueDay,
        }));
        await this.paymentMethodService.syncWalletMethods(wallet.id, workspaceId, wallet.name, desired);
        return this.withMethods(wallet, workspaceId);
    }

    async getDeleteImpact(id: number, workspaceId: number): Promise<WalletDeleteImpact> {
        const wallet = await this.walletRepository.getById(id, workspaceId);
        if (!wallet) {
            throw new AppError(404, "Carteira não encontrada");
        }
        return this.deleteImpactRepository.getWalletImpact(id, workspaceId);
    }

    async deleteWallet(id: number): Promise<Wallet> {
        const deleted = await this.walletRepository.deleteWallet(id);
        if (!deleted) {
            throw new AppError(404, "Carteira não encontrada");
        }
        return deleted;
    }

    async restoreWallet(id: number, workspaceId: number): Promise<Wallet> {
        const restored = await this.walletRepository.restoreWallet(id, workspaceId);
        if (!restored) {
            throw new AppError(404, "Carteira não encontrada");
        }
        return this.withMethods(restored, workspaceId);
    }

    private async withMethods(wallet: Wallet, workspaceId: number): Promise<Wallet> {
        const methods = await this.paymentMethodService.listWalletMethods(wallet.id, workspaceId);
        return { ...wallet, methods: this.toWalletMethods(methods) };
    }

    private async attachMethods(wallets: Wallet[], workspaceId: number): Promise<Wallet[]> {
        if (wallets.length === 0) return wallets;
        const { paymentMethods } = await this.paymentMethodService.getPaymentMethods(workspaceId);
        const byWallet = new Map<number, NonNullable<Wallet["methods"]>>();
        for (const method of paymentMethods) {
            if (method.walletId == null || (method.kind !== "immediate" && method.kind !== "invoice")) continue;
            const list = byWallet.get(method.walletId) ?? [];
            list.push({
                id: method.id,
                kind: method.kind,
                closingDay: method.closingDay,
                dueDay: method.dueDay,
            });
            byWallet.set(method.walletId, list);
        }
        return wallets.map((wallet) => ({
            ...wallet,
            methods: byWallet.get(wallet.id) ?? [],
        }));
    }

    private toWalletMethods(methods: PaymentMethod[]): NonNullable<Wallet["methods"]> {
        return methods
            .filter((method): method is PaymentMethod & { kind: "immediate" | "invoice" } => (
                method.kind === "immediate" || method.kind === "invoice"
            ))
            .map((method) => ({
                id: method.id,
                kind: method.kind,
                closingDay: method.closingDay,
                dueDay: method.dueDay,
            }));
    }
}