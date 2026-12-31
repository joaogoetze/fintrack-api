import { z } from "zod";

export const idParamSchema = z.object({
    id: z.coerce.number().int().positive(),
});

export const monthParamSchema = z.object({
    month: z.string().regex(/^\d{4}-\d{2}$/, "Mês inválido, use o formato yyyy-MM"),
});

export const memberIdQuerySchema = z.object({
    memberId: z.coerce.number().int().positive().optional(),
});
