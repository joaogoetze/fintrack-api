import { z } from "zod";

const walletMethodSchema = z.object({
    id: z.number(),
    kind: z.enum(["immediate", "invoice"]),
    closingDay: z.number().int().min(1).max(31).nullable().optional(),
    dueDay: z.number().int().min(1).max(31).nullable().optional(),
});

const walletSchema = z.object({
    id: z.number(),
    name: z.string(),
    balance: z.coerce.number(),
    deletedAt: z.coerce.date().nullable(),
    workspaceId: z.coerce.number(),
    memberId: z.number().nullable(),
    methods: z.array(walletMethodSchema).optional(),
});

const walletsResponseSchema = z.object({
    wallets: z.array(walletSchema),
    total: z.number()
});

const nameLimit = z.string().trim().min(1, "Nome é obrigatório").max(80, "Nome deve ter no máximo 80 caracteres");

const walletCreateMethodSchema = z.object({
    kind: z.enum(["immediate", "invoice"]),
    closingDay: z.number().int().min(1).max(31).nullable().optional(),
    dueDay: z.number().int().min(1).max(31).nullable().optional(),
}).superRefine((value, ctx) => {
    if (value.kind === "invoice" && (value.closingDay == null || value.dueDay == null)) {
        ctx.addIssue({ code: "custom", message: "Informe o dia de fechamento e o dia de vencimento", path: ["closingDay"] });
    }
});

export const createWalletSchema = walletSchema
    .pick({
        name: true,
        balance: true,
        workspaceId: true,
        memberId: true,
    })
    .extend({
        name: nameLimit,
        methods: z.array(walletCreateMethodSchema).optional(),
    });

export const updateWalletSchema = walletSchema
    .pick({
        id: true, 
        name: true,
        balance: true,
        memberId: true,
    })
    .extend({
        name: nameLimit,
        methods: z.array(walletCreateMethodSchema).optional(),
    });

export const updateWalletValueSchema = z.object({
    id: z.number(),
    amount: z.coerce.number(),
    operation: z.enum(["income", "expense"]),
});

export type Wallet = z.infer<typeof walletSchema>;
export type WalletsResponse = z.infer<typeof walletsResponseSchema>
export type CreateWalletRequest = z.infer<typeof createWalletSchema>;
export type UpdateWalletRequest = z.infer<typeof updateWalletSchema>;
export type UpdateWalletValueRequest = z.infer<typeof updateWalletValueSchema>;
