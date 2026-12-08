import { z } from "zod";

const nullableAmount = z.preprocess(
    (val) => (val === "" || val === undefined ? null : val),
    z.coerce.number().nullable().optional()
);

const nameLimit = z.string().trim().min(1, "Nome é obrigatório").max(80, "Nome deve ter no máximo 80 caracteres");

const categorySchema = z.object({
    id: z.number(),
    name: z.string().min(1, "Nome é obrigatório"),
    estimatedAmount: z.coerce.number().nullable().optional(),
    deletedAt: z.coerce.date().nullable(),
    createdAt: z.coerce.date().optional(),
    workspaceId: z.coerce.number(),
});

const categoriesResponseSchema = z.object({
    categories: z.array(categorySchema),
    total: z.number()
});

export const createCategorySchema = categorySchema
    .pick({
        name: true,
        workspaceId: true
    })
    .extend({
        name: nameLimit,
        estimatedAmount: nullableAmount,
    });

export const updateCategorySchema = categorySchema
    .pick({
        id: true,
        name: true,
    })
    .extend({
        name: nameLimit,
        estimatedAmount: nullableAmount,
    });

export const monthEstimateSchema = z.object({
    month: z.string().regex(/^\d{4}-\d{2}$/, "Mês inválido, use o formato yyyy-MM"),
    amount: nullableAmount,
});

export const monthEstimateRowSchema = z.object({
    categoryId: z.number(),
    month: z.string(),
    amount: z.number().nullable(),
});

export type Category = z.infer<typeof categorySchema>;
export type CategoriesResponse = z.infer<typeof categoriesResponseSchema>;
export type CreateCategoryRequest = z.infer<typeof createCategorySchema>;
export type UpdateCategoryRequest = z.infer<typeof updateCategorySchema>;
export type MonthEstimateRequest = z.infer<typeof monthEstimateSchema>;
export type MonthEstimateRow = z.infer<typeof monthEstimateRowSchema>;
