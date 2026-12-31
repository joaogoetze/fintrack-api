import { z } from "zod";

const nameLimit = z.string().trim().min(1, "Nome é obrigatório").max(80, "Nome deve ter no máximo 80 caracteres");

const expenseSchema = z.object({
    id: z.number(),
    name: z.string(),
    amount: z.coerce.number(),
    date: z.string().date().nullable(),
    walletId: z.number().nullable(),
    recurringTransactionId: z.number().nullable(),
    dueDate: z.string().date().nullable(),
    paid: z.boolean(),
    workspaceId: z.coerce.number(),
    categoryId: z.number().nullable().optional(),
    paymentMethodId: z.number().nullable().optional(),
    purchasedAt: z.string().date().nullable().optional(),
    installmentGroupId: z.number().nullable().optional(),
    installmentIndex: z.number().nullable().optional(),
    installmentCount: z.number().int().min(1).max(48).nullable().optional(),
    destinationWalletId: z.number().nullable().optional(),
    memberId: z.number().nullable(),
    monthStart: z.string().date().nullable().optional(),
    createdAt: z.coerce.date().nullable().optional(),
    deletedAt: z.coerce.date().nullable(),
});

const expenseItemSchema = expenseSchema
    .extend({ 
        walletName: z.string().nullable().optional(),
        categoryName: z.string().nullable().optional(),
        walletDeleted: z.boolean().optional(),
        categoryDeleted: z.boolean().optional(),
        paymentMethodName: z.string().nullable().optional(),
        paymentMethodKind: z.enum(["immediate", "invoice", "investment"]).nullable().optional(),
        paymentMethodWalletId: z.number().nullable().optional(),
        paymentMethodWalletName: z.string().nullable().optional(),
        destinationWalletId: z.number().nullable().optional(),
        destinationWalletName: z.string().nullable().optional(),
        destinationWalletDeleted: z.boolean().optional(),
    });

const expensesResponseSchema = z.object({
    expenses: z.array(expenseItemSchema),
    total: z.number(),
    totalPaid: z.number().default(0),
    totalUnpaid: z.number().default(0),
});

export const createExpenseSchema = expenseSchema
    .omit({ 
        id: true, 
        deletedAt: true,
        createdAt: true,
    })
    .partial({
        date: true,
        recurringTransactionId: true,
        dueDate: true,
        walletId: true,
        categoryId: true,
        paymentMethodId: true,
        purchasedAt: true,
        installmentCount: true,
        destinationWalletId: true,
        monthStart: true,
    })
    .extend({
        name: nameLimit,
        paid: z.boolean().optional(),
        month: z.string().regex(/^\d{4}-\d{2}$/, "Mês inválido, use yyyy-MM").optional(),
    });

export const updateExpenseSchema = expenseSchema
    .omit({ deletedAt: true, createdAt: true })
    .partial({
        name: true,
        amount: true,
        date: true,
        dueDate: true,
        walletId: true,
        categoryId: true,
        paymentMethodId: true,
        recurringTransactionId: true,
        workspaceId: true,
        paid: true,
        destinationWalletId: true,
        monthStart: true,
    })
    .extend({
        id: z.number(),
        name: nameLimit.optional(),
        month: z.string().regex(/^\d{4}-\d{2}$/, "Mês inválido, use yyyy-MM").optional(),
    });


export const updateExpensePaidStatusSchema = expenseSchema
    .pick({
        id: true,
        paid: true,
        amount: true,
    })
    .extend({
        paymentMethodId: z.number().nullable().optional(),
    })
    .extend({
        date: z.string().date().nullable().optional(),
        settleInvoice: z.boolean().optional(),
        sourceWalletId: z.number().optional(),
        destinationWalletId: z.number().optional(),
        categoryId: z.number().nullable().optional(),
    });

export type Expense = z.infer<typeof expenseSchema>;
export type ExpenseItem = z.infer<typeof expenseItemSchema>;
export type ExpensesResponse = z.infer<typeof expensesResponseSchema>;
export type CreateExpenseRequest = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseRequest = z.infer<typeof updateExpenseSchema>;
export type UpdateExpensePaidStatusRequest = z.infer<typeof updateExpensePaidStatusSchema>;