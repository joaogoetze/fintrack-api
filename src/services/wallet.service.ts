import { DeleteImpactRepository } from "../repository/deleteImpact.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { WalletDeleteImpact } from "../types/DeleteImpact";
import { CreateWalletRequest, UpdateWalletRequest, Wallet, WalletsResponse } from "../types/Wallet";
import { AppError } from "../utils/errors";
import { assertMemberInWorkspace } from "../utils/member";
import { PaymentMethodService } from "./paymentMethod.service";

function methodName(walletName: string, suffix: string): string {
    const label = ` ${suffix}`;
    if (walletName.length + label.length <= 80) return `${walletName}${label}`;
    return `${walletName.slice(0, 80 - label.length)}${label}`;
}

export class WalletService {
    constructor(
        private walletRepository: WalletRepository,
        private deleteImpactRepository: DeleteImpactRepository,
        private paymentMethodService: PaymentMethodService,
    ) {}

    async getWallets(workspaceId: number, memberId?: number): Promise<WalletsResponse> {
        const wallets = await this.walletRepository.getWallets(workspaceId, memberId);
        const total = wallets.reduce((sum: number, row) => sum + Number(row.balance), 0);
        return { wallets, total };
    }

    async createWallet(data: CreateWalletRequest): Promise<Wallet> {
        const memberId = await assertMemberInWorkspace(data.memberId, data.workspaceId);
        const wallet = await this.walletRepository.createWallet({ ...data, memberId });
        for (const method of data.methods ?? []) {
            await this.paymentMethodService.createPaymentMethod({
                name: methodName(wallet.name, method.kind === "invoice" ? "Fatura" : "Débito"),
                walletId: wallet.id,
                workspaceId: data.workspaceId,
                kind: method.kind,
                closingDay: method.closingDay,
                dueDay: method.dueDay,
            });
        }
        return wallet;
    }

    async updateWallet(data: UpdateWalletRequest, workspaceId: number): Promise<Wallet> {
        const memberId = await assertMemberInWorkspace(data.memberId, workspaceId);
        return await this.walletRepository.updateWallet({ ...data, memberId });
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
        return restored;
    }
}