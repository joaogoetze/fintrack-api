import { CreateCategoryRequest, UpdateCategoryRequest, Category, MonthEstimateRow } from "../types/Category";
import { pool } from "../database";
import { toCamel, toCamelMany } from "../utils/case";

export class CategoryRepository {

    async getCategories(workspaceId: number): Promise<Category[]> {
        const { rows } = await pool.query(`
            SELECT *
            FROM categories
            WHERE workspace_id = $1 AND deleted_at IS NULL
            ORDER BY name ASC
            `, [workspaceId]
        );
        return toCamelMany(rows).map(normalizeCategory);
    }

    async getCategoryById(id: number, workspaceId: number): Promise<Category | undefined> {
        const { rows } = await pool.query(`
            SELECT *
            FROM categories
            WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL
            `, [id, workspaceId]
        );
        return rows[0] ? normalizeCategory(toCamel(rows[0])) : undefined;
    }

    async findActiveByName(name: string, workspaceId: number): Promise<Category | undefined> {
        const { rows } = await pool.query(`
            SELECT *
            FROM categories
            WHERE workspace_id = $1
            AND deleted_at IS NULL
            AND lower(btrim(name)) = lower(btrim($2))
            `, [workspaceId, name]
        );
        return rows[0] ? normalizeCategory(toCamel(rows[0])) : undefined;
    }

    async createCategory(data: CreateCategoryRequest): Promise<Category> {
        const { rows } = await pool.query(`
            INSERT INTO categories
            (name, workspace_id, estimated_amount)
            VALUES ($1, $2, $3)
            RETURNING *
            `, [
                data.name,
                data.workspaceId,
                data.estimatedAmount || null,
            ]
        );
        return normalizeCategory(toCamel(rows[0]));
    }

    async updateCategory(data: UpdateCategoryRequest, workspaceId: number): Promise<Category> {
        const { rows } = await pool.query(`
            UPDATE categories
            SET name = $1, estimated_amount = $2
            WHERE id = $3 AND workspace_id = $4 AND deleted_at IS NULL
            RETURNING *
            `, [
                data.name,
                data.estimatedAmount || null,
                data.id,
                workspaceId,
            ]
        );
        return normalizeCategory(toCamel(rows[0]));
    }

    async listMonthEstimates(month: string, workspaceId: number): Promise<MonthEstimateRow[]> {
        const { rows } = await pool.query(`
            SELECT category_id, to_char(month, 'YYYY-MM') AS month, amount
            FROM category_month_estimates
            WHERE workspace_id = $2 AND month = $1::date
            ORDER BY category_id ASC
            `, [month + '-01', workspaceId]
        );
        return toCamelMany(rows).map((row) => ({
            categoryId: Number(row.categoryId),
            month: String(row.month),
            amount: row.amount == null ? null : Number(row.amount),
        }));
    }

    async upsertMonthEstimate(
        categoryId: number,
        workspaceId: number,
        month: string,
        amount: number | null,
    ): Promise<MonthEstimateRow | undefined> {
        const { rows } = await pool.query(`
            INSERT INTO category_month_estimates (category_id, workspace_id, month, amount)
            SELECT c.id, c.workspace_id, $3::date, $4
            FROM categories c
            WHERE c.id = $1 AND c.workspace_id = $2 AND c.deleted_at IS NULL
            ON CONFLICT (category_id, month)
            DO UPDATE SET amount = EXCLUDED.amount
            WHERE category_month_estimates.workspace_id = EXCLUDED.workspace_id
            RETURNING category_id, to_char(month, 'YYYY-MM') AS month, amount
            `, [categoryId, workspaceId, month + '-01', amount]
        );
        const row = rows[0] ? toCamel(rows[0]) : undefined;
        if (!row) return undefined;
        return {
            categoryId: Number(row.categoryId),
            month: String(row.month),
            amount: row.amount == null ? null : Number(row.amount),
        };
    }

    async getDeletedCategory(id: number, workspaceId: number): Promise<Category | undefined> {
        const { rows } = await pool.query(`
            SELECT *
            FROM categories
            WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NOT NULL
            `, [id, workspaceId]
        );
        return rows[0] ? normalizeCategory(toCamel(rows[0])) : undefined;
    }

    async deleteCategory(id: number, workspaceId: number): Promise<Category | undefined> {
        const { rows } = await pool.query(`
            UPDATE categories
            SET deleted_at = now()
            WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL
            RETURNING *
            `, [id, workspaceId]
        );
        return rows[0] ? normalizeCategory(toCamel(rows[0])) : undefined;
    }

    async restoreCategory(id: number, workspaceId: number): Promise<Category | undefined> {
        const { rows } = await pool.query(`
            UPDATE categories
            SET deleted_at = NULL
            WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NOT NULL
            RETURNING *
            `, [id, workspaceId]
        );
        return rows[0] ? normalizeCategory(toCamel(rows[0])) : undefined;
    }
}

function normalizeCategory(row: Category): Category {
    return {
        ...row,
        estimatedAmount: row.estimatedAmount == null ? null : Number(row.estimatedAmount),
    };
}
