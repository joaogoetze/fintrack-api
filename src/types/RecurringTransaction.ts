import { z } from "zod";

const nameLimit = z.string().trim().min(1, "Nome é obrigatório").max(80, "Nome deve ter no máximo 80 caracteres");

const recurringTransactionSchema = z.object({
    id: z.number(),
    workspaceId: z.coerce.number(),
    type: z.enum(["income", "expense"]),
    name: z.string().min(1, "Nome é obrigatório"),
    amount: z.coerce.number(),
    startDate: z.string().date(),
    dueDate: z.string().date().nullable(),
    categoryId: z.number().nullable().optional(),
    categoryName: z.string().nullable().optional(),
    categoryDeleted: z.boolean().optional(),
    paymentMethodId: z.number().nullable().optional(),
    paymentMethodName: z.string().nullable().optional(),
    paymentMethodKind: z.enum(["immediate", "invoice", "investment"]).nullable().optional(),
    paymentMethodWalletName: z.string().nullable().optional(),
    walletId: z.number().nullable().optional(),
    walletName: z.string().nullable().optional(),
    walletDeleted: z.boolean().optional(),
    memberId: z.number().nullable(),
    deletedAt: z.coerce.date().nullable().optional(),
});

export const recurringTransactionItemSchema = z.object({
    id: z.number(),
    workspaceId: z.coerce.number(),
    type: z.enum(["income", "expense"]),
    name: z.string(),
    amount: z.coerce.number(),
    startDate: z.string().nullable(),
    dueDate: z.string().nullable(),
    categoryId: z.number().nullable().optional(),
    categoryName: z.string().nullable().optional(),
    categoryDeleted: z.boolean().optional(),
    paymentMethodId: z.number().nullable().optional(),
    paymentMethodName: z.string().nullable().optional(),
    paymentMethodKind: z.enum(["immediate", "invoice", "investment"]).nullable().optional(),
    paymentMethodWalletName: z.string().nullable().optional(),
    walletId: z.number().nullable().optional(),
    walletName: z.string().nullable().optional(),
    walletDeleted: z.boolean().optional(),
    memberId: z.number().nullable(),
});

export const getRecurringTransactionsQuerySchema = z.object({
    type: z.enum(["income", "expense"]).optional(),
    memberId: z.coerce.number().int().positive().optional(),
});

export const createRecurringTransactionSchema = recurringTransactionSchema
    .omit({ id: true, categoryName: true, categoryDeleted: true, paymentMethodName: true, paymentMethodKind: true, paymentMethodWalletName: true, walletName: true, walletDeleted: true, deletedAt: true })
    .partial({ dueDate: true, categoryId: true, paymentMethodId: true, walletId: true })
    .extend({ name: nameLimit });

export const updateRecurringTransactionSchema = recurringTransactionSchema
    .omit({ type: true, categoryName: true, categoryDeleted: true, paymentMethodName: true, paymentMethodKind: true, paymentMethodWalletName: true, walletName: true, walletDeleted: true, deletedAt: true })
    .partial({ workspaceId: true, categoryId: true, paymentMethodId: true, walletId: true, dueDate: true, startDate: true })
    .extend({ name: nameLimit });

export type RecurringTransaction = z.infer<typeof recurringTransactionSchema>;
export type RecurringTransactionItem = z.infer<typeof recurringTransactionItemSchema>;
export type CreateRecurringTransactionInput = z.infer<typeof createRecurringTransactionSchema>;
export type UpdateRecurringTransactionInput = z.infer<typeof updateRecurringTransactionSchema>;

export type RecurringTransactionsResponse = {
    recurringTransactions: RecurringTransactionItem[];
    total: number;
    totalIncomes: number;
    totalExpenses: number;
    netAmount: number;
};
