import { Request, Response } from "express";
import { IncomeService } from "../services/income.service";
import { idParamSchema, memberIdQuerySchema, monthParamSchema } from "../types/Params";
import { createIncomeSchema, updateIncomeSchema, updateIncomePaidStatusSchema } from "../types/Income";

export class IncomeController {
    constructor(private incomeService: IncomeService) { }

    getIncomes = async (req: Request, res: Response): Promise<Response> => {
        const parsed = monthParamSchema.safeParse(req.params);
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const query = memberIdQuerySchema.safeParse(req.query);
        if (!query.success) {
            return res.status(400).json({ errors: query.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const incomes = await this.incomeService.getIncomes(parsed.data.month, workspaceId, query.data.memberId);
        return res.status(200).json(incomes);
    }

    createIncome = async (req: Request, res: Response): Promise<Response> => {
        const workspaceId = req.workspaceId!;
        const parsed = createIncomeSchema.safeParse({ ...req.body, workspaceId });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const createdIncome = await this.incomeService.createIncome(parsed.data);
        return res.status(201).json(createdIncome);
    }

    updatePaidStatus = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const parsed = updateIncomePaidStatusSchema.safeParse({ id: parsedParams.data.id, ...req.body });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const updatedIncome = await this.incomeService.updatePaidStatus(parsed.data, workspaceId);
        return res.status(200).json(updatedIncome);
    }

    deleteIncome = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const deleted = await this.incomeService.deleteIncome(parsedParams.data.id, workspaceId);
        return res.status(200).json(deleted);
    }

    restoreIncome = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const restored = await this.incomeService.restoreIncome(parsedParams.data.id, req.workspaceId!);
        return res.status(200).json(restored);
    }

    updateIncome = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const parsed = updateIncomeSchema.safeParse({ id: parsedParams.data.id, ...req.body, workspaceId });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const updatedIncome = await this.incomeService.updateIncome(parsed.data, workspaceId);
        return res.status(200).json(updatedIncome);
    }
}