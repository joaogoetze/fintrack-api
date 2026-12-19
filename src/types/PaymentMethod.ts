import { z } from "zod";

const nameLimit = z.string().trim().min(1, "Nome é obrigatório").max(80, "Nome deve ter no máximo 80 caracteres");

const paymentMethodSchema = z.object({
    id: z.number(),
    name: z.string().min(1, "Nome é obrigatório"),
    walletId: z.number().nullable(),
    walletName: z.string().optional(),
    walletMemberId: z.number().nullable().optional(),
    kind: z.enum(["immediate", "invoice", "investment"]).default("immediate"),
    closingDay: z.number().int().min(1).max(31).nullable().optional(),
    dueDay: z.number().int().min(1).max(31).nullable().optional(),
    workspaceId: z.coerce.number(),
    deletedAt: z.coerce.date().nullable().optional(),
    createdAt: z.coerce.date().optional(),
});

const paymentMethodsResponseSchema = z.object({
    paymentMethods: z.array(paymentMethodSchema),
    total: z.number(),
});

export const createPaymentMethodSchema = paymentMethodSchema
    .pick({
        name: true,
        walletId: true,
        workspaceId: true,
        kind: true,
        closingDay: true,
        dueDay: true,
    })
    .partial({ walletId: true, kind: true, closingDay: true, dueDay: true })
    .extend({ name: nameLimit })
    .superRefine((value, ctx) => {
        if (value.kind === "invoice" && (value.closingDay == null || value.dueDay == null)) {
            ctx.addIssue({ code: "custom", message: "Informe o dia de fechamento e o dia de vencimento", path: ["closingDay"] });
        }
        if (value.kind !== "investment" && value.walletId == null) {
            ctx.addIssue({ code: "custom", message: "Selecione uma carteira", path: ["walletId"] });
        }
    });

export const updatePaymentMethodSchema = paymentMethodSchema
    .pick({
        id: true,
        name: true,
        kind: true,
        closingDay: true,
        dueDay: true,
    })
    .partial({ kind: true, closingDay: true, dueDay: true })
    .extend({ name: nameLimit });

export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
export type PaymentMethodsResponse = z.infer<typeof paymentMethodsResponseSchema>;
export type CreatePaymentMethodRequest = z.infer<typeof createPaymentMethodSchema>;
export type UpdatePaymentMethodRequest = z.infer<typeof updatePaymentMethodSchema>;
