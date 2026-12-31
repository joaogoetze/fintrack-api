import { z } from "zod";

const nameLimit = z.string().trim().min(1, "Nome é obrigatório").max(80, "Nome deve ter no máximo 80 caracteres");

const incomeSchema = z.object({
    id: z.number(),
    name: z.string(),
    amount: z.coerce.number(),
    date: z.string().date().nullable(),
    walletId: z.number().nullable(),
    paymentMethodId: z.number().nullable().optional(),
    recurringTransactionId: z.number().nullable(),
    dueDate: z.string().date().nullable(),
    paid: z.boolean(),
    projected: z.boolean().optional(),
    workspaceId: z.coerce.number(),
    memberId: z.number().nullable(),
    monthStart: z.string().date().nullable().optional(),
    createdAt: z.coerce.date().nullable().optional(),
    deletedAt: z.coerce.date().nullable(),
});

const incomeItemSchema = incomeSchema
    .extend({
        walletName: z.string().nullable().optional(),
        walletDeleted: z.boolean().optional(),
        paymentMethodName: z.string().nullable().optional(),
    });

const incomesResponseSchema = z.object({
    incomes: z.array(incomeItemSchema),
    total: z.number(),
    totalPaid: z.number().default(0),
    totalUnpaid: z.number().default(0),
});

export const createIncomeSchema = incomeSchema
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
        paymentMethodId: true,
        projected: true,
        monthStart: true,
    })
    .extend({
        name: nameLimit,
        paid: z.boolean().optional(),
        month: z.string().regex(/^\d{4}-\d{2}$/, "Mês inválido, use yyyy-MM").optional(),
    });

export const updateIncomeSchema = incomeSchema
    .omit({ deletedAt: true, createdAt: true })
    .partial({
        name: true,
        amount: true,
        date: true,
        dueDate: true,
        walletId: true,
        paymentMethodId: true,
        recurringTransactionId: true,
        workspaceId: true,
        paid: true,
        projected: true,
        monthStart: true,
    })
    .extend({
        id: z.number(),
        name: nameLimit.optional(),
        month: z.string().regex(/^\d{4}-\d{2}$/, "Mês inválido, use yyyy-MM").optional(),
    });


export const updateIncomePaidStatusSchema = incomeSchema
    .pick({
        id: true,
        paid: true,
        amount: true,
    })
    .extend({
        walletId: z.number().nullable().optional(),
    })
    .extend({
        date: z.string().date().nullable().optional(),
    });

export type Income = z.infer<typeof incomeSchema>;
export type IncomeItem = z.infer<typeof incomeItemSchema>;
export type IncomesResponse = z.infer<typeof incomesResponseSchema>;
export type CreateIncomeRequest = z.infer<typeof createIncomeSchema>;
export type UpdateIncomeRequest = z.infer<typeof updateIncomeSchema>;
export type UpdateIncomePaidStatusRequest = z.infer<typeof updateIncomePaidStatusSchema>;