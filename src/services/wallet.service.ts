import { DeleteImpactRepository } from "../repository/deleteImpact.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { WalletDeleteImpact } from "../types/DeleteImpact";
import { CreateWalletRequest, UpdateWalletRequest, Wallet, WalletsResponse } from "../types/Wallet";
import { AppError } from "../utils/errors";
import { assertMemberInWorkspace } from "../utils/member";

export class WalletService {
    constructor(
        private walletRepository: WalletRepository,
        private deleteImpactRepository: DeleteImpactRepository,
    ) {}

    async getWallets(workspaceId: number): Promise<WalletsResponse> {
        const wallets = await this.walletRepository.getWallets(workspaceId);
        const total = wallets.reduce((sum: number, row) => sum + Number(row.balance), 0);
        return { wallets, total };
    }

    async createWallet(data: CreateWalletRequest): Promise<Wallet> {
        const memberId = await assertMemberInWorkspace(data.memberId, data.workspaceId);
        return await this.walletRepository.createWallet({ ...data, memberId });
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