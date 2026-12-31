import { Request, Response } from "express";
import { TransferService } from "../services/transfer.service";
import { createTransferSchema } from "../types/Transfer";
import { idParamSchema } from "../types/Params";

export class TransferController {
    constructor(private transferService: TransferService) {}

    createTransfer = async (req: Request, res: Response): Promise<Response> => {
        const workspaceId = req.workspaceId!;
        const parsed = createTransferSchema.safeParse({ ...req.body, workspaceId });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const createdTransfer = await this.transferService.createTransfer(parsed.data);
        return res.status(201).json(createdTransfer);
    };

    reverseTransfer = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        await this.transferService.reverseTransfer(parsedParams.data.id, req.workspaceId!);
        return res.status(200).json({ success: true });
    };
}

