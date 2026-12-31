import { Income, UpdateIncomeRequest, IncomeItem, CreateIncomeRequest } from "../types/Income";
import { pool } from "../database";
import { toCamel, toCamelMany } from "../utils/case";

export class IncomeRepository {

    async getIncomes(month: string, workspaceId: number): Promise<IncomeItem[]> {
        const { rows } = await pool.query(`
            SELECT i.*, w.name as wallet_name, (w.deleted_at IS NOT NULL) as wallet_deleted, pm.name as payment_method_name
            FROM incomes i
            LEFT JOIN wallets w ON i.wallet_id = w.id
            LEFT JOIN payment_methods pm ON i.payment_method_id = pm.id
            WHERE i.workspace_id = $1
            AND i.deleted_at IS NULL
            AND COALESCE(i.due_date, i.date, i.month_start, i.created_at::date, now()::date) >= $2::date
            AND COALESCE(i.due_date, i.date, i.month_start, i.created_at::date, now()::date) < ($2::date + INTERVAL '1 month')
            ORDER BY i.paid ASC,
                CASE WHEN i.paid THEN NULL ELSE i.due_date END ASC NULLS LAST,
                CASE WHEN i.paid THEN i.date ELSE NULL END DESC NULLS LAST
            `, [workspaceId, month + '-01']
        );
        return toCamelMany(rows);
    }

    async getIncomeById(id: number, workspaceId?: number): Promise<Income | undefined> {
        let query = `SELECT * FROM incomes WHERE id = $1`;
        const params: any[] = [id];

        if (workspaceId !== undefined) {
            query += ` AND workspace_id = $2`;
            params.push(workspaceId);
        }

        const { rows } = await pool.query(query, params);
        return toCamel(rows[0]);
    }

    async createIncome(data: CreateIncomeRequest): Promise<Income> {
        const { rows } = await pool.query(`
            INSERT INTO incomes
            (name, amount, date, due_date, wallet_id, recurring_transaction_id, paid, workspace_id, member_id, payment_method_id, projected, month_start)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING *
            `, [
                data.name, 
                data.amount, 
                data.date || null, 
                data.dueDate || null, 
                data.walletId || null, 
                data.recurringTransactionId || null, 
                data.paid ?? true,
                data.workspaceId,
                data.memberId ?? null,
                data.paymentMethodId ?? null,
                data.projected ?? Boolean(data.dueDate),
                data.monthStart ?? null,
            ]
        );
        return toCamel(rows[0]);
    }

    async updateIncome(data: UpdateIncomeRequest): Promise<Income> {
        const { rows } = await pool.query(`
            UPDATE incomes
            SET name = $1, amount = $2, date = $3, due_date = $4, wallet_id = $5, paid = $6, member_id = $7, payment_method_id = $8, projected = $9, month_start = $10
            WHERE id = $11
            RETURNING *
            `, [data.name, data.amount, data.date || null, data.dueDate || null, data.walletId || null, data.paid ?? false, data.memberId ?? null, data.paymentMethodId ?? null, data.projected ?? false, data.monthStart ?? null, data.id]
        );
        return toCamel(rows[0]);
    }

    async hasRecurringInMonth(recurringTransactionId: number, month: string, workspaceId: number): Promise<boolean> {
        const { rows } = await pool.query(`
            SELECT 1 FROM incomes
            WHERE workspace_id = $1
            AND recurring_transaction_id = $2
            AND due_date >= $3::date
            AND due_date < ($3::date + INTERVAL '1 month')
            LIMIT 1
            `, [workspaceId, recurringTransactionId, `${month}-01`]
        );
        return rows.length > 0;
    }

    async deleteIncome(id: number): Promise<Income | undefined> {
        const { rows } = await pool.query(`
            UPDATE incomes
            SET deleted_at = now()
            WHERE id = $1 AND deleted_at IS NULL
            RETURNING *
            `, [id]
        );
        return rows[0] ? toCamel(rows[0]) : undefined;
    }

    async restoreIncome(id: number): Promise<Income | undefined> {
        const { rows } = await pool.query(`
            UPDATE incomes
            SET deleted_at = NULL
            WHERE id = $1 AND deleted_at IS NOT NULL
            RETURNING *
            `, [id]
        );
        return rows[0] ? toCamel(rows[0]) : undefined;
    }

    async updatePaidStatus(
        id: number,
        paid: boolean,
        walletId: number | null,
        date: string | null,
        paymentMethodId: number | null,
        monthStart: string | null = null,
        setMonthStart = false,
    ): Promise<Income> {
        const { rows } = await pool.query(`
            UPDATE incomes
            SET paid = $1, wallet_id = $2, date = $3, payment_method_id = $4,
                month_start = CASE WHEN $6 THEN $7 ELSE month_start END
            WHERE id = $5
            RETURNING *
            `, [paid, walletId, date, paymentMethodId, id, setMonthStart, monthStart]
        );
        return toCamel(rows[0]);
    }
}