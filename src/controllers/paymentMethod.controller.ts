import { Request, Response } from "express";
import { PaymentMethodService } from "../services/paymentMethod.service";
import { createPaymentMethodSchema, updatePaymentMethodSchema } from "../types/PaymentMethod";
import { idParamSchema, memberIdQuerySchema } from "../types/Params";

export class PaymentMethodController {
    constructor(private paymentMethodService: PaymentMethodService) {}

    getPaymentMethods = async (req: Request, res: Response): Promise<Response> => {
        const query = memberIdQuerySchema.safeParse(req.query);
        if (!query.success) {
            return res.status(400).json({ errors: query.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const result = await this.paymentMethodService.getPaymentMethods(workspaceId, query.data.memberId);
        return res.status(200).json(result);
    }

    createPaymentMethod = async (req: Request, res: Response): Promise<Response> => {
        const workspaceId = req.workspaceId!;
        const parsed = createPaymentMethodSchema.safeParse({ ...req.body, workspaceId });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const created = await this.paymentMethodService.createPaymentMethod(parsed.data);
        return res.status(201).json(created);
    }

    updatePaymentMethod = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const parsed = updatePaymentMethodSchema.safeParse({ id: parsedParams.data.id, ...req.body });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const updated = await this.paymentMethodService.updatePaymentMethod(parsed.data, workspaceId);
        return res.status(200).json(updated);
    }

    deletePaymentMethod = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const deleted = await this.paymentMethodService.deletePaymentMethod(parsedParams.data.id, workspaceId);
        return res.status(200).json(deleted);
    }

    restorePaymentMethod = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const restored = await this.paymentMethodService.restorePaymentMethod(parsedParams.data.id, req.workspaceId!);
        return res.status(200).json(restored);
    }
}
