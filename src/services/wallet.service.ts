import { WalletRepository } from "../repository/wallet.repository";
import { CreateWalletRequest, UpdateWalletRequest, Wallet, WalletsResponse } from "../types/Wallet";
import { assertMemberInWorkspace } from "../utils/member";

export class WalletService {
    constructor(private walletRepository: WalletRepository) {}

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

    async deleteWallet(id: number): Promise<Wallet> {
        return await this.walletRepository.deleteWallet(id);
    }
}