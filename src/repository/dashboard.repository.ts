import { pool } from "../database";
import { toCamel, toCamelMany } from "../utils/case";
import { DueTransaction } from "../types/Dashboard";

function andMember(alias: string): string {
    return `AND ($3::int IS NULL OR ${alias}.member_id = $3)`;
}

export class DashboardRepository {

    async getSummary(month: string, workspaceId: number, memberId?: number): Promise<any> {
        const { rows } = await pool.query(`
            SELECT
                (SELECT COALESCE(SUM(amount), 0)
                FROM expenses
                WHERE expenses.workspace_id = $2
                AND COALESCE(expenses.due_date, expenses.date, expenses.month_start, expenses.created_at::date, now()::date) >= $1::date
                AND COALESCE(expenses.due_date, expenses.date, expenses.month_start, expenses.created_at::date, now()::date) < ($1::date + INTERVAL '1 month')
                AND expenses.deleted_at IS NULL
                ${andMember("expenses")}
                ) AS total_expenses,
                (SELECT COALESCE(SUM(amount), 0)
                FROM expenses
                WHERE expenses.workspace_id = $2
                AND COALESCE(expenses.due_date, expenses.date, expenses.month_start, expenses.created_at::date, now()::date) >= $1::date
                AND COALESCE(expenses.due_date, expenses.date, expenses.month_start, expenses.created_at::date, now()::date) < ($1::date + INTERVAL '1 month')
                AND expenses.paid = true
                AND expenses.deleted_at IS NULL
                ${andMember("expenses")}
                ) AS paid_expenses,
                (SELECT COALESCE(SUM(amount), 0)
                FROM expenses
                WHERE expenses.workspace_id = $2
                AND COALESCE(expenses.due_date, expenses.date, expenses.month_start, expenses.created_at::date, now()::date) >= $1::date
                AND COALESCE(expenses.due_date, expenses.date, expenses.month_start, expenses.created_at::date, now()::date) < ($1::date + INTERVAL '1 month')
                AND expenses.paid = false
                AND expenses.deleted_at IS NULL
                ${andMember("expenses")}
                ) AS unpaid_expenses,
                (SELECT COALESCE(SUM(amount), 0)
                FROM expenses
                WHERE expenses.workspace_id = $2
                AND expenses.recurring_transaction_id IS NOT NULL
                AND COALESCE(expenses.due_date, expenses.date, expenses.month_start, expenses.created_at::date, now()::date) >= $1::date
                AND COALESCE(expenses.due_date, expenses.date, expenses.month_start, expenses.created_at::date, now()::date) < ($1::date + INTERVAL '1 month')
                AND expenses.deleted_at IS NULL
                ${andMember("expenses")}
                ) AS materialized_recurring_expenses,
                (SELECT COALESCE(SUM(amount), 0)
                FROM incomes
                WHERE incomes.workspace_id = $2
                AND COALESCE(incomes.due_date, incomes.date, incomes.month_start, incomes.created_at::date, now()::date) >= $1::date
                AND COALESCE(incomes.due_date, incomes.date, incomes.month_start, incomes.created_at::date, now()::date) < ($1::date + INTERVAL '1 month')
                AND incomes.deleted_at IS NULL
                ${andMember("incomes")}
                ) AS total_income,
                (SELECT COALESCE(SUM(amount), 0)
                FROM incomes
                WHERE incomes.workspace_id = $2
                AND COALESCE(incomes.due_date, incomes.date, incomes.month_start, incomes.created_at::date, now()::date) >= $1::date
                AND COALESCE(incomes.due_date, incomes.date, incomes.month_start, incomes.created_at::date, now()::date) < ($1::date + INTERVAL '1 month')
                AND incomes.paid = true
                AND incomes.deleted_at IS NULL
                ${andMember("incomes")}
                ) AS paid_income,
                (SELECT COALESCE(SUM(amount), 0)
                FROM incomes
                WHERE incomes.workspace_id = $2
                AND COALESCE(incomes.due_date, incomes.date, incomes.month_start, incomes.created_at::date, now()::date) >= $1::date
                AND COALESCE(incomes.due_date, incomes.date, incomes.month_start, incomes.created_at::date, now()::date) < ($1::date + INTERVAL '1 month')
                AND incomes.paid = false
                AND incomes.deleted_at IS NULL
                ${andMember("incomes")}
                ) AS unpaid_income,
                (SELECT COALESCE(SUM(amount), 0)
                FROM incomes
                WHERE incomes.workspace_id = $2
                AND incomes.recurring_transaction_id IS NOT NULL
                AND COALESCE(incomes.due_date, incomes.date, incomes.month_start, incomes.created_at::date, now()::date) >= $1::date
                AND COALESCE(incomes.due_date, incomes.date, incomes.month_start, incomes.created_at::date, now()::date) < ($1::date + INTERVAL '1 month')
                AND incomes.deleted_at IS NULL
                ${andMember("incomes")}
                ) AS materialized_recurring_income,
                (SELECT COALESCE(SUM(amount), 0)
                FROM incomes
                WHERE incomes.workspace_id = $2
                AND incomes.projected = true
                AND COALESCE(incomes.due_date, incomes.date, incomes.month_start, incomes.created_at::date, now()::date) >= $1::date
                AND COALESCE(incomes.due_date, incomes.date, incomes.month_start, incomes.created_at::date, now()::date) < ($1::date + INTERVAL '1 month')
                AND incomes.deleted_at IS NULL
                ${andMember("incomes")}
                ) AS projected_income;
            `, [month + '-01', workspaceId, memberId ?? null]
        );
        return toCamel(rows[0]);
    }

