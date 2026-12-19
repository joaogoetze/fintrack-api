import { Request, Response } from "express";
import { WalletService } from "../services/wallet.service";
import { createWalletSchema, updateWalletSchema } from "../types/Wallet";
import { idParamSchema, memberIdQuerySchema } from "../types/Params";

export class WalletController {
    constructor(private walletService: WalletService) {}

    getWallets = async (req: Request, res: Response): Promise<Response> => {
        const query = memberIdQuerySchema.safeParse(req.query);
        if (!query.success) {
            return res.status(400).json({ errors: query.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const wallets = await this.walletService.getWallets(workspaceId, query.data.memberId);
        return res.status(200).json(wallets);
    }

    createWallet = async (req: Request, res: Response): Promise<Response> => {
        const workspaceId = req.workspaceId!;
        const parsed = createWalletSchema.safeParse({ ...req.body, workspaceId });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const createdWallet = await this.walletService.createWallet(parsed.data);
        return res.status(201).json(createdWallet);
    }

    updateWallet = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const parsed = updateWalletSchema.safeParse({ id: parsedParams.data.id, ...req.body, workspaceId });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const updated = await this.walletService.updateWallet(parsed.data, workspaceId);
        return res.status(200).json(updated);
    }

    getDeleteImpact = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const impact = await this.walletService.getDeleteImpact(parsedParams.data.id, req.workspaceId!);
        return res.status(200).json(impact);
    }

    deleteWallet = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const deleted = await this.walletService.deleteWallet(parsedParams.data.id);
        return res.status(200).json(deleted);
    }

    restoreWallet = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const restored = await this.walletService.restoreWallet(parsedParams.data.id, req.workspaceId!);
        return res.status(200).json(restored);
    }
}