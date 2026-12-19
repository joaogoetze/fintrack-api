import { Request, Response } from "express";
import { ExpenseService } from "../services/expense.service";
import { idParamSchema, memberIdQuerySchema, monthParamSchema } from "../types/Params";
import { createExpenseSchema, updateExpenseSchema, updateExpensePaidStatusSchema } from "../types/Expense";

export class ExpenseController {
    constructor(private expensesService: ExpenseService) { }

    getExpenses = async (req: Request, res: Response): Promise<Response> => {
        const parsed = monthParamSchema.safeParse(req.params);
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const query = memberIdQuerySchema.safeParse(req.query);
        if (!query.success) {
            return res.status(400).json({ errors: query.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const expenses = await this.expensesService.getExpenses(parsed.data.month, workspaceId, query.data.memberId);
        return res.status(200).json(expenses);
    }

    createExpense = async (req: Request, res: Response): Promise<Response> => {
        const workspaceId = req.workspaceId!;
        const parsed = createExpenseSchema.safeParse({ ...req.body, workspaceId });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const data = parsed.data;
        const createdExpense = await this.expensesService.createExpense(data);
        return res.status(201).json(createdExpense);
    }

    updateExpense = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const parsed = updateExpenseSchema.safeParse({ id: parsedParams.data.id, ...req.body, workspaceId });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const scope = req.query.scope === "later" || req.query.scope === "all"
            ? req.query.scope
            : undefined;
        const updatedExpense = await this.expensesService.updateExpense(parsed.data, workspaceId, scope);
        return res.status(200).json(updatedExpense);
    }

    deleteExpense = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const scope = req.query.scope === "later" ? "later" : undefined;
        const deleted = await this.expensesService.deleteExpense(parsedParams.data.id, workspaceId, scope);
        return res.status(200).json(deleted);
    }

    restoreExpense = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const scope = req.query.scope === "later" ? "later" : undefined;
        const restored = await this.expensesService.restoreExpense(parsedParams.data.id, workspaceId, scope);
        return res.status(200).json(restored);
    }

    getInvoiceCycle = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const cycle = await this.expensesService.getInvoiceCycle(parsedParams.data.id, workspaceId);
        return res.status(200).json(cycle);
    }

    updatePaidStatus = async (req: Request, res: Response): Promise<Response> => {
        const parsedParams = idParamSchema.safeParse(req.params);
        if (!parsedParams.success) {
            return res.status(400).json({ errors: parsedParams.error.flatten() });
        }
        const workspaceId = req.workspaceId!;
        const parsed = updateExpensePaidStatusSchema.safeParse({ id: parsedParams.data.id, ...req.body });
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }
        const updatedExpense = await this.expensesService.updatePaidStatus(parsed.data, workspaceId);
        return res.status(200).json(updatedExpense);
    }
}