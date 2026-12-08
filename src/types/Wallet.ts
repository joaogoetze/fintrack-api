import { z } from "zod";

const walletSchema = z.object({
    id: z.number(),
    name: z.string(),
    balance: z.coerce.number(),
    deletedAt: z.coerce.date().nullable(),
    workspaceId: z.coerce.number(),
    memberId: z.number().nullable(),
});

const walletsResponseSchema = z.object({
    wallets: z.array(walletSchema),
    total: z.number()
});

const nameLimit = z.string().trim().min(1, "Nome é obrigatório").max(80, "Nome deve ter no máximo 80 caracteres");

export const createWalletSchema = walletSchema
    .pick({
        name: true,
        balance: true,
        workspaceId: true,
        memberId: true,
    })
    .extend({ name: nameLimit });

export const updateWalletSchema = walletSchema
    .pick({
        id: true, 
        name: true,
        balance: true,
        memberId: true,
    })
    .extend({ name: nameLimit });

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
