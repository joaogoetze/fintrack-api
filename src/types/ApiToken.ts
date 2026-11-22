import { z } from "zod";

export const createApiTokenSchema = z.object({
    name: z.string().trim().min(1, "Nome é obrigatório").max(60, "Nome deve ter no máximo 60 caracteres"),
});

export const apiTokenListItemSchema = z.object({
    id: z.number(),
    workspaceId: z.number(),
    userId: z.number(),
    name: z.string(),
    tokenPrefix: z.string(),
    createdAt: z.coerce.date().optional(),
    lastUsedAt: z.coerce.date().nullable().optional(),
    revokedAt: z.coerce.date().nullable().optional(),
});

export const createdApiTokenSchema = apiTokenListItemSchema.extend({
    token: z.string(),
});

export const apiTokenWorkspaceParamSchema = z.object({
    workspaceId: z.coerce.number().int().positive(),
});

export const apiTokenIdParamSchema = z.object({
    workspaceId: z.coerce.number().int().positive(),
    id: z.coerce.number().int().positive(),
});

export type CreateApiTokenRequest = z.infer<typeof createApiTokenSchema>;
export type ApiTokenListItem = z.infer<typeof apiTokenListItemSchema>;
export type CreatedApiToken = z.infer<typeof createdApiTokenSchema>;

export type WorkspaceApiTokenRow = {
    id: number;
    workspaceId: number;
    userId: number;
    name: string;
    tokenPrefix: string;
    tokenHash: string;
    createdAt?: Date;
    lastUsedAt?: Date | null;
    revokedAt?: Date | null;
};