    async getDueExpenses(month: string, workspaceId: number, memberId?: number): Promise<DueTransaction[]> {
        const { rows } = await pool.query(`
            SELECT e.*, w.name as wallet_name, (w.deleted_at IS NOT NULL) as wallet_deleted,
                c.name as category_name, (c.deleted_at IS NOT NULL) as category_deleted,
                pm.name as payment_method_name, pm.kind as payment_method_kind,
                pmw.name as payment_method_wallet_name,
                dw.name as destination_wallet_name, (dw.deleted_at IS NOT NULL) as destination_wallet_deleted,
                'expense' AS type
            FROM expenses e
            LEFT JOIN wallets w ON e.wallet_id = w.id
            LEFT JOIN categories c ON e.category_id = c.id
            LEFT JOIN payment_methods pm ON e.payment_method_id = pm.id
            LEFT JOIN wallets pmw ON pm.wallet_id = pmw.id
            LEFT JOIN wallets dw ON e.destination_wallet_id = dw.id
            WHERE e.workspace_id = $2
            AND e.due_date >= $1::date
            AND e.due_date < ($1::date + INTERVAL '1 month')
            AND e.deleted_at IS NULL
            ${andMember("e")}
            ORDER BY e.paid ASC,
                CASE WHEN e.paid THEN NULL ELSE e.due_date END ASC NULLS LAST,
                CASE WHEN e.paid THEN e.date ELSE NULL END DESC NULLS LAST
            `, [month + '-01', workspaceId, memberId ?? null]
        );
        return toCamelMany(rows);
    }

    async getDueIncomes(month: string, workspaceId: number, memberId?: number): Promise<DueTransaction[]> {
        const { rows } = await pool.query(`
            SELECT i.*, w.name as wallet_name, (w.deleted_at IS NOT NULL) as wallet_deleted, pm.name as payment_method_name, 'income' AS type
            FROM incomes i
            LEFT JOIN wallets w ON i.wallet_id = w.id
            LEFT JOIN payment_methods pm ON i.payment_method_id = pm.id
            WHERE i.workspace_id = $2
            AND i.due_date >= $1::date
            AND i.due_date < ($1::date + INTERVAL '1 month')
            AND i.deleted_at IS NULL
            ${andMember("i")}
            ORDER BY i.paid ASC,
                CASE WHEN i.paid THEN NULL ELSE i.due_date END ASC NULLS LAST,
                CASE WHEN i.paid THEN i.date ELSE NULL END DESC NULLS LAST
            `, [month + '-01', workspaceId, memberId ?? null]
        );
        return toCamelMany(rows);
    }

    async materializeMonthEstimates(month: string, workspaceId: number): Promise<void> {
        await pool.query(`
            INSERT INTO category_month_estimates (category_id, workspace_id, month, amount)
            SELECT c.id, c.workspace_id, $1::date, c.estimated_amount
            FROM categories c
            WHERE c.workspace_id = $2
            AND c.deleted_at IS NULL
            AND c.estimated_amount IS NOT NULL
            AND $1::date >= date_trunc('month', now())::date
            ON CONFLICT (category_id, month) DO NOTHING
            `, [month + '-01', workspaceId]
        );
    }

    async getCategoryEstimates(month: string, workspaceId: number, memberId?: number): Promise<{
        id: number;
        name: string;
        estimatedAmount: number;
        spent: number;
    }[]> {
        const { rows } = await pool.query(`
            SELECT
                c.id,
                c.name,
                e.amount AS estimated_amount,
                COALESCE(spent.total, 0) AS spent
            FROM category_month_estimates e
            JOIN categories c ON c.id = e.category_id
            LEFT JOIN (
                SELECT ex.category_id, SUM(ex.amount) AS total
                FROM expenses ex
                WHERE ex.workspace_id = $2
                AND ex.deleted_at IS NULL
                AND ex.paid = true
                AND COALESCE(ex.due_date, ex.date, ex.month_start, ex.created_at::date, now()::date) >= $1::date
                AND COALESCE(ex.due_date, ex.date, ex.month_start, ex.created_at::date, now()::date) < ($1::date + INTERVAL '1 month')
                ${andMember("ex")}
                GROUP BY ex.category_id
            ) spent ON spent.category_id = c.id
            WHERE e.workspace_id = $2
            AND e.month = $1::date
            AND e.amount IS NOT NULL
            AND c.deleted_at IS NULL
            ORDER BY c.name ASC
            `, [month + '-01', workspaceId, memberId ?? null]
        );
        return toCamelMany(rows);
    }
}